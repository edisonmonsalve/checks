import { Router } from 'express';
import { z } from 'zod';
import { log, q, run, tx } from '../db.js';
import { assertSede, auth, type AuthUser, HttpError, id, inList, me, requireRole, sedesDe } from '../http.js';
import { notificar } from '../notificaciones.js';
import { calcularCumplimiento } from '../util.js';

const r = Router();
r.use(auth);

const accionTomada = z.enum(['apague', 'desconecte', 'cerre', 'reporte', 'no_aplica']);

async function cargar(inspId: number, u: AuthUser, cx?: any) {
  const [i] = await q(
    `SELECT i.*, s.nombre AS sede, l.nombre AS lista, u.nombre AS responsable
       FROM inspecciones i
       JOIN sedes s ON s.id = i.sede_id
       JOIN listas l ON l.id = i.lista_id
       JOIN users u ON u.id = i.responsable_id
      WHERE i.id = ?`,
    [inspId],
    cx,
  );
  if (!i) throw new HttpError(404, 'InspecciÃ³n no encontrada');
  if (u.rol === 'operador' && i.responsable_id !== u.id) throw new HttpError(404, 'InspecciÃ³n no encontrada');
  if (u.rol === 'supervisor') await assertSede(u, i.sede_id);
  return i;
}

const fecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

// Iniciar (o retomar) el borrador del dÃ­a
r.post('/', async (req, res) => {
  const b = z.object({ sede_id: z.number().int().positive(), lista_id: z.number().int().positive() }).parse(req.body);
  const u = me(req);
  await assertSede(u, b.sede_id);
  const [sede] = await q('SELECT id FROM sedes WHERE id = ? AND activa = 1', [b.sede_id]);
  if (!sede) throw new HttpError(404, 'Sede no encontrada o inactiva');
  const [lista] = await q('SELECT id FROM listas WHERE id = ? AND activa = 1', [b.lista_id]);
  if (!lista) throw new HttpError(404, 'Lista no encontrada o inactiva');
  const [ya] = await q<{ id: number; estado: string }>(
    `SELECT id, estado FROM inspecciones WHERE sede_id = ? AND lista_id = ? AND responsable_id = ? AND fecha = CURDATE()`,
    [b.sede_id, b.lista_id, u.id],
  );
  if (ya) {
    if (ya.estado === 'borrador') {
      res.json({ id: ya.id, existente: true });
      return;
    }
    throw new HttpError(409, 'Ya existe un chequeo para esta sede, lista y fecha');
  }
  const [ver] = await q('SELECT id FROM lista_versiones WHERE lista_id = ? AND vigente = 1', [b.lista_id]);
  if (!ver) throw new HttpError(404, 'La lista no tiene versiÃ³n vigente');
  const ins = await tx(async (cx) => {
    const r = await run(
      'INSERT INTO inspecciones (sede_id, lista_id, version_id, responsable_id, fecha) VALUES (?,?,?,?,CURDATE())',
      [b.sede_id, b.lista_id, ver.id, u.id],
      cx,
    );
    await log(cx, u.id, 'inspeccion', r.insertId, 'crear', { sede_id: b.sede_id, lista_id: b.lista_id, version_id: ver.id });
    return r.insertId;
  });
  res.status(201).json({ id: ins, existente: false });
});

r.get('/', async (req, res) => {
  const f = z
    .object({
      sede_id: z.coerce.number().int().optional(),
      lista_id: z.coerce.number().int().optional(),
      responsable_id: z.coerce.number().int().optional(),
      estado: z.enum(['borrador', 'finalizada', 'anulada']).optional(),
      desde: fecha.optional(),
      hasta: fecha.optional(),
      limit: z.coerce.number().int().min(1).max(100).default(50),
      page: z.coerce.number().int().min(1).default(1),
    })
    .parse(req.query);
  const u = me(req);
  const where: string[] = [];
  const p: any[] = [];
  if (u.rol === 'operador') {
    where.push('i.responsable_id = ?');
    p.push(u.id);
  }
  if (u.rol === 'supervisor') {
    where.push('i.sede_id IN (?)');
    p.push(inList((await sedesDe(u)) ?? []));
  }
  if (f.sede_id) {
    where.push('i.sede_id = ?');
    p.push(f.sede_id);
  }
  if (f.lista_id) {
    where.push('i.lista_id = ?');
    p.push(f.lista_id);
  }
  if (f.responsable_id && u.rol !== 'operador') {
    where.push('i.responsable_id = ?');
    p.push(f.responsable_id);
  }
  if (f.estado) {
    where.push('i.estado = ?');
    p.push(f.estado);
  }
  if (f.desde) {
    where.push('i.fecha >= ?');
    p.push(f.desde);
  }
  if (f.hasta) {
    where.push('i.fecha <= ?');
    p.push(f.hasta);
  }
  const rows = await q(
    `SELECT i.id, i.fecha, i.estado, i.cumplimiento_pct, s.nombre AS sede, l.nombre AS lista, u.nombre AS responsable,
            (SELECT COUNT(*) FROM respuestas r WHERE r.inspeccion_id = i.id AND r.resultado = 'NC') AS no_conformidades
       FROM inspecciones i
       JOIN sedes s ON s.id = i.sede_id JOIN listas l ON l.id = i.lista_id JOIN users u ON u.id = i.responsable_id
      ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
      ORDER BY i.fecha DESC, i.id DESC LIMIT ? OFFSET ?`,
    [...p, f.limit, (f.page - 1) * f.limit],
  );
  res.json(rows);
});

