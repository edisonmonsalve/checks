import { useCallback, useEffect, useState } from 'react';
import { get, post, patch, ApiError } from '../api';
import type { Lista, ItemLista } from '../types';

export function AdminListas() {
  const [listas, setListas] = useState<Lista[]>([]);
  const [sel, setSel] = useState<Lista | null>(null);
  const [items, setItems] = useState<ItemLista[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [nombre, setNombre] = useState('');

  const cargar = useCallback(async () => {
    setListas(await get<Lista[]>('/listas'));
  }, []);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function abrir(l: Lista) {
    setSel(l);
    setMsg('');
    setError('');
    try {
      const v = await get<{ items: ItemLista[] }>(`/listas/${l.id}/vigente`);
      setItems(v.items.map((i) => ({ ...i })));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo abrir la lista');
    }
  }

  async function crearLista() {
    if (nombre.trim().length < 2) return;
    try {
      await post('/listas', { nombre, items: [{ area: 'General', texto: 'Ítem inicial', critico: false, foto_requerida: false }] });
      setNombre('');
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo crear');
    }
  }

  async function publicar() {
    if (!sel) return;
    setError('');
    setMsg('');
    try {
      const r = await post<{ version: number }>(`/listas/${sel.id}/versiones`, { items: items.map(strip) });
      setMsg(`Versión ${r.version} publicada.`);
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo publicar');
    }
  }

  async function toggleActiva(l: Lista) {
    setError('');
    try {
      await patch(`/listas/${l.id}`, { activa: !l.activa });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cambiar el estado');
    }
  }

  return (
    <div>
      <h1>Admin: listas de chequeo</h1>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {msg && (
        <div className="ok-msg" role="status">
          {msg}
        </div>
      )}

      <div className="grid cols-2">
        <section className="card">
          <h2>Listas</h2>
          <ul className="lista">
            {listas.map((l) => (
              <li key={l.id} className="card">
                <strong>{l.nombre}</strong>{' '}
                <span className="muted">
                  v{l.version} · {l.items} ítems
                </span>
                <div className="acciones">
                  <button className="btn outline sm" onClick={() => abrir(l)}>
                    Editar
                  </button>
                  <button className="btn outline sm" onClick={() => toggleActiva(l)}>
                    {l.activa ? 'Desactivar' : 'Activar'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <label htmlFor="nl">Nueva lista</label>
          <input id="nl" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <div className="acciones">
            <button className="btn" onClick={crearLista}>
              Crear lista
            </button>
          </div>
        </section>

        <section className="card">
          <h2>{sel ? `Editar: ${sel.nombre}` : 'Selecciona una lista'}</h2>
          {sel && (
            <>
              {items.map((it, idx) => (
                <div key={idx} className="card">
                  <label>Área / piso</label>
                  <input
                    value={it.area}
                    onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, area: e.target.value } : x)))}
                  />
                  <label>Texto</label>
                  <input
                    value={it.texto}
                    onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, texto: e.target.value } : x)))}
                  />
                  <label className="chk">
                    <input
                      type="checkbox"
                      checked={!!it.critico}
                      onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, critico: e.target.checked ? 1 : 0 } : x)))}
                    />{' '}
                    Crítico
                  </label>
                  <label className="chk">
                    <input
                      type="checkbox"
                      checked={!!it.foto_requerida}
                      onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, foto_requerida: e.target.checked ? 1 : 0 } : x)))}
                    />{' '}
                    Foto requerida
                  </label>
                  <button className="btn danger sm" onClick={() => setItems(items.filter((_, j) => j !== idx))}>
                    Quitar
                  </button>
                </div>
              ))}
              <div className="acciones">
                <button
                  className="btn outline"
                  onClick={() =>
                    setItems([
                      ...items,
                      { id: -Date.now(), area: 'General', texto: 'Nuevo ítem', critico: 0, foto_requerida: 0, orden: items.length },
                    ])
                  }
                >
                  Agregar ítem
                </button>
                <button className="btn" onClick={publicar}>
                  Publicar versión nueva
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function strip(it: ItemLista) {
  return { area: it.area, texto: it.texto, critico: !!it.critico, foto_requerida: !!it.foto_requerida };
}
