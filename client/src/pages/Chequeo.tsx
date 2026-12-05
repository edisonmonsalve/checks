import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { get, put, post, ApiError } from '../api';
import type { Inspeccion, ItemInspeccion, Resultado } from '../types';

export function Chequeo() {
  const { id } = useParams();
  const nav = useNavigate();
  const [insp, setInsp] = useState<Inspeccion | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [pisoActivo, setPisoActivo] = useState<string>('');
  const [busy, setBusy] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const d = await get<Inspeccion>(`/inspecciones/${id}`);
      setInsp(d);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar');
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const items = useMemo(() => insp?.items ?? [], [insp]);
  const pisos = useMemo(() => [...new Set(items.map((i) => i.area))], [items]);
  useEffect(() => {
    if (!pisoActivo && pisos.length) setPisoActivo(pisos[0]);
  }, [pisos, pisoActivo]);

  const editable = insp?.estado === 'borrador';
  const respondidos = items.filter((i) => i.resultado).length;
  const total = items.length;
  const itemsPiso = items.filter((i) => i.area === pisoActivo);
  const pendientes = items.filter((i) => !i.resultado).length;

  async function responder(it: ItemInspeccion, resultado: Resultado) {
    if (!editable) return;
    setMsg('');
    try {
      await put(`/inspecciones/${id}/respuestas/${it.item_id}`, { resultado, observacion: it.observacion ?? undefined });
      await cargar();
      if (resultado === 'NC') nav(`/inspecciones/${id}/no-cumple/${it.item_id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar');
    }
  }

  async function finalizar() {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const r = await post<{ cumplimiento_pct: number; no_conformidades: number }>(`/inspecciones/${id}/finalizar`);
      setMsg(`Finalizado. Cumplimiento ${r.cumplimiento_pct} % · ${r.no_conformidades} no conformidad(es).`);
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo finalizar');
    } finally {
      setBusy(false);
    }
  }

  if (!insp) return <div className="cargando">Cargando…</div>;

  return (
    <div>
      <h1>Chequeo por piso</h1>
      <p className="muted">
        {insp.lista ?? ''} · sede {insp.sede ?? insp.sede_id}
      </p>

      {/* Avance (RF-14) */}
      <div aria-label={`Avance ${respondidos} de ${total}`}>
        {respondidos} de {total} respondidos · {pendientes} pendientes
      </div>
      <div
        className="progreso"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={respondidos}
        aria-label={`Avance: ${respondidos} de ${total}`}
      >
        <span style={{ width: total ? `${(respondidos / total) * 100}%` : '0%' }} />
      </div>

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

      {!editable && (
        <div className="card">
          <strong>{insp.estado === 'finalizada' ? `Chequeo finalizado · ${insp.cumplimiento_pct ?? ''} %` : 'Chequeo anulado'}</strong>
          {insp.anulada_motivo && <div className="muted">Motivo: {insp.anulada_motivo}</div>}
          <div className="acciones">
            <Link className="btn outline" to={`/inspecciones/${id}/detalle`}>
              Ver detalle
            </Link>
          </div>
        </div>
      )}

      {/* Navegación por piso (RF-14) */}
      <div className="pisos" role="group" aria-label="Pisos">
        {pisos.map((p) => {
          const hechos = items.filter((i) => i.area === p && i.resultado).length;
          const tot = items.filter((i) => i.area === p).length;
          return (
            <button
              key={p}
              aria-pressed={p === pisoActivo}
              className={p === pisoActivo ? 'piso-btn activo' : 'piso-btn'}
              onClick={() => setPisoActivo(p)}
            >
              {p} ({hechos}/{tot})
            </button>
          );
        })}
      </div>

      <ul className="lista">
        {itemsPiso.map((it) => (
          <li key={it.item_id} className={`card item ${it.resultado ?? ''}`}>
            <div>
              {it.critico ? <span className="badge nc">Crítico</span> : null}{' '}
              {it.foto_requerida ? <span className="badge info">Foto requerida</span> : null}
            </div>
            <div style={{ margin: '6px 0' }}>{it.texto}</div>
            {it.observacion && <div className="muted">Obs: {it.observacion}</div>}
            {it.evidencias.length > 0 && <div className="muted">{it.evidencias.length} evidencia(s)</div>}
            {/* RNF-05: máximo 2 toques para responder; botones ≥44px; nunca solo color. */}
            <div className="seg" role="group" aria-label="Resultado">
              <button className={it.resultado === 'C' ? 'sel-C' : ''} disabled={!editable} onClick={() => responder(it, 'C')}>
                ✔ Cumple
              </button>
              <button className={it.resultado === 'NC' ? 'sel-NC' : ''} disabled={!editable} onClick={() => responder(it, 'NC')}>
                ✘ No cumple
              </button>
              <button className={it.resultado === 'NA' ? 'sel-NA' : ''} disabled={!editable} onClick={() => responder(it, 'NA')}>
                — N/A
              </button>
            </div>
            {it.resultado === 'NC' && editable && (
              <div className="acciones">
                <Link className="btn outline sm" to={`/inspecciones/${id}/no-cumple/${it.item_id}`}>
                  Observación + foto
                </Link>
              </div>
            )}
          </li>
        ))}
      </ul>

      {editable && (
        <div className="acciones">
          <button
            className="btn btn-block"
            disabled={busy || pendientes > 0}
            onClick={finalizar}
            title={pendientes > 0 ? `Faltan ${pendientes} ítems` : ''}
          >
            {busy ? 'Finalizando…' : pendientes > 0 ? `Finalizar (faltan ${pendientes})` : 'Finalizar chequeo'}
          </button>
        </div>
      )}
    </div>
  );
}
