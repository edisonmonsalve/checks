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
