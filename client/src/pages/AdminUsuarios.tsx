import { useCallback, useEffect, useState } from 'react';
import { get, post, patch, ApiError } from '../api';
import type { UsuarioAdmin, Sede } from '../types';

interface EdicionUsuario {
  id: number;
  nombre: string;
  email: string;
  rol: string;
  cargo: string;
  activo: boolean;
  password: string;
  sedes: number[];
}

export function AdminUsuarios() {
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [edit, setEdit] = useState<EdicionUsuario | null>(null);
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
    setMensaje('');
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
      setMensaje('Usuario creado');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo crear');
    }
  }

  function abrirEdicion(u: UsuarioAdmin) {
    setError('');
    setMensaje('');
    const nombres = (u.sedes ?? '').split(',').map((s) => s.trim());
    setEdit({
      id: u.id,
      nombre: u.nombre,
      email: u.email,
      rol: u.rol,
      cargo: u.cargo ?? '',
      activo: !!u.activo,
      password: '',
      sedes: sedes.filter((s) => nombres.includes(s.nombre)).map((s) => s.id),
    });
  }

  async function guardarEdicion() {
    if (!edit) return;
    setError('');
    setMensaje('');
    try {
      await patch(`/usuarios/${edit.id}`, {
        nombre: edit.nombre,
        email: edit.email,
        rol: edit.rol,
        cargo: edit.cargo || null,
        activo: edit.activo,
        sedes: edit.sedes,
        ...(edit.password ? { password: edit.password } : {}),
      });
      setEdit(null);
      await cargar();
      setMensaje('Usuario actualizado');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo actualizar el usuario');
    }
  }

  async function toggleActivo(u: UsuarioAdmin) {
    setError('');
    setMensaje('');
    try {
      await patch(`/usuarios/${u.id}`, { activo: !u.activo });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cambiar el estado');
    }
  }

  async function cambiarRol(u: UsuarioAdmin, rol: string) {
    setError('');
    setMensaje('');
    try {
      await patch(`/usuarios/${u.id}`, { rol });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cambiar el rol');
    }
  }

  return (
    <div>
      <h1>Admin: usuarios y roles</h1>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {mensaje && (
        <div className="ok-msg" role="status">
          {mensaje}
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
                    <button className="btn outline sm" onClick={() => abrirEdicion(u)}>
                      Editar
                    </button>{' '}
                    <button className="btn outline sm" onClick={() => toggleActivo(u)}>
                      {u.activo ? 'Desactivar' : 'Activar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {edit && (
        <section className="card">
          <h2>Editar usuario</h2>
          <div className="grid cols-2">
            <div>
              <label>Nombre</label>
              <input value={edit.nombre} onChange={(e) => setEdit({ ...edit, nombre: e.target.value })} />
            </div>
            <div>
              <label>Correo</label>
              <input type="email" value={edit.email} onChange={(e) => setEdit({ ...edit, email: e.target.value })} />
            </div>
            <div>
              <label>Rol</label>
              <select value={edit.rol} onChange={(e) => setEdit({ ...edit, rol: e.target.value })}>
                <option value="operador">Operador</option>
                <option value="supervisor">Supervisor</option>
                <option value="admin">Administrador</option>
              </select>
            </div>
            <div>
              <label>Cargo</label>
              <select value={edit.cargo} onChange={(e) => setEdit({ ...edit, cargo: e.target.value })}>
                <option value="">—</option>
                <option value="aseo">Aseo</option>
                <option value="porteria">Portería</option>
              </select>
            </div>
            <div>
              <label>Nueva contraseña (opcional, mín. 8)</label>
              <input
                type="password"
                value={edit.password}
                onChange={(e) => setEdit({ ...edit, password: e.target.value })}
                autoComplete="new-password"
              />
            </div>
            <div>
              <label>
                <input type="checkbox" checked={edit.activo} onChange={(e) => setEdit({ ...edit, activo: e.target.checked })} /> Activo
              </label>
            </div>
          </div>
          <label>Sedes</label>
          <select
            multiple
            value={edit.sedes.map(String)}
            onChange={(e) => setEdit({ ...edit, sedes: [...e.target.selectedOptions].map((o) => Number(o.value)) })}
          >
            {sedes.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nombre}
              </option>
            ))}
          </select>
          <div className="acciones">
            <button className="btn" onClick={guardarEdicion}>
              Guardar cambios
            </button>
            <button className="btn outline" onClick={() => setEdit(null)}>
              Cancelar
            </button>
          </div>
        </section>
      )}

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
          <div>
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
          </div>
        </div>
        <div className="acciones">
          <button className="btn" onClick={crear}>
            Crear usuario
          </button>
        </div>
      </section>
    </div>
  );
}
