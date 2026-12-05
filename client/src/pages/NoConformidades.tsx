import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { get } from '../api';
import type { NCResumen, ResumenNC, Sede } from '../types';

export function NoConformidades() {
  const [ncs, setNcs] = useState<NCResumen[]>([]);
  const [resumen, setResumen] = useState<ResumenNC | null>(null);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [f, setF] = useState({ estado: '', sede_id: '', critica: '', vencidas: '' });

  const cargar = useCallback(async () => {
    const params = new URLSearchParams();
    if (f.estado) params.set('estado', f.estado);
    if (f.sede_id) params.set('sede_id', f.sede_id);
    if (f.critica) params.set('critica', f.critica);
    if (f.vencidas) params.set('vencidas', f.vencidas);
    const qs = params.toString();
    setNcs(await get<NCResumen[]>(`/no-conformidades${qs ? '?' + qs : ''}`)); // RF-29
  }, [f]);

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

  return (
    <div>
      <h1>No conformidades</h1>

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
            <select value={f.estado} onChange={(e) => setF({ ...f, estado: e.target.value })}>
              <option value="">Todos</option>
              <option value="abierta">Abierta</option>
              <option value="en_ejecucion">En ejecución</option>
              <option value="cerrada">Cerrada</option>
            </select>
          </div>
          <div>
            <label>Sede</label>
            <select value={f.sede_id} onChange={(e) => setF({ ...f, sede_id: e.target.value })}>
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
            <select value={f.critica} onChange={(e) => setF({ ...f, critica: e.target.value })}>
              <option value="">Todas</option>
              <option value="1">Crítica</option>
              <option value="0">No crítica</option>
            </select>
          </div>
          <div>
            <label>Vencidas</label>
            <select value={f.vencidas} onChange={(e) => setF({ ...f, vencidas: e.target.value })}>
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
    </div>
  );
}
