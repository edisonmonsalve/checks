import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { log, q, run, tx } from '../db.js';
import { auth, HttpError, id, inList, me, requireRole, sedesDe } from '../http.js';

const r = Router();
r.use(auth);

const rol = z.enum(['admin', 'supervisor', 'operador']);
const cargo = z.enum(['aseo', 'porteria']).nullable();

// Listado: admin todo; supervisor solo usuarios activos de sus sedes y sin correo (RF-32).
r.get('/', requireRole('admin', 'supervisor'), async (req, res) => {
  const u = me(req);
  if (u.rol === 'admin') {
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
    return;
  }
  const sedes = (await sedesDe(u)) ?? [];
  res.json(
    await q(
      `SELECT DISTINCT u.id, u.nombre, u.rol, u.cargo
         FROM users u
    LEFT JOIN usuario_sedes us ON us.user_id = u.id
        WHERE u.activo = 1 AND (u.rol = 'admin' OR us.sede_id IN (?))
        ORDER BY u.nombre`,
      [inList(sedes)],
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
    await log(cx, me(req).id, 'usuario', ins.insertId, 'crear', { rol: b.rol, cargo: b.cargo, sedes: b.sedes });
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
  if (uid === u.id && b.rol !== undefined && b.rol !== 'admin')
    throw new HttpError(409, 'No puedes quitarte tu propio rol de administrador');
  await tx(async (cx) => {
    const [objetivo] = await q<{ rol: string; activo: number }>('SELECT rol, activo FROM users WHERE id = ?', [uid], cx);
    if (!objetivo) throw new HttpError(404, 'Usuario no encontrado');
    // No dejar el sistema sin administradores activos.
    const quitaAdmin = objetivo.rol === 'admin' && ((b.rol !== undefined && b.rol !== 'admin') || b.activo === false);
    if (quitaAdmin) {
      const [{ n }] = await q<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE rol = 'admin' AND activo = 1 AND id <> ?", [uid], cx);
      if (!n) throw new HttpError(409, 'Debe quedar al menos un administrador activo');
    }
    const sets: string[] = [];
    const vals: any[] = [];
    const add = (col: string, v: unknown) => (sets.push(`${col} = ?`), vals.push(v));
    let revocar = false;
    if (b.nombre !== undefined) add('nombre', b.nombre);
    if (b.email !== undefined) add('email', b.email);
    if (b.rol !== undefined) {
      add('rol', b.rol);
      if (b.rol !== objetivo.rol) revocar = true;
    }
    if (b.cargo !== undefined) add('cargo', b.cargo);
    if (b.activo !== undefined) {
      add('activo', b.activo ? 1 : 0);
      if (!b.activo) revocar = true;
    }
    if (b.password) {
      add('password_hash', await bcrypt.hash(b.password, 10));
      revocar = true;
    }
    // Cambios sensibles invalidan las sesiones abiertas de ese usuario.
    if (revocar) sets.push('token_version = token_version + 1');
    if (sets.length) await run(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`, [...vals, uid], cx);
    if (b.sedes) {
      await run('DELETE FROM usuario_sedes WHERE user_id = ?', [uid], cx);
      for (const s of b.sedes) await run('INSERT INTO usuario_sedes (user_id, sede_id) VALUES (?,?)', [uid, s], cx);
    }
    if (Object.keys(b).length) {
      await log(cx, u.id, 'usuario', uid, 'actualizar', {
        campos: Object.keys(b),
        rol: b.rol,
        activo: b.activo,
        password_reset: !!b.password,
        sedes: b.sedes,
      });
    }
  });
  res.json({ ok: true });
});

export default r;
