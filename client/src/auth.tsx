import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { get, post, tokens, type Usuario } from './api';

interface AuthState {
  usuario: Usuario | null;
  cargando: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  esAdmin: boolean;
  esSupervisor: boolean;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    let vivo = true;
    if (!tokens.get()) {
      setCargando(false);
      return;
    }
    get<Usuario>('/auth/me')
      .then((u) => vivo && setUsuario(u))
      .catch(() => {
        tokens.clear();
        if (vivo) setUsuario(null);
      })
      .finally(() => {
        if (vivo) setCargando(false);
      });
    return () => {
      vivo = false;
    };
  }, []);

  useEffect(() => {
    const alExpirar = () => setUsuario(null);
    window.addEventListener('auth:unauthorized', alExpirar);
    return () => window.removeEventListener('auth:unauthorized', alExpirar);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const r = await post<{ token: string; usuario: Usuario }>('/auth/login', { email, password });
    tokens.set(r.token);
    setUsuario(r.usuario);
  }, []);

  const logout = useCallback(() => {
    // RF-03: revoca la sesión en el servidor y descarta el token local.
    void post('/auth/logout').catch(() => undefined);
    tokens.clear();
    setUsuario(null);
  }, []);

  return (
    <Ctx.Provider
      value={{
        usuario,
        cargando,
        login,
        logout,
        esAdmin: usuario?.rol === 'admin',
        esSupervisor: usuario?.rol === 'supervisor' || usuario?.rol === 'admin',
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components -- el hook comparte el contexto del proveedor.
export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth fuera de AuthProvider');
  return c;
}
