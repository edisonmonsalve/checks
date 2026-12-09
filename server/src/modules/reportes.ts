import { Router } from 'express';
import { z } from 'zod';
import { q } from '../db.js';
import { auth, inList, me, requireRole, sedesDe } from '../http.js';
import { calcularCumplimiento } from '../util.js';

const r = Router();
r.use(auth, requireRole('supervisor', 'admin'));

const fecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional();
const GRUPOS = { sede: 's.nombre', piso: 'li.area', responsable: 'u.nombre', lista: 'l.nombre' } as const;

async function sedeFiltro(req: any, col: string, sedeId?: number) {
  const where: string[] = [];
  const p: any[] = [];
  const s = await sedesDe(me(req));
  if (s) {
    where.push(`${col} IN (?)`);
    p.push(inList(s));
  }
  if (sedeId) {
    where.push(`${col} = ?`);
    p.push(sedeId);
  }
  return { where, p };
}

r.get('/cumplimiento', async (req, res) => {
  const f = z
    .object({
      desde: fecha,
      hasta: fecha,
      sede_id: z.coerce.number().int().optional(),
      agrupar: z.enum(['sede', 'piso', 'responsable', 'lista']).default('sede'),
    })
    .parse(req.query);
  const sf = await sedeFiltro(req, 'i.sede_id', f.sede_id);
  const rows = await q(
    `SELECT ${GRUPOS[f.agrupar]} AS grupo, SUM(r.resultado = 'C') AS cumplen, SUM(r.resultado = 'NC') AS no_cumplen,
            ROUND(100 * SUM(r.resultado = 'C') / NULLIF(SUM(r.resultado IN ('C','NC')), 0), 1) AS pct
       FROM respuestas r
       JOIN inspecciones i ON i.id = r.inspeccion_id
       JOIN lista_items li ON li.id = r.item_id
       JOIN sedes s ON s.id = i.sede_id JOIN users u ON u.id = i.responsable_id JOIN listas l ON l.id = i.lista_id
      WHERE i.estado = 'finalizada'
        AND i.fecha BETWEEN COALESCE(?, CURDATE() - INTERVAL 30 DAY) AND COALESCE(?, CURDATE())
        ${sf.where.map((w) => 'AND ' + w).join(' ')}
      GROUP BY grupo ORDER BY pct`,
    [f.desde ?? null, f.hasta ?? null, ...sf.p],
  );
  const c = rows.reduce((s, x) => s + Number(x.cumplen), 0);
  const nc = rows.reduce((s, x) => s + Number(x.no_cumplen), 0);
  res.json({ promedio_pct: calcularCumplimiento(c, nc), grupos: rows });
});

function csv(rows: Array<Record<string, unknown>>, columnas: Array<{ key: string; label: string }>) {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = columnas.map((c) => c.label).join(';');
  const body = rows.map((row) => columnas.map((c) => esc(row[c.key])).join(';')).join('\r\n');
  return `\uFEFF${head}\r\n${body}\r\n`;
}

function enviarCsv(res: any, nombre: string, contenido: string) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${nombre}"`);
  res.send(contenido);
}

const nombreArchivo = (base: string) => `${base}-${new Date().toISOString().slice(0, 10)}.csv`;