r.get('/:id', async (req, res) => {
  const i = await cargar(id(req.params.id), me(req));
  const items = await q(
    `SELECT li.id AS item_id, li.area, li.texto, li.descripcion, li.horario, li.critico, li.foto_requerida,
            r.id AS respuesta_id, r.resultado, r.observacion, r.accion_tomada, r.responsable_area, r.area_oficina
       FROM lista_items li
  LEFT JOIN respuestas r ON r.item_id = li.id AND r.inspeccion_id = ?
      WHERE li.version_id = ? ORDER BY li.orden, li.id`,
    [i.id, i.version_id],
  );
  const ev = await q<{ id: number; respuesta_id: number }>(
    'SELECT e.id, e.respuesta_id FROM evidencias e JOIN respuestas r ON r.id = e.respuesta_id WHERE r.inspeccion_id = ?',
    [i.id],
  );
  res.json({
    ...i,
    items: items.map((it) => ({ ...it, evidencias: ev.filter((e) => e.respuesta_id === it.respuesta_id).map((e) => e.id) })),
  });
});

r.put('/:id/respuestas/:itemId', async (req, res) => {
  const u = me(req);
  const i = await cargar(id(req.params.id), u);
  if (i.estado !== 'borrador' || i.responsable_id !== u.id) throw new HttpError(409, 'La inspecciÃ³n ya no se puede editar');
  const itemId = id(req.params.itemId);
  const [it] = await q('SELECT id FROM lista_items WHERE id = ? AND version_id = ?', [itemId, i.version_id]);
  if (!it) throw new HttpError(404, 'El Ã­tem no pertenece a esta inspecciÃ³n');
  const b = z
    .object({
      resultado: z.enum(['C', 'NC', 'NA']),
      observacion: z.string().trim().max(1000).optional(),
      accion_tomada: accionTomada.nullable().optional(),
      responsable_area: z.string().trim().max(120).optional(),
      area_oficina: z.string().trim().max(120).optional(),
    })
    .parse(req.body);
  if (b.resultado === 'NC' && b.accion_tomada === undefined) {
    // permitir guardar parcial desde el chequeo rÃ¡pido; la pantalla de detalle exige completar
  }
  await run(
    `INSERT INTO respuestas (inspeccion_id, item_id, resultado, observacion, accion_tomada, responsable_area, area_oficina)
     VALUES (?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE resultado = VALUES(resultado), observacion = VALUES(observacion),
       accion_tomada = VALUES(accion_tomada), responsable_area = VALUES(responsable_area), area_oficina = VALUES(area_oficina)`,
    [i.id, itemId, b.resultado, b.observacion ?? null, b.accion_tomada ?? null, b.responsable_area ?? null, b.area_oficina ?? null],
  );
  const [resp] = await q('SELECT id FROM respuestas WHERE inspeccion_id = ? AND item_id = ?', [i.id, itemId]);
  res.json({ respuesta_id: resp.id });
});

