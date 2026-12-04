import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { q } from '../db.js';
import { auth, HttpError, me, signToken } from '../http.js';

const r = Router();

// Límite de intentos de ingreso (RNF-03): máx. INTENTOS fallos por correo+IP en VENTANA ms.
const INTENTOS = 5;
const VENTANA = 15 * 60 * 1000;
const intentos = new Map<string, { n: number; hasta: number }>();

function claveLogin(ip: string, email: string) {
  return `${ip}|${email.toLowerCase()}`;
}
function verificarLimite(k: string) {
  const a = intentos.get(k);
  if (a && a.hasta > Date.now() && a.n >= INTENTOS) throw new HttpError(429, 'Demasiados intentos; intenta más tarde');
}
function fallo(k: string) {
  const a = intentos.get(k);
  if (a && a.hasta > Date.now()) a.n++;
  else intentos.set(k, { n: 1, hasta: Date.now() + VENTANA });
}

r.post('/login', async (req, res) => {
  const { email, password } = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
  const k = claveLogin(req.ip ?? '', email);
  verificarLimite(k);
  const [u] = await q('SELECT id, nombre, password_hash, rol, cargo FROM users WHERE email = ? AND activo = 1', [email]);
  if (!u || !(await bcrypt.compare(password, u.password_hash))) {
    fallo(k);
    throw new HttpError(401, 'Credenciales inválidas');
  }
  intentos.delete(k);
  res.json({
    token: signToken({ id: u.id, rol: u.rol, nombre: u.nombre }),
    usuario: { id: u.id, nombre: u.nombre, rol: u.rol, cargo: u.cargo },
  });
});

r.get('/me', auth, async (req, res) => {
  const [u] = await q('SELECT id, nombre, email, rol, cargo FROM users WHERE id = ?', [me(req).id]);
  res.json(u);
});

export default r;
