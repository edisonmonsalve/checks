import { Router } from 'express';
import { z } from 'zod';
import { log, q, run, tx } from '../db.js';
import { assertSede, auth, HttpError, id, inList, me, requireRole, sedesDe } from '../http.js';

const r = Router();
r.use(auth);

r.get('/', async (req, res) => {
  const s = await sedesDe(me(req));
  const rows = s
    ? await q('SELECT id, nombre, direccion, activa FROM sedes WHERE id IN (?) ORDER BY nombre', [inList(s)])
    : await q(
        `SELECT s.id, s.nombre, s.direccion, s.activa,
                (SELECT COUNT(*) FROM sede_pisos p WHERE p.sede_id = s.id) AS pisos,
                (SELECT COUNT(*) FROM usuario_sedes us WHERE us.sede_id = s.id) AS usuarios
           FROM sedes s ORDER BY s.nombre`,
      );
  res.json(rows);
});

const sedeBody = z.object({ nombre: z.string().trim().min(2), direccion: z.string().trim().max(200).nullable().optional() });

r.post('/', requireRole('admin'), async (req, res) => {
  const b = sedeBody.parse(req.body);
  const ins = await tx(async (cx) => {
    const out = await run('INSERT INTO sedes (nombre, direccion) VALUES (?,?)', [b.nombre, b.direccion ?? null], cx);
    await log(cx, me(req).id, 'sede', out.insertId, 'crear', { nombre: b.nombre });
    return out;
  });
  res.status(201).json({ id: ins.insertId });
});

r.patch('/:id', requireRole('admin'), async (req, res) => {
  const b = sedeBody.partial().extend({ activa: z.boolean().optional() }).parse(req.body);
  const sid = id(req.params.id);
  const [existe] = await q('SELECT id FROM sedes WHERE id = ?', [sid]);
  if (!existe) throw new HttpError(404, 'Sede no encontrada');
  // nombre: solo si viene; direccion: editable y limpiable con null; activa: solo si viene.
  await run(
    `UPDATE sedes SET
        nombre = COALESCE(?, nombre),
        direccion = IF(?, ?, direccion),
        activa = COALESCE(?, activa)
      WHERE id = ?`,
    [b.nombre ?? null, 'direccion' in b ? 1 : 0, b.direccion ?? null, b.activa === undefined ? null : b.activa ? 1 : 0, sid],
  );
  await log(undefined, me(req).id, 'sede', sid, 'actualizar', b);
  res.json({ ok: true });
});

r.get('/:id/pisos', async (req, res) => {
  const sid = id(req.params.id);
  await assertSede(me(req), sid);
  res.json(await q('SELECT id, nombre, orden FROM sede_pisos WHERE sede_id = ? ORDER BY orden, id', [sid]));
});

r.post('/:id/pisos', requireRole('admin'), async (req, res) => {
  const b = z.object({ nombre: z.string().trim().min(1).max(60), orden: z.number().int().default(0) }).parse(req.body);
  const sid = id(req.params.id);
  const [sede] = await q('SELECT id FROM sedes WHERE id = ?', [sid]);
  if (!sede) throw new HttpError(404, 'Sede no encontrada');
  const ins = await tx(async (cx) => {
    const out = await run('INSERT INTO sede_pisos (sede_id, nombre, orden) VALUES (?,?,?)', [sid, b.nombre, b.orden], cx);
    await log(cx, me(req).id, 'sede_piso', out.insertId, 'crear', { sede_id: sid, nombre: b.nombre, orden: b.orden });
    return out;
  });
  res.status(201).json({ id: ins.insertId });
});

// Editar piso: nombre y/u orden (RF-05).
r.patch('/:id/pisos/:pid', requireRole('admin'), async (req, res) => {
  const b = z.object({ nombre: z.string().trim().min(1).max(60).optional(), orden: z.number().int().optional() }).parse(req.body);
  const sid = id(req.params.id);
  const pid = id(req.params.pid);
  const [existe] = await q('SELECT id FROM sede_pisos WHERE id = ? AND sede_id = ?', [pid, sid]);
  if (!existe) throw new HttpError(404, 'Piso no encontrado');
  await run(`UPDATE sede_pisos SET nombre = COALESCE(?, nombre), orden = COALESCE(?, orden) WHERE id = ? AND sede_id = ?`, [
    b.nombre ?? null,
    b.orden ?? null,
    pid,
    sid,
  ]);
  await log(undefined, me(req).id, 'sede_piso', pid, 'actualizar', { sede_id: sid, ...b });
  res.json({ ok: true });
});

// Eliminar piso.
r.delete('/:id/pisos/:pid', requireRole('admin'), async (req, res) => {
  const sid = id(req.params.id);
  const pid = id(req.params.pid);
  const del = await run('DELETE FROM sede_pisos WHERE id = ? AND sede_id = ?', [pid, sid]);
  if (!del.affectedRows) throw new HttpError(404, 'Piso no encontrado');
  await log(undefined, me(req).id, 'sede_piso', pid, 'eliminar', { sede_id: sid });
  res.json({ ok: true });
});

export default r;