r.post('/:id/finalizar', async (req, res) => {
  const u = me(req);
  const b = z
    .object({
      confirmacion: z.boolean().optional(),
      firma_nombre: z.string().trim().max(120).optional(),
    })
    .parse(req.body ?? {});
  let criticas = 0;
  const out = await tx(async (cx) => {
    const [i] = await q('SELECT * FROM inspecciones WHERE id = ? FOR UPDATE', [id(req.params.id)], cx);
    if (!i || i.responsable_id !== u.id) throw new HttpError(404, 'InspecciÃ³n no encontrada');
    if (i.estado !== 'borrador') throw new HttpError(409, 'La inspecciÃ³n ya fue finalizada o anulada');

    const items = await q(
      `SELECT li.id, li.critico, li.foto_requerida, r.id AS respuesta_id, r.resultado, r.observacion, r.accion_tomada,
              (SELECT COUNT(*) FROM evidencias e WHERE e.respuesta_id = r.id) AS fotos
         FROM lista_items li
    LEFT JOIN respuestas r ON r.item_id = li.id AND r.inspeccion_id = ?
        WHERE li.version_id = ?`,
      [i.id, i.version_id],
      cx,
    );
    if (items.some((x) => !x.resultado)) throw new HttpError(422, 'Faltan Ã­tems por responder');
    const nc = items.filter((x) => x.resultado === 'NC');
    if (nc.some((x) => !String(x.observacion ?? '').trim() || x.fotos < 1))
      throw new HttpError(422, 'Cada "No cumple" requiere observaciÃ³n y al menos una evidencia');
    if (nc.some((x) => !String(x.accion_tomada ?? '').trim())) throw new HttpError(422, 'Cada "No cumple" requiere acciÃ³n tomada');
    if (items.some((x) => x.foto_requerida && x.resultado !== 'NA' && x.fotos < 1))
      throw new HttpError(422, 'Hay Ã­tems que exigen foto de evidencia');
    if (b.confirmacion !== true) throw new HttpError(422, 'Debes confirmar el recorrido antes de finalizar');
    if (!String(b.firma_nombre ?? '').trim()) throw new HttpError(422, 'La firma/nombre del responsable es obligatoria');

    const cumplen = items.filter((x) => x.resultado === 'C').length;
    const pct = calcularCumplimiento(cumplen, nc.length);
    await run(
      "UPDATE inspecciones SET estado = 'finalizada', fin_at = NOW(), cumplimiento_pct = ?, confirmacion = 1, firma_nombre = ? WHERE id = ?",
      [pct, b.firma_nombre!.trim(), i.id],
      cx,
    );
    for (const x of nc) {
      const ncIns = await run(
        'INSERT INTO no_conformidades (respuesta_id, sede_id, critica) VALUES (?,?,?)',
        [x.respuesta_id, i.sede_id, x.critico],
        cx,
      );
      await log(cx, u.id, 'no_conformidad', ncIns.insertId, 'crear', {
        inspeccion_id: i.id,
        respuesta_id: x.respuesta_id,
        critica: !!x.critico,
      });
      if (x.critico) criticas++;
    }
    await log(cx, u.id, 'inspeccion', i.id, 'finalizar', { pct, no_conformidades: nc.length, firma_nombre: b.firma_nombre!.trim() });
    return { cumplimiento_pct: pct, no_conformidades: nc.length };
  });
  if (criticas > 0) {
    // RF-42: aviso de NC crítica. No bloquea la respuesta si el webhook falla.
    const [s] = await q<{ nombre: string }>('SELECT s.nombre FROM inspecciones i JOIN sedes s ON s.id = i.sede_id WHERE i.id = ?', [
      id(req.params.id),
    ]);
    void notificar({
      evento: 'nc_critica',
      inspeccion_id: id(req.params.id),
      sede: s?.nombre,
      criticas,
    });
  }
  res.json(out);
});

r.post('/:id/anular', requireRole('supervisor', 'admin'), async (req, res) => {
  const u = me(req);
  const b = z.object({ motivo: z.string().trim().min(5).max(255) }).parse(req.body);
  await tx(async (cx) => {
    const i = await cargar(id(req.params.id), u, cx);
    if (i.estado !== 'finalizada') throw new HttpError(409, 'Solo se anulan inspecciones finalizadas');
    await run("UPDATE inspecciones SET estado = 'anulada', anulada_por = ?, anulada_motivo = ? WHERE id = ?", [u.id, b.motivo, i.id], cx);
    await run(
      `UPDATE no_conformidades n JOIN respuestas r ON r.id = n.respuesta_id
          SET n.estado = 'cerrada', n.cerrada_at = NOW()
        WHERE r.inspeccion_id = ? AND n.estado <> 'cerrada'`,
      [i.id],
      cx,
    );
    await log(cx, u.id, 'inspeccion', i.id, 'anular', { motivo: b.motivo });
  });
  res.json({ ok: true });
});

export default r;
