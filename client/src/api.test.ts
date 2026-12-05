import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, tokens } from './api';

afterEach(() => {
  tokens.clear();
  vi.unstubAllGlobals();
});

describe('tokens', () => {
  it('guarda, lee y limpia el token', () => {
    expect(tokens.get()).toBeNull();
    tokens.set('abc');
    expect(tokens.get()).toBe('abc');
    tokens.clear();
    expect(tokens.get()).toBeNull();
  });
});

describe('api', () => {
  it('envía el token y devuelve el JSON', async () => {
    tokens.set('token-1');
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ ok: true }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(api('GET', '/salud')).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/salud'),
      expect.objectContaining({ method: 'GET', headers: expect.objectContaining({ authorization: 'Bearer token-1' }) }),
    );
  });

  it('lanza ApiError y cierra la sesión ante un 401', async () => {
    tokens.set('token-2');
    const alExpirar = vi.fn();
    window.addEventListener('auth:unauthorized', alExpirar);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 401,
        headers: { get: () => 'application/json' },
        json: async () => ({ error: 'Sesión inválida' }),
      })),
    );

    await expect(api('GET', '/privado')).rejects.toBeInstanceOf(ApiError);
    expect(tokens.get()).toBeNull();
    expect(alExpirar).toHaveBeenCalledOnce();
    window.removeEventListener('auth:unauthorized', alExpirar);
  });
});
