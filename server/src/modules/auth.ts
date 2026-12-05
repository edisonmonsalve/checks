import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import env from '../config.js';
import { q } from '../db.js';
import { auth, HttpError, me, signToken, type Rol } from '../http.js';

const r = Router();

// RNF-03: lÃ­mite de intentos de ingreso. Dos cubos:
//  - IP+correo: 5 fallos (no cuenta los inicios correctos).
//  - IP: evita credential stuffing rotando correos.
const VENTANA = 15 * 60 * 1000;
const MENSAJE_LIMITE = 'Demasiados intentos; intenta más tarde';
const esDev = env.NODE_ENV === 'development';

const limitePorCuenta = rateLimit({
  windowMs: VENTANA,
  limit: 5,
  skip: () => esDev,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip ?? '0.0.0.0')}|${String((req.body as { email?: unknown })?.email ?? '').toLowerCase()}`,
  handler: (_req, res) => {
    res.status(429).json({ error: MENSAJE_LIMITE });
  },
});

const limitePorIp = rateLimit({
  windowMs: VENTANA,
  limit: 30,
  skip: () => esDev,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (_req, res) => {
    res.status(429).json({ error: MENSAJE_LIMITE });
  },
});

// Comparar siempre contra un hash evita distinguir por tiempo si el correo existe.
const HASH_DUMMY = bcrypt.hashSync('usuario-inexistente', 10);

r.post('/login', limitePorIp, limitePorCuenta, async (req, res) => {
  const { email, password } = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
  const [u] = await q<{ id: number; nombre: string; password_hash: string; rol: Rol; cargo: string | null }>(
    'SELECT id, nombre, password_hash, rol, cargo FROM users WHERE email = ? AND activo = 1',
    [email],
  );
  const ok = await bcrypt.compare(password, u?.password_hash ?? HASH_DUMMY);
  if (!u || !ok) throw new HttpError(401, 'Credenciales invÃ¡lidas');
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