r.get('/export/inspecciones.csv', async (req, res) => {
  const f = z
    .object({
      desde: fecha,
      hasta: fecha,
      sede_id: z.coerce.number().int().optional(),
      estado: z.enum(['borrador', 'finalizada', 'anulada']).optional(),
    })
    .parse(req.query);
  const sf = await sedeFiltro(req, 'i.sede_id', f.sede_id);
  const where = [...sf.where];
  const p = [...sf.p];
  if (f.desde) {
    where.push('i.fecha >= ?');
    p.push(f.desde);
  }
  if (f.hasta) {
    where.push('i.fecha <= ?');
    p.push(f.hasta);
  }
  if (f.estado) {
    where.push('i.estado = ?');
    p.push(f.estado);
  }
  const rows = await q(
    `SELECT i.fecha, s.nombre AS sede, l.nombre AS lista, u.nombre AS responsable, i.estado,
            i.cumplimiento_pct, i.inicio_at, i.fin_at, i.firma_nombre, i.anulada_motivo,
            (SELECT COUNT(*) FROM no_conformidades n JOIN respuestas r ON r.id = n.respuesta_id WHERE r.inspeccion_id = i.id) AS no_conformidades
       FROM inspecciones i
       JOIN sedes s ON s.id = i.sede_id JOIN listas l ON l.id = i.lista_id JOIN users u ON u.id = i.responsable_id
      WHERE ${where.length ? where.join(' AND ') : '1=1'}
      ORDER BY i.fecha DESC, i.id DESC`,
    p,
  );
  enviarCsv(
    res,
    nombreArchivo('inspecciones'),
    csv(rows, [
      { key: 'fecha', label: 'Fecha' },
      { key: 'sede', label: 'Sede' },
      { key: 'lista', label: 'Lista' },
      { key: 'responsable', label: 'Responsable' },
      { key: 'estado', label: 'Estado' },
      { key: 'cumplimiento_pct', label: 'Cumplimiento %' },
      { key: 'no_conformidades', label: 'No conformidades' },
      { key: 'inicio_at', label: 'Inicio' },
      { key: 'fin_at', label: 'Fin' },
      { key: 'firma_nombre', label: 'Firma' },
      { key: 'anulada_motivo', label: 'Motivo anulación' },
    ]),
  );
});

r.get('/export/no-conformidades.csv', async (req, res) => {
  const f = z
    .object({
      desde: fecha,
      hasta: fecha,
      sede_id: z.coerce.number().int().optional(),
      estado: z.enum(['abierta', 'en_ejecucion', 'cerrada']).optional(),
    })
    .parse(req.query);
  const sf = await sedeFiltro(req, 'n.sede_id', f.sede_id);
  const where = [...sf.where];
  const p = [...sf.p];
  if (f.desde) {
    where.push('n.creada_at >= ?');
    p.push(f.desde);
  }
  if (f.hasta) {
    where.push('n.creada_at < DATE_ADD(?, INTERVAL 1 DAY)');
    p.push(f.hasta);
  }
  if (f.estado) {
    where.push('n.estado = ?');
    p.push(f.estado);
  }
  const rows = await q(
    `SELECT n.creada_at, s.nombre AS sede, li.area, li.texto, r.observacion, r.accion_tomada, r.area_oficina,
            r.responsable_area, n.critica, n.estado, n.cerrada_at,
            (SELECT u2.nombre FROM acpm a JOIN users u2 ON u2.id = a.responsable_id WHERE a.nc_id = n.id ORDER BY a.id DESC LIMIT 1) AS responsable_acpm,
            (SELECT a.fecha_limite FROM acpm a WHERE a.nc_id = n.id ORDER BY a.id DESC LIMIT 1) AS fecha_limite
       FROM no_conformidades n
       JOIN sedes s ON s.id = n.sede_id
       JOIN respuestas r ON r.id = n.respuesta_id
       JOIN lista_items li ON li.id = r.item_id
      WHERE ${where.length ? where.join(' AND ') : '1=1'}
      ORDER BY n.creada_at DESC`,
    p,
  );
  enviarCsv(
    res,
    nombreArchivo('no-conformidades'),
    csv(rows, [
      { key: 'creada_at', label: 'Creada' },
      { key: 'sede', label: 'Sede' },
      { key: 'area', label: 'Área' },
      { key: 'texto', label: 'Ítem' },
      { key: 'observacion', label: 'Observación' },
      { key: 'accion_tomada', label: 'Acción tomada' },
      { key: 'area_oficina', label: 'Área/oficina' },
      { key: 'responsable_area', label: 'Responsable del área' },
      { key: 'critica', label: 'Crítica' },
      { key: 'estado', label: 'Estado' },
      { key: 'responsable_acpm', label: 'Responsable ACPM' },
      { key: 'fecha_limite', label: 'Fecha límite' },
      { key: 'cerrada_at', label: 'Cerrada' },
    ]),
  );
});

