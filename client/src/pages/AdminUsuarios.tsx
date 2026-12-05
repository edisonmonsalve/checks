import { useCallback, useEffect, useState } from 'react';
import { get, post, patch, ApiError } from '../api';
import type { UsuarioAdmin, Sede } from '../types';

export function AdminUsuarios() {
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [error, setError] = useState('');
  const [f, setF] = useState({ nombre: '', email: '', password: '', rol: 'operador', cargo: '', sedes: [] as number[] });

  const cargar = useCallback(async () => {
    setUsuarios(await get<UsuarioAdmin[]>('/usuarios'));
  }, []);
  useEffect(() => {
    void cargar();
    get<Sede[]>('/sedes')
      .then(setSedes)
      .catch(() => {});
  }, [cargar]);

  async function crear() {
    setError('');
    try {
      await post('/usuarios', {
        nombre: f.nombre,
        email: f.email,
        password: f.password,
        rol: f.rol,
        cargo: f.cargo || null,
        sedes: f.sedes,
      });
      setF({ nombre: '', email: '', password: '', rol: 'operador', cargo: '', sedes: [] });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo crear');
    }
  }
  async function toggleActivo(u: UsuarioAdmin) {
    await patch(`/usuarios/${u.id}`, { activo: !u.activo });
    await cargar();
  }
  async function resetPassword(u: UsuarioAdmin) {
    const pw = window.prompt(`Nueva contraseña para ${u.nombre} (mín. 8)`);
    if (!pw) return;
    try {
      await patch(`/usuarios/${u.id}`, { password: pw });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Error');
    }
  }
  async function cambiarRol(u: UsuarioAdmin, rol: string) {
    await patch(`/usuarios/${u.id}`, { rol });
    await cargar();
  }

  return (
    <div>
      <h1>Admin: usuarios y roles</h1>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      <section className="card">
        <h2>Usuarios</h2>
        <div className="tabla-scroll">
          <table className="tabla">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo</th>
                <th>Rol</th>
                <th>Cargo</th>
                <th>Sedes</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((u) => (
                <tr key={u.id}>
                  <td>{u.nombre}</td>
                  <td>{u.email}</td>
                  <td>
                    <select value={u.rol} onChange={(e) => cambiarRol(u, e.target.value)}>
                      <option value="operador">Operador</option>
                      <option value="supervisor">Supervisor</option>
                      <option value="admin">Administrador</option>
                    </select>
                  </td>
                  <td>{u.cargo ?? '—'}</td>
                  <td className="muted">{u.sedes ?? ''}</td>
                  <td>{u.activo ? 'Activo' : 'Inactivo'}</td>
                  <td>
                    <button className="btn outline sm" onClick={() => toggleActivo(u)}>
                      {u.activo ? 'Desactivar' : 'Activar'}
                    </button>{' '}
                    <button className="btn outline sm" onClick={() => resetPassword(u)}>
                      Reset contraseña
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Crear usuario</h2>
        <div className="grid cols-2">
          <div>
            <label>Nombre</label>
            <input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          </div>
          <div>
            <label>Correo</label>
            <input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </div>
          <div>
            <label>Contraseña</label>
            <input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          </div>
          <div>
            <label>Rol</label>
            <select value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })}>
              <option value="operador">Operador</option>
              <option value="supervisor">Supervisor</option>
              <option value="admin">Administrador</option>
            </select>
          </div>
          <div>
            <label>Cargo</label>
            <select value={f.cargo} onChange={(e) => setF({ ...f, cargo: e.target.value })}>
              <option value="">—</option>
              <option value="aseo">Aseo</option>
              <option value="porteria">Portería</option>
            </select>
          </div>
        </div>
        <label>Sedes</label>
        <select
          multiple
          value={f.sedes.map(String)}
          onChange={(e) => setF({ ...f, sedes: [...e.target.selectedOptions].map((o) => Number(o.value)) })}
        >
          {sedes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
        </select>
        <div className="acciones">
          <button className="btn" onClick={crear}>
            Crear usuario
          </button>
        </div>
      </section>
    </div>
  );
}
