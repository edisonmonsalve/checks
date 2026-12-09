import type { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { errorHandler, HttpError, id, inList, requireRole, type AuthUser } from './http.js';

function fakeRes() {
  const res = {
    status: vi.fn(),
    json: vi.fn(),
  };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res as unknown as Response & { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> };
}

const req = (user?: AuthUser) => ({ user }) as Request;
const next = () => vi.fn() as unknown as NextFunction;

describe('id', () => {
  it('acepta enteros positivos', () => {
    expect(id('7')).toBe(7);
    expect(id(12)).toBe(12);
  });

  it.each(['x', '0', '-1', '1.5', ''])('rechaza %s con 400', (valor) => {
    expect(() => id(valor)).toThrowError(HttpError);
    try {
      id(valor);
    } catch (e) {
      expect((e as HttpError).status).toBe(400);
    }
  });
});

describe('inList', () => {
  it('devuelve la lista original si tiene elementos', () => {
    expect(inList([1, 2, 3])).toEqual([1, 2, 3]);
  });

  it('evita un IN () vacío', () => {
    expect(inList([])).toEqual([0]);
  });
});

describe('requireRole', () => {
  it('deja pasar al rol permitido', () => {
    const n = next();
    requireRole('admin')(req({ id: 1, rol: 'admin', nombre: 'Ana' }), fakeRes(), n);
    expect(n).toHaveBeenCalledOnce();
  });

  it('rechaza roles no permitidos con 403', () => {
    expect(() => requireRole('admin')(req({ id: 2, rol: 'operador', nombre: 'Luis' }), fakeRes(), next())).toThrowError('Sin permiso');
  });

  it('rechaza peticiones sin sesión con 403', () => {
    expect(() => requireRole('admin')(req(), fakeRes(), next())).toThrowError('Sin permiso');
  });
});

describe('errorHandler', () => {
  const manejar = (err: unknown) => {
    const res = fakeRes();
    const espia = vi.spyOn(console, 'error').mockImplementation(() => {});
    errorHandler(err, { requestId: 'rid-1' } as Request, res, next());
    espia.mockRestore();
    return res;
  };

  it('traduce HttpError a su estado', () => {
    const res = manejar(new HttpError(404, 'No existe'));
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: 'No existe' });
  });

  it('devuelve 422 con detalles de Zod', () => {
    const parsed = z.object({ email: z.string().email() }).safeParse({ email: 'no-es-correo' });
    const res = manejar(parsed.error);
    expect(res.status).toHaveBeenCalledWith(422);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Datos inválidos', detalles: expect.any(Array) }));
  });

  it('devuelve 400 para JSON inválido', () => {
    const err = Object.assign(new SyntaxError('mal'), { body: '{' });
    const res = manejar(err);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('devuelve 413 para cuerpos demasiado grandes', () => {
    const res = manejar({ type: 'entity.too.large' });
    expect(res.status).toHaveBeenCalledWith(413);
  });

  it('devuelve 413 cuando la imagen supera el límite', () => {
    const res = manejar({ code: 'LIMIT_FILE_SIZE' });
    expect(res.status).toHaveBeenCalledWith(413);
  });

  it('devuelve 409 para duplicados y referencias en uso', () => {
    expect(manejar({ code: 'ER_DUP_ENTRY' }).status).toHaveBeenCalledWith(409);
    expect(manejar({ code: 'ER_ROW_IS_REFERENCED_2' }).status).toHaveBeenCalledWith(409);
  });

  it('oculta los detalles de un error inesperado', () => {
    const res = manejar(new Error('secreto interno'));
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: 'Error interno', requestId: 'rid-1' });
  });
});
