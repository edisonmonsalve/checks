import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Checkbox, Input, Modal, Spin } from 'antd';
import { CheckCircleFilled, CloseCircleFilled, MinusCircleFilled } from '@ant-design/icons';
import { get, put, post, ApiError } from '../api';
import { PageHeader } from '../components/PageHeader';
import type { Inspeccion, ItemInspeccion, Resultado } from '../types';

function estadoInfo(estado: string) {
  if (estado === 'finalizada') return { clase: 'ok', label: 'Finalizada' };
  if (estado === 'anulada') return { clase: 'nc', label: 'Anulada' };
  return { clase: 'info', label: 'Borrador' };
}

function resultadoInfo(r: Resultado) {
  if (r === 'C') return { clase: 'ok', label: 'Cumple' };
  if (r === 'NC') return { clase: 'nc', label: 'No cumple' };
  return { clase: 'neutral', label: 'N/A' };
}

export function Chequeo() {
  const { id } = useParams();
  const nav = useNavigate();
  const [insp, setInsp] = useState<Inspeccion | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [pisoActivo, setPisoActivo] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [modalFin, setModalFin] = useState(false);
  const [confirmacion, setConfirmacion] = useState(false);
  const [firmaNombre, setFirmaNombre] = useState('');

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
  const pct = total ? Math.round((respondidos / total) * 100) : 0;

  async function responder(it: ItemInspeccion, resultado: Resultado) {
    if (!editable) return;
    setMsg('');
    setError('');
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
      const r = await post<{ cumplimiento_pct: number; no_conformidades: number }>(`/inspecciones/${id}/finalizar`, {
        confirmacion,
        firma_nombre: firmaNombre,
      });
      setMsg(`Finalizado. Cumplimiento ${r.cumplimiento_pct} % · ${r.no_conformidades} no conformidad(es).`);
      setModalFin(false);
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo finalizar');
    } finally {
      setBusy(false);
    }
  }

  if (!insp) {
    return (
      <div className="page">
        <div className="empty-panel">
          <Spin size="large" />
        </div>
      </div>
    );
  }

  const est = estadoInfo(insp.estado);

  return (
    <div className="page">
      <PageHeader
        eyebrow={`${insp.lista ?? 'Lista'} · ${insp.sede ?? `Sede ${insp.sede_id}`}`}
        title={pisoActivo || 'Chequeo por piso'}
        subtitle={`Chequeo N.º ${insp.id}`}
        actions={
          <>
            <span className={`pill ${est.clase}`}>{est.label}</span>
            {!editable && (
              <Link to={`/inspecciones/${id}/detalle`}>
                <Button size="small">Ver detalle</Button>
              </Link>
            )}
          </>
        }
      >
        <div
          className="hero-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={respondidos}
          aria-label={`Avance: ${respondidos} de ${total} ítems respondidos`}
        >
          <div className="progress-track">
            <span style={{ width: `${pct}%` }} />
          </div>
          <div className="progress-meta">
            {respondidos} de {total} ítems respondidos · {pendientes} pendiente(s)
          </div>
        </div>
      </PageHeader>

      {error && <Alert type="error" showIcon title={error} closable onClose={() => setError('')} />}
      {msg && <Alert type="success" showIcon title={msg} />}

      {!editable && (
        <Alert
          type={insp.estado === 'finalizada' ? 'success' : 'warning'}
          showIcon
          title={insp.estado === 'finalizada' ? `Chequeo finalizado · ${insp.cumplimiento_pct ?? ''} %` : 'Chequeo anulado'}
          description={insp.anulada_motivo ? `Motivo: ${insp.anulada_motivo}` : undefined}
        />
      )}

      <div className="pisos" role="group" aria-label="Pisos y áreas">
        {pisos.map((p) => {
          const hechos = items.filter((i) => i.area === p && i.resultado).length;
          const tot = items.filter((i) => i.area === p).length;
          return (
            <button
              key={p}
              type="button"
              aria-pressed={p === pisoActivo}
              className={p === pisoActivo ? 'piso-btn activo' : 'piso-btn'}
              onClick={() => setPisoActivo(p)}
            >
              {p} ({hechos}/{tot})
            </button>
          );
        })}
      </div>

      <div className="stack">
        {itemsPiso.map((it) => {
          const res = it.resultado ? resultadoInfo(it.resultado) : null;
          return (
            <article key={it.item_id} className={`item ${it.resultado ?? ''}`}>
              {it.critico || it.foto_requerida || res ? (
                <div className="item-tags">
                  {it.critico ? <span className="pill nc">Crítico</span> : null}
                  {it.foto_requerida ? <span className="pill info">Foto requerida</span> : null}
                  {res ? <span className={`pill ${res.clase}`}>{res.label}</span> : null}
                </div>
              ) : null}

              <h2 className="item-text">{it.texto}</h2>

              {it.horario && (
                <p className="item-meta">
                  <strong>Horario:</strong> {it.horario}
                </p>
              )}
              {it.descripcion && <p className="item-desc">{it.descripcion}</p>}
              {it.observacion && (
                <p className="item-obs">
                  <strong>Obs:</strong> {it.observacion}
                </p>
              )}
              {it.evidencias.length > 0 && (
                <p className="item-evidence">
                  {it.evidencias.length} foto(s) de evidencia
                  {editable && (
                    <>
                      {' · '}
                      <Link to={`/inspecciones/${id}/no-cumple/${it.item_id}`}>Ver y editar</Link>
                    </>
                  )}
                </p>
              )}

              <div className="seg-respuesta" role="group" aria-label={`Resultado para ${it.texto}`}>
                <button
                  type="button"
                  className={it.resultado === 'C' ? 'seg-btn sel-C' : 'seg-btn'}
                  disabled={!editable}
                  onClick={() => responder(it, 'C')}
                >
                  <CheckCircleFilled /> Cumple
                </button>
                <button
                  type="button"
                  className={it.resultado === 'NC' ? 'seg-btn sel-NC' : 'seg-btn'}
                  disabled={!editable}
                  onClick={() => responder(it, 'NC')}
                >
                  <CloseCircleFilled /> No cumple
                </button>
                <button
                  type="button"
                  className={it.resultado === 'NA' ? 'seg-btn sel-NA' : 'seg-btn'}
                  disabled={!editable}
                  onClick={() => responder(it, 'NA')}
                >
                  <MinusCircleFilled /> N/A
                </button>
              </div>

              {it.resultado === 'NC' && editable && (
                <Link className="item-nc-link" to={`/inspecciones/${id}/no-cumple/${it.item_id}`}>
                  Agregar observación y foto →
                </Link>
              )}
            </article>
          );
        })}
      </div>

      {editable && (
        <div className="sticky-cta">
          <Button type="primary" size="large" block disabled={pendientes > 0} onClick={() => setModalFin(true)}>
            {pendientes > 0 ? `Finalizar (faltan ${pendientes})` : 'Finalizar chequeo'}
          </Button>
        </div>
      )}

      <Modal
        title="Finalizar chequeo"
        open={modalFin}
        onCancel={() => setModalFin(false)}
        onOk={finalizar}
        okText="Confirmar y finalizar"
        cancelText="Cancelar"
        confirmLoading={busy}
        okButtonProps={{ disabled: !confirmacion || !firmaNombre.trim() }}
      >
        <div className="stack-14">
          <Alert
            type="info"
            showIcon
            title="Al finalizar se calculará el cumplimiento y se generarán las no conformidades de los ítems marcados como No cumple."
          />
          <Checkbox checked={confirmacion} onChange={(e) => setConfirmacion(e.target.checked)}>
            Confirmo que recorrí todos los pisos/áreas y que la información registrada es verídica.
          </Checkbox>
          <div>
            <label className="field-label" htmlFor="firma">
              Firma (nombre completo del responsable) *
            </label>
            <Input
              id="firma"
              value={firmaNombre}
              onChange={(e) => setFirmaNombre(e.target.value)}
              placeholder="Escribe tu nombre completo"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
