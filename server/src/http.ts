import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { ZodError } from 'zod';
import env from './config.js';
import { q } from './db.js';

export type Rol = 'admin' | 'supervisor' | 'operador';
export interface AuthUser {
  id: number;
  rol: Rol;
  nombre: string;
  /** Versión del token: si no coincide con la de la base, la sesión fue revocada. */
  tv?: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      requestId?: string;
    }
  }
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Identificador de correlación para logs y respuestas de error. */
export function asignarRequestId(req: Request, res: Response, next: NextFunction) {
  const entrante = String(req.headers['x-request-id'] ?? '').slice(0, 100);
  const rid = entrante || randomUUID();
  req.requestId = rid;
  res.setHeader('x-request-id', rid);
  next();
}

export const signToken = (u: AuthUser) => jwt.sign(u, env.JWT_SECRET, { expiresIn: '12h', algorithm: 'HS256' });

export async function auth(req: Request, _res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) throw new HttpError(401, 'No autenticado');
  let p: AuthUser;
  try {
    p = jwt.verify(h.slice(7), env.JWT_SECRET, { algorithms: ['HS256'] }) as unknown as AuthUser;
  } catch {
    throw new HttpError(401, 'Sesión inválida o vencida');
  }
  // Revalida contra la base: usuario activo, rol vigente y versión de token
  // (la sesión no sobrevive a una desactivación, cambio de contraseña o cierre).
  const [u] = await q<{ id: number; rol: Rol; nombre: string; activo: number; token_version: number }>(
    'SELECT id, rol, nombre, activo, token_version FROM users WHERE id = ?',
    [p.id],
  );
  if (!u || !u.activo || (p.tv ?? 0) !== u.token_version) throw new HttpError(401, 'Sesión inválida o vencida');
  req.user = { id: u.id, rol: u.rol, nombre: u.nombre, tv: u.token_version };
  next();
}

export const requireRole =
  (...roles: Rol[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.rol)) throw new HttpError(403, 'Sin permiso');
    next();
  };

export const me = (req: Request): AuthUser => req.user!;

export function id(v: unknown): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1) throw new HttpError(400, 'Id inválido');
  return n;
}

/** Sedes a las que accede el usuario. null = todas (admin). */
export async function sedesDe(u: AuthUser): Promise<number[] | null> {
  if (u.rol === 'admin') return null;
  const rows = await q<{ sede_id: number }>('SELECT sede_id FROM usuario_sedes WHERE user_id = ?', [u.id]);
  return rows.map((r) => r.sede_id);
}

/** Para usar dentro de IN (?): una lista vacía rompería el SQL. */
export const inList = (ids: number[]) => (ids.length ? ids : [0]);

export async function assertSede(u: AuthUser, sedeId: number) {
  const s = await sedesDe(u);
  if (s && !s.includes(sedeId)) throw new HttpError(403, 'No tienes acceso a esta sede');
}

export function errorHandler(err: any, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof ZodError) {
    res.status(422).json({ error: 'Datos inválidos', detalles: err.issues });
  } else if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
  } else if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && 'body' in err)) {
    res.status(400).json({ error: 'JSON inválido' });
  } else if (err?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Cuerpo de la petición demasiado grande' });
  } else if (err?.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({ error: 'La imagen supera los 5 MB' });
  } else if (err?.name === 'MulterError' || String(err?.code ?? '').startsWith('LIMIT_')) {
    res.status(400).json({ error: 'Archivo inválido' });
  } else if (err?.code === 'ER_DUP_ENTRY') {
    res.status(409).json({ error: 'Ya existe un registro igual' });
  } else if (err?.code === 'ER_NO_REFERENCED_ROW_2' || err?.code === 'ER_ROW_IS_REFERENCED_2') {
    res.status(409).json({ error: 'Referencia inválida o recurso en uso' });
  } else {
    // No registrar el error completo: puede contener SQL o datos personales.
    const contexto = {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      name: err?.name,
      code: err?.code,
      message: err?.message,
    };
    if (env.NODE_ENV === 'production') console.error(contexto);
    else console.error(contexto, err?.stack);
    res.status(500).json({ error: 'Error interno', requestId: req.requestId });
  }
}
