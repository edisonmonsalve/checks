import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, get } from '../api';
import type { NCResumen, ResumenNC, Sede } from '../types';

export function NoConformidades() {
  const [ncs, setNcs] = useState<NCResumen[]>([]);
  const [resumen, setResumen] = useState<ResumenNC | null>(null);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [f, setF] = useState({ estado: '', sede_id: '', critica: '', vencidas: '' });
  const [page, setPage] = useState(1);
  const [hayMas, setHayMas] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    const params = new URLSearchParams({ limit: '20', page: String(page) });
    if (f.estado) params.set('estado', f.estado);
    if (f.sede_id) params.set('sede_id', f.sede_id);
    if (f.critica) params.set('critica', f.critica);
    if (f.vencidas) params.set('vencidas', f.vencidas);
    try {
      const rows = await get<NCResumen[]>(`/no-conformidades?${params.toString()}`); // RF-29
      setNcs(rows);
      setHayMas(rows.length === 20);
      setError('');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las no conformidades');
    }
  }, [f, page]);

  useEffect(() => {
    void cargar();
  }, [cargar]);
  useEffect(() => {
    get<ResumenNC>('/no-conformidades/resumen')
      .then(setResumen)
      .catch(() => {});
    get<Sede[]>('/sedes')
      .then(setSedes)
      .catch(() => {});
  }, []);

  function cambiarFiltro(campo: keyof typeof f, valor: string) {
    setF((prev) => ({ ...prev, [campo]: valor }));
    setPage(1);
  }

  return (
    <div>
      <h1>No conformidades</h1>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      {resumen && (
        <div className="grid cols-2">
          <div className="card">
            <strong>{resumen.abiertas}</strong> abiertas
          </div>
          <div className="card">
            <strong>{resumen.en_ejecucion}</strong> en ejecución
          </div>
          <div className="card">
            <strong>{resumen.cerradas}</strong> cerradas
          </div>
          <div className="card">
            <strong>{resumen.vencidas}</strong> vencidas
          </div>
        </div>
      )}

      <section className="card">
        <div className="grid cols-2">
          <div>
            <label>Estado</label>
            <select value={f.estado} onChange={(e) => cambiarFiltro('estado', e.target.value)}>
              <option value="">Todos</option>
              <option value="abierta">Abierta</option>
              <option value="en_ejecucion">En ejecución</option>
              <option value="cerrada">Cerrada</option>
            </select>
          </div>
          <div>
            <label>Sede</label>
            <select value={f.sede_id} onChange={(e) => cambiarFiltro('sede_id', e.target.value)}>
              <option value="">Todas</option>
              {sedes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>Criticidad</label>
            <select value={f.critica} onChange={(e) => cambiarFiltro('critica', e.target.value)}>
              <option value="">Todas</option>
              <option value="1">Crítica</option>
              <option value="0">No crítica</option>
            </select>
          </div>
          <div>
            <label>Vencidas</label>
            <select value={f.vencidas} onChange={(e) => cambiarFiltro('vencidas', e.target.value)}>
              <option value="">Todas</option>
              <option value="1">Solo vencidas</option>
            </select>
          </div>
        </div>
      </section>

      {ncs.length === 0 ? (
        <p className="muted">Sin no conformidades.</p>
      ) : (
        <ul className="lista">
          {ncs.map((n) => (
            <li key={n.id} className="card">
              <div className="acciones">
                {n.critica ? <span className="badge nc">Crítica</span> : null}
                <span className={`badge ${n.estado === 'cerrada' ? 'ok' : 'info'}`}>{n.estado}</span>
                {n.vencida ? <span className="badge nc">Vencida</span> : null}
              </div>
              <div style={{ margin: '6px 0' }}>{n.texto}</div>
              <div className="muted">
                {n.area} · {n.sede}
              </div>
              <div className="acciones">
                <Link className="btn outline sm" to={`/no-conformidades/${n.id}`}>
                  Ver / acciones
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}

      {(page > 1 || hayMas) && (
        <div className="acciones" aria-label="Paginación de no conformidades">
          <button className="btn outline sm" disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Anterior
          </button>
          <span className="muted">Página {page}</span>
          <button className="btn outline sm" disabled={!hayMas} onClick={() => setPage((p) => p + 1)}>
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
}
