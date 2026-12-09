import { Router } from 'express';
import { z } from 'zod';
import { log, q, run, tx } from '../db.js';
import { auth, HttpError, id, me, requireRole } from '../http.js';

const r = Router();
r.use(auth);

export const ItemSchema = z.object({
  area: z.string().trim().min(1).max(80),
  texto: z.string().trim().min(3).max(255),
  descripcion: z.string().trim().max(2000).nullable().optional(),
  horario: z.string().trim().max(80).nullable().optional(),
  critico: z.boolean().default(false),
  foto_requerida: z.boolean().default(false),
});
export type Item = z.infer<typeof ItemSchema>;

/** Publica una versión nueva y deja las anteriores como no vigentes. */
export async function crearVersion(cx: any, listaId: number, userId: number, items: Item[]) {
  // Bloquea la lista para que dos publicaciones concurrentes no calculen la misma versión.
  const [lista] = await q('SELECT id FROM listas WHERE id = ? FOR UPDATE', [listaId], cx);
  if (!lista) throw new HttpError(404, 'Lista no encontrada');
  const [{ v }] = await q<{ v: number }>(
    'SELECT COALESCE(MAX(version), 0) + 1 AS v FROM lista_versiones WHERE lista_id = ?',
    [listaId],
    cx,
  );
  await run('UPDATE lista_versiones SET vigente = 0 WHERE lista_id = ?', [listaId], cx);
  const ver = await run(
    'INSERT INTO lista_versiones (lista_id, version, vigente, publicada_por) VALUES (?,?,1,?)',
    [listaId, v, userId],
    cx,
  );
  for (const [orden, it] of items.entries()) {
    await run(
      'INSERT INTO lista_items (version_id, area, texto, descripcion, horario, critico, foto_requerida, orden) VALUES (?,?,?,?,?,?,?,?)',
      [ver.insertId, it.area, it.texto, it.descripcion || null, it.horario || null, it.critico ? 1 : 0, it.foto_requerida ? 1 : 0, orden],
      cx,
    );
  }
  return { version_id: ver.insertId, version: v };
}

r.get('/', async (req, res) => {
  const u = me(req);
  res.json(
    await q(
      `SELECT l.id, l.nombre, l.descripcion, l.activa, v.version,
              (SELECT COUNT(*) FROM lista_items i WHERE i.version_id = v.id) AS items
         FROM listas l LEFT JOIN lista_versiones v ON v.lista_id = l.id AND v.vigente = 1
        WHERE l.activa = 1 OR ? ORDER BY l.nombre`,
      [u.rol === 'admin'], // admin ve también las inactivas (para reactivar)
    ),
  );
});

r.get('/:id/vigente', async (req, res) => {
  const lid = id(req.params.id);
  const [ver] = await q('SELECT id, version FROM lista_versiones WHERE lista_id = ? AND vigente = 1', [lid]);
  if (!ver) throw new HttpError(404, 'La lista no tiene versión vigente');
  const items = await q(
    'SELECT id, area, texto, descripcion, horario, critico, foto_requerida, orden FROM lista_items WHERE version_id = ? ORDER BY orden, id',
    [ver.id],
  );
  res.json({ lista_id: lid, version_id: ver.id, version: ver.version, items });
});

r.post('/', requireRole('admin'), async (req, res) => {
  const b = z
    .object({ nombre: z.string().trim().min(2).max(120), descripcion: z.string().max(255).optional(), items: z.array(ItemSchema).min(1) })
    .parse(req.body);
  const out = await tx(async (cx) => {
    const l = await run('INSERT INTO listas (nombre, descripcion) VALUES (?,?)', [b.nombre, b.descripcion ?? null], cx);
    await log(cx, me(req).id, 'lista', l.insertId, 'crear', { nombre: b.nombre });
    return { id: l.insertId, ...(await crearVersion(cx, l.insertId, me(req).id, b.items)) };
  });
  res.status(201).json(out);
});

r.post('/:id/versiones', requireRole('admin'), async (req, res) => {
  const b = z.object({ items: z.array(ItemSchema).min(1) }).parse(req.body);
  const lid = id(req.params.id);
  const [l] = await q('SELECT id FROM listas WHERE id = ?', [lid]);
  if (!l) throw new HttpError(404, 'Lista no encontrada');
  res.status(201).json(await tx((cx) => crearVersion(cx, lid, me(req).id, b.items)));
});

// Editar / desactivar una lista (admin).
r.patch('/:id', requireRole('admin'), async (req, res) => {
  const b = z
    .object({
      nombre: z.string().trim().min(2).max(120).optional(),
      descripcion: z.string().max(255).nullable().optional(),
      activa: z.boolean().optional(),
    })
    .parse(req.body);
  const lid = id(req.params.id);
  await tx(async (cx) => {
    const [l] = await q('SELECT id FROM listas WHERE id = ?', [lid], cx);
    if (!l) throw new HttpError(404, 'Lista no encontrada');
    await run(
      `UPDATE listas SET nombre = COALESCE(?, nombre), descripcion = IF(?, ?, descripcion), activa = COALESCE(?, activa) WHERE id = ?`,
      [b.nombre ?? null, 'descripcion' in b ? 1 : 0, b.descripcion ?? null, b.activa === undefined ? null : b.activa ? 1 : 0, lid],
      cx,
    );
    await log(cx, me(req).id, 'lista', lid, 'actualizar', b);
  });
  res.json({ ok: true });
});

export default r;
