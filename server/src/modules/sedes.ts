import { Router } from 'express';
import { z } from 'zod';
import { q, run } from '../db.js';
import { assertSede, auth, id, inList, me, requireRole, sedesDe } from '../http.js';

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
  const ins = await run('INSERT INTO sedes (nombre, direccion) VALUES (?,?)', [b.nombre, b.direccion ?? null]);
  res.status(201).json({ id: ins.insertId });
});

r.patch('/:id', requireRole('admin'), async (req, res) => {
  const b = sedeBody.partial().extend({ activa: z.boolean().optional() }).parse(req.body);
  const sid = id(req.params.id);
  // nombre: solo si viene; direccion: editable y limpiable con null; activa: solo si viene.
  await run(
    `UPDATE sedes SET
        nombre = COALESCE(?, nombre),
        direccion = IF(?, ?, direccion),
        activa = COALESCE(?, activa)
      WHERE id = ?`,
    [b.nombre ?? null, 'direccion' in b ? 1 : 0, b.direccion ?? null, b.activa === undefined ? null : b.activa ? 1 : 0, sid],
  );
  res.json({ ok: true });
});

r.get('/:id/pisos', async (req, res) => {
  const sid = id(req.params.id);
  await assertSede(me(req), sid);
  res.json(await q('SELECT id, nombre, orden FROM sede_pisos WHERE sede_id = ? ORDER BY orden, id', [sid]));
});

r.post('/:id/pisos', requireRole('admin'), async (req, res) => {
  const b = z.object({ nombre: z.string().trim().min(1).max(60), orden: z.number().int().default(0) }).parse(req.body);
  const ins = await run('INSERT INTO sede_pisos (sede_id, nombre, orden) VALUES (?,?,?)', [id(req.params.id), b.nombre, b.orden]);
  res.status(201).json({ id: ins.insertId });
});

// Editar piso: nombre y/u orden (RF-05).
r.patch('/:id/pisos/:pid', requireRole('admin'), async (req, res) => {
  const b = z.object({ nombre: z.string().trim().min(1).max(60).optional(), orden: z.number().int().optional() }).parse(req.body);
  await run(
    `UPDATE sede_pisos SET nombre = COALESCE(?, nombre), orden = COALESCE(?, orden) WHERE id = ? AND sede_id = ?`,
    [b.nombre ?? null, b.orden ?? null, id(req.params.pid), id(req.params.id)],
  );
  res.json({ ok: true });
});

// Eliminar piso.
r.delete('/:id/pisos/:pid', requireRole('admin'), async (req, res) => {
  await run('DELETE FROM sede_pisos WHERE id = ? AND sede_id = ?', [id(req.params.pid), id(req.params.id)]);
  res.json({ ok: true });
});

export default r;
