import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { q, run, tx } from '../db.js';
import { auth, HttpError, id, me, requireRole } from '../http.js';

const r = Router();
r.use(auth);

const rol = z.enum(['admin', 'supervisor', 'operador']);
const cargo = z.enum(['aseo', 'porteria']).nullable();

// Listado: admin todo; supervisor puede leerlo para asignar responsables (RF-32).
r.get('/', requireRole('admin', 'supervisor'), async (_req, res) => {
  res.json(
    await q(
      `SELECT u.id, u.nombre, u.email, u.rol, u.cargo, u.activo,
              GROUP_CONCAT(s.nombre ORDER BY s.nombre SEPARATOR ', ') AS sedes
         FROM users u
    LEFT JOIN usuario_sedes us ON us.user_id = u.id
    LEFT JOIN sedes s ON s.id = us.sede_id
     GROUP BY u.id ORDER BY u.nombre`,
    ),
  );
});

r.post('/', requireRole('admin'), async (req, res) => {
  const b = z
    .object({
      nombre: z.string().trim().min(2),
      email: z.string().email(),
      password: z.string().min(8),
      rol,
      cargo: cargo.default(null),
      sedes: z.array(z.number().int().positive()).default([]),
    })
    .parse(req.body);
  const hash = await bcrypt.hash(b.password, 10);
  const nuevo = await tx(async (cx) => {
    const ins = await run(
      'INSERT INTO users (nombre, email, password_hash, rol, cargo) VALUES (?,?,?,?,?)',
      [b.nombre, b.email, hash, b.rol, b.cargo],
      cx,
    );
    for (const s of b.sedes) await run('INSERT INTO usuario_sedes (user_id, sede_id) VALUES (?,?)', [ins.insertId, s], cx);
    return ins.insertId;
  });
  res.status(201).json({ id: nuevo });
});

r.patch('/:id', requireRole('admin'), async (req, res) => {
  const uid = id(req.params.id);
  const u = me(req);
  const b = z
    .object({
      nombre: z.string().trim().min(2).optional(),
      email: z.string().email().optional(),
      rol: rol.optional(),
      cargo: cargo.optional(),
      activo: z.boolean().optional(),
      password: z.string().min(8).optional(),
      sedes: z.array(z.number().int().positive()).optional(),
    })
    .parse(req.body);
  // No permitir que un admin se desactive ni se quite a sí mismo el rol de administrador.
  if (uid === u.id && b.activo === false) throw new HttpError(409, 'No puedes desactivar tu propia cuenta');
  if (uid === u.id && b.rol !== undefined && b.rol !== 'admin') throw new HttpError(409, 'No puedes quitarte tu propio rol de administrador');
  await tx(async (cx) => {
    const sets: string[] = [];
    const vals: any[] = [];
    const add = (col: string, v: unknown) => (sets.push(`${col} = ?`), vals.push(v));
    if (b.nombre !== undefined) add('nombre', b.nombre);
    if (b.email !== undefined) add('email', b.email);
    if (b.rol !== undefined) add('rol', b.rol);
    if (b.cargo !== undefined) add('cargo', b.cargo);
    if (b.activo !== undefined) add('activo', b.activo ? 1 : 0);
    if (b.password) add('password_hash', await bcrypt.hash(b.password, 10));
    if (sets.length) {
      const upd = await run(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...vals, uid], cx);
      if (!upd.affectedRows) throw new HttpError(404, 'Usuario no encontrado');
    }
    if (b.sedes) {
      await run('DELETE FROM usuario_sedes WHERE user_id = ?', [uid], cx);
      for (const s of b.sedes) await run('INSERT INTO usuario_sedes (user_id, sede_id) VALUES (?,?)', [uid, s], cx);
    }
  });
  res.json({ ok: true });
});

export default r;
