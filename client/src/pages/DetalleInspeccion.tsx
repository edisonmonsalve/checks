import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { get, post, ApiError } from '../api';
import { useAuth } from '../auth';
import { EvidenciaImg } from '../components/EvidenciaImg';
import type { Inspeccion } from '../types';

export function DetalleInspeccion() {
  const { id } = useParams();
  const nav = useNavigate();
  const { esSupervisor } = useAuth();
  const [insp, setInsp] = useState<Inspeccion | null>(null);
  const [error, setError] = useState('');
  const [motivo, setMotivo] = useState('');

  useEffect(() => {
    get<Inspeccion>(`/inspecciones/${id}`)
      .then(setInsp)
      .catch((e) => setError(e instanceof ApiError ? e.message : 'No se pudo cargar'));
  }, [id]);

  async function anular() {
    if (motivo.trim().length < 5) {
      setError('El motivo es obligatorio (mín. 5 caracteres)');
      return;
    }
    try {
      await post(`/inspecciones/${id}/anular`, { motivo });
      nav('/');
    } catch (e) {
      // RF-18
      setError(e instanceof ApiError ? e.message : 'No se pudo anular');
    }
  }

  if (!insp) return <div className="cargando">Cargando…</div>;
  const items = insp.items ?? [];

  return (
    <div>
      <h1>Detalle de inspección</h1>
      <div className="card">
        <div>
          <strong>{insp.lista ?? ''}</strong> · sede {insp.sede ?? insp.sede_id}
        </div>
        <div className="muted">
          {insp.fecha} · {insp.responsable ?? ''}
        </div>
        <div className="muted">
          Inicio {insp.inicio_at} · Fin {insp.fin_at ?? '—'}
        </div>{' '}
        {/* RF-20 */}
        <div className="acciones">
          <span className={`badge ${insp.estado === 'finalizada' ? 'ok' : insp.estado === 'anulada' ? 'nc' : 'info'}`}>{insp.estado}</span>
          {insp.cumplimiento_pct != null && <span className="badge info">{insp.cumplimiento_pct} %</span>}
        </div>
        {insp.anulada_motivo && <div className="muted">Anulada: {insp.anulada_motivo}</div>}
      </div>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      <ul className="lista">
        {items.map((it) => (
          <li key={it.item_id} className={`card item ${it.resultado ?? ''}`}>
            <div className="muted">
              {it.area}
              {it.critico ? ' · Crítico' : ''}
            </div>
            <div>{it.texto}</div>
            <div className="acciones">
              <span className={`badge ${it.resultado === 'C' ? 'ok' : it.resultado === 'NC' ? 'nc' : 'na'}`}>
                {it.resultado === 'C' ? '✔ Cumple' : it.resultado === 'NC' ? '✘ No cumple' : '— N/A'}
              </span>
              {it.evidencias.length > 0 && <span className="badge info">{it.evidencias.length} evidencia(s)</span>}
            </div>
            {it.observacion && <div className="muted">Obs: {it.observacion}</div>}
            {it.evidencias.length > 0 && (
              <div className="galeria-evidencias">
                {it.evidencias.map((e) => (
                  <EvidenciaImg key={e} id={e} />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      {esSupervisor && insp.estado === 'finalizada' && (
        <section className="card">
          <h3>Anular chequeo</h3>
          <label htmlFor="motivo">Motivo (obligatorio)</label>
          <textarea id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={255} />
          <div className="acciones">
            <button className="btn danger" onClick={anular}>
              Anular
            </button>
          </div>
        </section>
      )}

      <div className="acciones">
        <Link className="btn outline" to="/">
          Volver
        </Link>
      </div>
    </div>
  );
}
