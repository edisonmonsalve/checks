import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { ApiError } from '../api';

export function Login() {
  const { usuario, login } = useAuth();
  const loc = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (usuario) return <Navigate to={(loc.state as { from?: string })?.from ?? '/'} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      // RF-01: mensaje genérico, no revela qué dato falló.
      setError(err instanceof ApiError ? err.message : 'Credenciales inválidas');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={onSubmit}>
        <div className="brand">
          <img src="/icon.svg" alt="" width={32} height={32} />
          <span>DISCOL · Auditorías</span>
        </div>
        <h1>Inicio de sesión</h1>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <label htmlFor="email">Correo</label>
        <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label htmlFor="password">Contraseña</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button className="btn btn-block" style={{ marginTop: 16 }} disabled={busy} type="submit">
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </div>
  );
}
