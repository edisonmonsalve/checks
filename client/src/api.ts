// Cliente de la API REST. Base configurable con VITE_API_URL (por defecto /api con proxy en dev).
const BASE = import.meta.env.VITE_API_URL ?? '/api';

export type Rol = 'admin' | 'supervisor' | 'operador';
export interface Usuario {
  id: number;
  nombre: string;
  email?: string;
  rol: Rol;
  cargo?: 'aseo' | 'porteria' | null;
  activo?: number;
  sedes?: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public detalles?: unknown,
  ) {
    super(message);
  }
}

const TOKEN_KEY = 'auditorias.token';
export const tokens = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

/** Si la API responde 401, invalida la sesión local para que la UI vuelva al login. */
function manejarSesion(status: number) {
  if (status !== 401) return;
  tokens.clear();
  window.dispatchEvent(new Event('auth:unauthorized'));
}

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const t = tokens.get();
  if (t) headers.authorization = `Bearer ${t}`;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const ct = r.headers.get('content-type') ?? '';
  const data = ct.includes('json') ? await r.json() : null;
  if (!r.ok) {
    manejarSesion(r.status);
    throw new ApiError(r.status, (data as { error?: string })?.error ?? `Error ${r.status}`, (data as { detalles?: unknown })?.detalles);
  }
  return data as T;
}

export async function subirArchivo<T = unknown>(path: string, file: File | Blob, nombre = 'foto'): Promise<T> {
  const form = new FormData();
  form.append('archivo', file, file instanceof File ? file.name : nombre);
  const t = tokens.get();
  const r = await fetch(BASE + path, { method: 'POST', headers: t ? { authorization: `Bearer ${t}` } : {}, body: form });
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    manejarSesion(r.status);
    throw new ApiError(r.status, (data as { error?: string })?.error ?? `Error ${r.status}`);
  }
  return data as T;
}

export async function descargarBlob(path: string): Promise<Blob> {
  const t = tokens.get();
  const r = await fetch(BASE + path, { headers: t ? { authorization: `Bearer ${t}` } : {} });
  if (!r.ok) {
    manejarSesion(r.status);
    throw new ApiError(r.status, 'No se pudo descargar');
  }
  return r.blob();
}

export const get = <T>(p: string) => api<T>('GET', p);
export const post = <T>(p: string, b?: unknown) => api<T>('POST', p, b);
export const put = <T>(p: string, b?: unknown) => api<T>('PUT', p, b);
export const patch = <T>(p: string, b?: unknown) => api<T>('PATCH', p, b);
export const del = <T>(p: string) => api<T>('DELETE', p);
