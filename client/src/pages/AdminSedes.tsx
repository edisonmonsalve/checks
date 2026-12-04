import { useCallback, useEffect, useState } from 'react';
import { get, post, patch, del, ApiError } from '../api';
import type { Sede, Piso } from '../types';

export function AdminSedes() {
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [sel, setSel] = useState<Sede | null>(null);
  const [pisos, setPisos] = useState<Piso[]>([]);
  const [error, setError] = useState('');
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [pisoNombre, setPisoNombre] = useState('');

  const cargar = useCallback(async () => { setSedes(await get<Sede[]>('/sedes')); }, []);
  useEffect(() => { void cargar(); }, [cargar]);

  async function abrir(s: Sede) { setSel(s); setPisos(await get<Piso[]>(`/sedes/${s.id}/pisos`)); }
  async function crearSede() {
    if (nombre.trim().length < 2) return;
    try { await post('/sedes', { nombre, direccion: direccion || null }); setNombre(''); setDireccion(''); await cargar(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'No se pudo crear'); }
  }
  async function toggleActiva(s: Sede) { await patch(`/sedes/${s.id}`, { activa: !s.activa }); await cargar(); }
  async function guardarSede(s: Sede, body: Partial<Sede>) { await patch(`/sedes/${s.id}`, body); await cargar(); }
  async function crearPiso() {
    if (!sel || !pisoNombre.trim()) return;
    await post(`/sedes/${sel.id}/pisos`, { nombre: pisoNombre, orden: pisos.length }); setPisoNombre(''); await abrir(sel);
  }
  async function editarPiso(p: Piso, body: Partial<Piso>) { if (!sel) return; await patch(`/sedes/${sel.id}/pisos/${p.id}`, body); await abrir(sel); }
  async function borrarPiso(p: Piso) { if (!sel) return; await del(`/sedes/${sel.id}/pisos/${p.id}`); await abrir(sel); }

  return (
    <div>
      <h1>Admin: sedes y pisos</h1>
      {error && <div className="error" role="alert">{error}</div>}
      <div className="grid cols-2">
        <section className="card">
          <h2>Sedes</h2>
          <ul className="lista">
            {sedes.map((s) => (
              <li key={s.id} className="card">
                <input defaultValue={s.nombre} onBlur={(e) => e.target.value !== s.nombre && guardarSede(s, { nombre: e.target.value })} />
                <input defaultValue={s.direccion ?? ''} placeholder="Dirección" onBlur={(e) => guardarSede(s, { direccion: e.target.value || null })} />
                <div className="acciones">
                  {!s.activa && <span className="badge na">Inactiva</span>}
                  <button className="btn outline sm" onClick={() => abrir(s)}>Pisos</button>
                  <button className="btn outline sm" onClick={() => toggleActiva(s)}>{s.activa ? 'Desactivar' : 'Activar'}</button>
                </div>
              </li>
            ))}
          </ul>
          <label>Nueva sede</label><input value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <label>Dirección</label><input value={direccion} onChange={(e) => setDireccion(e.target.value)} />
          <div className="acciones"><button className="btn" onClick={crearSede}>Crear sede</button></div>
        </section>

        <section className="card">
          <h2>{sel ? `Pisos: ${sel.nombre}` : 'Selecciona una sede'}</h2>
          {sel && (
            <>
              <ul className="lista">
                {pisos.map((p) => (
                  <li key={p.id} className="card">
                    <input defaultValue={p.nombre} onBlur={(e) => e.target.value !== p.nombre && editarPiso(p, { nombre: e.target.value })} />
                    <input type="number" defaultValue={p.orden} onBlur={(e) => editarPiso(p, { orden: Number(e.target.value) })} />
                    <button className="btn danger sm" onClick={() => borrarPiso(p)}>Borrar</button>
                  </li>
                ))}
              </ul>
              <label>Nuevo piso / área</label><input value={pisoNombre} onChange={(e) => setPisoNombre(e.target.value)} />
              <div className="acciones"><button className="btn" onClick={crearPiso}>Agregar piso</button></div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
