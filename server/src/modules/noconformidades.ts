import { Router } from 'express';
import { z } from 'zod';
import { log, q, run, tx } from '../db.js';
import { assertSede, auth, type AuthUser, HttpError, id, inList, me, requireRole, sedesDe } from '../http.js';
import { guardarArchivo, subirUna } from './evidencias.js';

const r = Router();
r.use(auth);

/** Restringe las NC que cada rol puede ver. */
async function alcance(u: AuthUser): Promise<{ sql: string; params: any[] }> {
  if (u.rol === 'admin') return { sql: '1=1', params: [] };
  if (u.rol === 'supervisor') return { sql: 'n.sede_id IN (?)', params: [inList((await sedesDe(u)) ?? [])] };
  return {
    sql: '(i.responsable_id = ? OR EXISTS (SELECT 1 FROM acpm ax WHERE ax.nc_id = n.id AND ax.responsable_id = ?))',
    params: [u.id, u.id],
  };
}

const VENCIDA = `EXISTS (SELECT 1 FROM acpm a WHERE a.nc_id = n.id AND a.estado <> 'verificada' AND a.fecha_limite < CURDATE())`;
const FROM = `FROM no_conformidades n
  JOIN respuestas r ON r.id = n.respuesta_id
  JOIN inspecciones i ON i.id = r.inspeccion_id
  JOIN lista_items li ON li.id = r.item_id
  JOIN sedes s ON s.id = n.sede_id`;

r.get('/no-conformidades/resumen', async (req, res) => {
  const a = await alcance(me(req));
  const [row] = await q(
    `SELECT SUM(n.estado = 'abierta') AS abiertas, SUM(n.estado = 'en_ejecucion') AS en_ejecucion,
            SUM(n.estado = 'cerrada') AS cerradas, SUM(n.estado <> 'cerrada' AND ${VENCIDA}) AS vencidas
       ${FROM} WHERE ${a.sql}`,
    a.params,
  );
  res.json({ abiertas: row.abiertas ?? 0, en_ejecucion: row.en_ejecucion ?? 0, cerradas: row.cerradas ?? 0, vencidas: row.vencidas ?? 0 });
});

r.get('/no-conformidades', async (req, res) => {
  const f = z
    .object({
      estado: z.enum(['abierta', 'en_ejecucion', 'cerrada']).optional(),
      sede_id: z.coerce.number().int().optional(),
      critica: z.enum(['0', '1']).optional(),
      vencidas: z.enum(['0', '1']).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(50),
      page: z.coerce.number().int().min(1).default(1),
    })
    .parse(req.query);
  const a = await alcance(me(req));
  const where = [a.sql];
  const p = [...a.params];
  if (f.estado) {
    where.push('n.estado = ?');
    p.push(f.estado);
  }
  if (f.sede_id) {
    where.push('n.sede_id = ?');
    p.push(f.sede_id);
  }
  if (f.critica) {
    where.push('n.critica = ?');
    p.push(Number(f.critica));
  }
  if (f.vencidas === '1') where.push(`n.estado <> 'cerrada' AND ${VENCIDA}`);
  res.json(
    await q(
      `SELECT n.id, n.estado, n.critica, n.creada_at, s.nombre AS sede, li.area, li.texto, r.observacion, i.id AS inspeccion_id, i.fecha,
              (${VENCIDA}) AS vencida,
              (SELECT u.nombre FROM acpm a JOIN users u ON u.id = a.responsable_id WHERE a.nc_id = n.id ORDER BY a.id DESC LIMIT 1) AS responsable,
              (SELECT a.fecha_limite FROM acpm a WHERE a.nc_id = n.id ORDER BY a.id DESC LIMIT 1) AS fecha_limite
         ${FROM} WHERE ${where.join(' AND ')} ORDER BY vencida DESC, n.critica DESC, n.id DESC LIMIT ? OFFSET ?`,
      [...p, f.limit, (f.page - 1) * f.limit],
    ),
  );
});