r.get('/export/cumplimiento.csv', async (req, res) => {
  const f = z
    .object({
      desde: fecha,
      hasta: fecha,
      sede_id: z.coerce.number().int().optional(),
      agrupar: z.enum(['sede', 'piso', 'responsable', 'lista']).default('sede'),
    })
    .parse(req.query);
  const sf = await sedeFiltro(req, 'i.sede_id', f.sede_id);
  const rows = await q(
    `SELECT ${GRUPOS[f.agrupar]} AS grupo, SUM(r.resultado = 'C') AS cumplen, SUM(r.resultado = 'NC') AS no_cumplen,
            ROUND(100 * SUM(r.resultado = 'C') / NULLIF(SUM(r.resultado IN ('C','NC')), 0), 1) AS pct
       FROM respuestas r
       JOIN inspecciones i ON i.id = r.inspeccion_id
       JOIN lista_items li ON li.id = r.item_id
       JOIN sedes s ON s.id = i.sede_id JOIN users u ON u.id = i.responsable_id JOIN listas l ON l.id = i.lista_id
      WHERE i.estado = 'finalizada'
        AND i.fecha BETWEEN COALESCE(?, CURDATE() - INTERVAL 30 DAY) AND COALESCE(?, CURDATE())
        ${sf.where.map((w) => 'AND ' + w).join(' ')}
      GROUP BY grupo ORDER BY pct`,
    [f.desde ?? null, f.hasta ?? null, ...sf.p],
  );
  const etiqueta = { sede: 'Sede', piso: 'Piso', responsable: 'Responsable', lista: 'Lista' }[f.agrupar];
  enviarCsv(
    res,
    nombreArchivo(`cumplimiento-${f.agrupar}`),
    csv(rows, [
      { key: 'grupo', label: etiqueta },
      { key: 'cumplen', label: 'Cumple' },
      { key: 'no_cumplen', label: 'No cumple' },
      { key: 'pct', label: '%' },
    ]),
  );
});

r.get('/no-conformidades', async (req, res) => {
  const f = z.object({ desde: fecha, hasta: fecha }).parse(req.query);
  const sf = await sedeFiltro(req, 'n.sede_id');
  const where = [...sf.where];
  const p = [...sf.p];
  if (f.desde) {
    where.push('n.creada_at >= ?');
    p.push(f.desde);
  }
  if (f.hasta) {
    where.push('n.creada_at < DATE_ADD(?, INTERVAL 1 DAY)');
    p.push(f.hasta);
  }
  const [row] = await q(
    `SELECT COUNT(*) AS total, SUM(n.estado <> 'cerrada') AS abiertas,
            SUM(n.estado <> 'cerrada' AND EXISTS (SELECT 1 FROM acpm a WHERE a.nc_id = n.id AND a.estado <> 'verificada' AND a.fecha_limite < CURDATE())) AS vencidas,
            ROUND(AVG(CASE WHEN n.estado = 'cerrada' THEN TIMESTAMPDIFF(HOUR, n.creada_at, n.cerrada_at) END) / 24, 1) AS dias_promedio_cierre
       FROM no_conformidades n ${where.length ? 'WHERE ' + where.join(' AND ') : ''}`,
    p,
  );
  res.json(row);
});

r.get('/reincidencias', async (req, res) => {
  const f = z
    .object({
      minimo: z.coerce.number().int().min(2).default(3),
      dias: z.coerce.number().int().min(1).max(365).default(30),
      desde: fecha,
      hasta: fecha,
    })
    .parse(req.query);
  const sf = await sedeFiltro(req, 'n.sede_id');
  const where = [...sf.where];
  const p = [...sf.p];
  if (f.desde) {
    where.push('n.creada_at >= ?');
    p.push(f.desde);
  }
  if (f.hasta) {
    where.push('n.creada_at < DATE_ADD(?, INTERVAL 1 DAY)');
    p.push(f.hasta);
  }
  if (!f.desde && !f.hasta) {
    where.push('n.creada_at >= NOW() - INTERVAL ? DAY');
    p.push(f.dias);
  }
  res.json(
    await q(
      `SELECT li.area, li.texto, COUNT(*) AS nc_total
         FROM no_conformidades n
         JOIN respuestas r ON r.id = n.respuesta_id JOIN lista_items li ON li.id = r.item_id
        WHERE ${where.length ? where.join(' AND ') : '1=1'}
        GROUP BY li.area, li.texto HAVING COUNT(*) >= ? ORDER BY nc_total DESC`,
      [...p, f.minimo],
    ),
  );
});

export default r;
