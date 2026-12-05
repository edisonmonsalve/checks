import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { get, post, ApiError } from '../api';
import type { Sede, Lista, InspeccionResumen } from '../types';

export function Inicio() {
  const nav = useNavigate();
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [listas, setListas] = useState<Lista[]>([]);
  const [sedeId, setSedeId] = useState<number | ''>('');
  const [listaId, setListaId] = useState<number | ''>('');
  const [historial, setHistorial] = useState<InspeccionResumen[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    get<Sede[]>('/sedes')
      .then((s) => {
        setSedes(s);
        if (s.length) setSedeId(s[0].id);
      })
      .catch(() => setError('No se pudieron cargar las sedes'));
    get<Lista[]>('/listas')
      .then((l) => {
        setListas(l);
        if (l.length) setListaId(l[0].id);
      })
      .catch(() => {});
    get<InspeccionResumen[]>('/inspecciones?limit=10')
      .then(setHistorial)
      .catch(() => {});
  }, []);

  async function iniciar() {
    if (sedeId === '' || listaId === '') return;
    setBusy(true);
    setError('');
    try {
      const r = await post<{ id: number }>('/inspecciones', { sede_id: sedeId, lista_id: listaId });
      nav(`/inspecciones/${r.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo iniciar el chequeo');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1>Inicio</h1>
        <p className="page-sub">Registra un chequeo de cierre o continúa uno en curso.</p>
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      <section className="card">
        <h2>Nuevo chequeo</h2>
        <label htmlFor="sede">Sede</label>
        <select id="sede" value={sedeId} onChange={(e) => setSedeId(Number(e.target.value))}>
          {sedes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nombre}
            </option>
          ))}
        </select>
        <label htmlFor="lista">Lista de chequeo</label>
        <select id="lista" value={listaId} onChange={(e) => setListaId(Number(e.target.value))}>
          {listas.map((l) => (
            <option key={l.id} value={l.id}>
              {l.nombre}
            </option>
          ))}
        </select>
        <div className="acciones">
          <button className="btn btn-block" disabled={busy || sedeId === '' || listaId === ''} onClick={iniciar}>
            {busy ? 'Iniciando…' : 'Iniciar chequeo'}
          </button>
        </div>
      </section>

      <h2 className="section-title">Mis chequeos recientes</h2>
      {historial.length === 0 ? (
        <div className="estado-vacio">Sin chequeos todavía. Cuando inicies uno, aparecerá aquí.</div>
      ) : (
        <ul className="lista">
          {historial.map((i) => (
            <li key={i.id} className="card">
              <div>
                <strong>{i.lista}</strong> · {i.sede}
              </div>
              <div className="muted">
                {i.fecha} · {i.responsable}
              </div>
              <div className="acciones">
                <span className={`badge ${i.estado === 'finalizada' ? 'ok' : i.estado === 'anulada' ? 'nc' : 'info'}`}>
                  {etiquetaEstado(i.estado)}
                </span>
                {i.cumplimiento_pct != null && <span className="badge info">{i.cumplimiento_pct} %</span>}
                <Link className="btn outline sm" to={`/inspecciones/${i.id}/detalle`}>
                  Ver detalle
                </Link>
                {i.estado === 'borrador' && (
                  <Link className="btn sm" to={`/inspecciones/${i.id}`}>
                    Continuar
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function etiquetaEstado(e: string) {
  return e === 'finalizada' ? 'Finalizada' : e === 'anulada' ? 'Anulada' : 'Borrador';
}