r.get('/no-conformidades/:id', async (req, res) => {
  const a = await alcance(me(req));
  const [n] = await q(
    `SELECT n.*, s.nombre AS sede, li.area, li.texto, r.id AS respuesta_id, r.observacion, r.accion_tomada, r.responsable_area, r.area_oficina, i.id AS inspeccion_id, i.fecha
       ${FROM} WHERE n.id = ? AND ${a.sql}`,
    [id(req.params.id), ...a.params],
  );
  if (!n) throw new HttpError(404, 'No conformidad no encontrada');
  const acciones = await q(
    `SELECT a.*, u.nombre AS responsable, (a.estado <> 'verificada' AND a.fecha_limite < CURDATE()) AS vencida
       FROM acpm a JOIN users u ON u.id = a.responsable_id WHERE a.nc_id = ? ORDER BY a.id`,
    [n.id],
  );
  const origen = await q('SELECT id FROM evidencias WHERE respuesta_id = ?', [n.respuesta_id]);
  const cierre = await q('SELECT id, acpm_id FROM evidencias WHERE acpm_id IN (?)', [inList(acciones.map((x) => x.id))]);
  res.json({
    ...n,
    evidencias_origen: origen.map((e) => e.id),
    acciones: acciones.map((x) => ({ ...x, evidencias: cierre.filter((e) => e.acpm_id === x.id).map((e) => e.id) })),
  });
});

r.post('/no-conformidades/:id/acpm', requireRole('supervisor', 'admin'), async (req, res) => {
  const u = me(req);
  const b = z
    .object({
      tipo: z.enum(['correctiva', 'preventiva']),
      causa_raiz: z.string().trim().min(3).max(1000),
      accion: z.string().trim().min(3).max(1000),
      responsable_id: z.number().int().positive(),
      fecha_limite: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    })
    .parse(req.body);
  const nid = id(req.params.id);
  const out = await tx(async (cx) => {
    const [n] = await q('SELECT id, sede_id, estado FROM no_conformidades WHERE id = ? FOR UPDATE', [nid], cx);
    if (!n) throw new HttpError(404, 'No conformidad no encontrada');
    await assertSede(u, n.sede_id);
    if (n.estado === 'cerrada') throw new HttpError(409, 'La no conformidad ya estÃ¡ cerrada');
    const [resp] = await q('SELECT id FROM users WHERE id = ? AND activo = 1', [b.responsable_id], cx);
    if (!resp) throw new HttpError(422, 'Responsable no vÃ¡lido');
    const ins = await run(
      'INSERT INTO acpm (nc_id, tipo, causa_raiz, accion, responsable_id, fecha_limite) VALUES (?,?,?,?,?,?)',
      [nid, b.tipo, b.causa_raiz, b.accion, b.responsable_id, b.fecha_limite],
      cx,
    );
    await run("UPDATE no_conformidades SET estado = 'en_ejecucion' WHERE id = ? AND estado = 'abierta'", [nid], cx);
    await log(cx, u.id, 'acpm', ins.insertId, 'crear', { nc: nid, tipo: b.tipo });
    return ins.insertId;
  });
  res.status(201).json({ id: out });
});

const ORDEN: Record<string, number> = { abierta: 0, en_ejecucion: 1, ejecutada: 2, verificada: 3 };

async function cargarAcpm(aid: number, u: AuthUser, cx?: any) {
  const [a] = await q(
    `SELECT a.*, n.sede_id, n.estado AS nc_estado, i.estado AS inspeccion_estado
       FROM acpm a
       JOIN no_conformidades n ON n.id = a.nc_id
       JOIN respuestas r ON r.id = n.respuesta_id
       JOIN inspecciones i ON i.id = r.inspeccion_id
      WHERE a.id = ?`,
    [aid],
    cx,
  );
  if (!a) throw new HttpError(404, 'AcciÃ³n no encontrada');
  if (u.rol === 'operador' && a.responsable_id !== u.id) throw new HttpError(403, 'Sin permiso');
  if (u.rol === 'supervisor') await assertSede(u, a.sede_id);
  return a;
}

r.patch('/acpm/:id', async (req, res) => {
  const u = me(req);
  const b = z.object({ estado: z.enum(['en_ejecucion', 'ejecutada']) }).parse(req.body);
  await tx(async (cx) => {
    const a = await cargarAcpm(id(req.params.id), u, cx);
    // RF-34: solo el responsable marca la acciÃ³n como en ejecuciÃ³n / ejecutada.
    if (a.responsable_id !== u.id) throw new HttpError(403, 'Solo el responsable puede cambiar el estado de la acciÃ³n');
    if (ORDEN[b.estado] <= ORDEN[a.estado] || a.estado === 'verificada') throw new HttpError(409, 'Cambio de estado no permitido');
    if (a.nc_estado === 'cerrada' || a.inspeccion_estado === 'anulada') throw new HttpError(409, 'La no conformidad ya estÃ¡ cerrada');
    if (b.estado === 'ejecutada') {
      const [{ n }] = await q<{ n: number }>('SELECT COUNT(*) AS n FROM evidencias WHERE acpm_id = ?', [a.id], cx);
      if (n < 1) throw new HttpError(422, 'Adjunta evidencia de lo hecho antes de marcar la acciÃ³n como ejecutada');
    }
    await run(
      `UPDATE acpm SET estado = ?, ejecutada_at = IF(? = 'ejecutada', NOW(), ejecutada_at), ejecutada_por = IF(? = 'ejecutada', ?, ejecutada_por) WHERE id = ?`,
      [b.estado, b.estado, b.estado, u.id, a.id],
      cx,
    );
    await log(cx, u.id, 'acpm', a.id, 'actualizar', { estado: b.estado });
  });
  res.json({ ok: true });
});

r.post('/acpm/:id/evidencias', subirUna, async (req, res) => {
  const u = me(req);
  const a = await cargarAcpm(id(req.params.id), u);
  // RF-34: solo el responsable ejecuta y adjunta la evidencia de lo hecho.
  if (a.responsable_id !== u.id) throw new HttpError(403, 'Solo el responsable de la acciÃ³n puede adjuntar evidencia');
  if (a.estado === 'verificada') throw new HttpError(409, 'La acciÃ³n ya fue verificada');
  if (a.nc_estado === 'cerrada' || a.inspeccion_estado === 'anulada') throw new HttpError(409, 'La no conformidad ya estÃ¡ cerrada');
  res.status(201).json({ id: await guardarArchivo(req.file, u.id, a.sede_id, { acpmId: a.id }) });
});

r.post('/acpm/:id/verificar', requireRole('supervisor', 'admin'), async (req, res) => {
  const u = me(req);
  const b = z.object({ verificacion_eficacia: z.string().trim().min(5).max(1000) }).parse(req.body);
  await tx(async (cx) => {
    const a = await cargarAcpm(id(req.params.id), u, cx);
    if (a.estado !== 'ejecutada') throw new HttpError(409, 'La acciÃ³n debe estar ejecutada para verificarla');
    if (a.nc_estado === 'cerrada' || a.inspeccion_estado === 'anulada') throw new HttpError(409, 'La no conformidad ya estÃ¡ cerrada');
    if (a.responsable_id === u.id) throw new HttpError(403, 'Quien ejecuta la acciÃ³n no puede verificarla');
    if (a.ejecutada_por === u.id) throw new HttpError(403, 'Quien marcÃ³ la acciÃ³n como ejecutada no puede verificarla');
    await run(
      "UPDATE acpm SET estado = 'verificada', verificada_por = ?, verificacion_eficacia = ?, verificada_at = NOW() WHERE id = ?",
      [u.id, b.verificacion_eficacia, a.id],
      cx,
    );
    const [{ pendientes }] = await q("SELECT COUNT(*) AS pendientes FROM acpm WHERE nc_id = ? AND estado <> 'verificada'", [a.nc_id], cx);
    if (pendientes === 0) await run("UPDATE no_conformidades SET estado = 'cerrada', cerrada_at = NOW() WHERE id = ?", [a.nc_id], cx);
    await log(cx, u.id, 'acpm', a.id, 'verificar');
  });
  res.json({ ok: true });
});

export default r;
