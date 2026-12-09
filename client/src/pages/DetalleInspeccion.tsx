import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Input, Spin } from 'antd';
import { ArrowLeftOutlined, PrinterOutlined } from '@ant-design/icons';
import { get, post, ApiError } from '../api';
import { useAuth } from '../auth';
import { EvidenciaImg } from '../components/EvidenciaImg';
import { PageHeader } from '../components/PageHeader';
import type { Inspeccion, ItemInspeccion, Resultado } from '../types';

function estadoInfo(estado: string) {
  if (estado === 'finalizada') return { clase: 'ok', label: 'Finalizada' };
  if (estado === 'anulada') return { clase: 'nc', label: 'Anulada' };
  return { clase: 'info', label: 'Borrador' };
}

function resultadoInfo(r: Resultado | null) {
  if (r === 'C') return { clase: 'ok', label: 'Cumple' };
  if (r === 'NC') return { clase: 'nc', label: 'No cumple' };
  if (r === 'NA') return { clase: 'neutral', label: 'N/A' };
  return { clase: 'neutral', label: 'Sin respuesta' };
}

function etiquetaAccion(a: string) {
  return (
    ({ apague: 'Apagué', desconecte: 'Desconecté', cerre: 'Cerré', reporte: 'Reporté', no_aplica: 'No aplica' } as Record<string, string>)[
      a
    ] ?? a
  );
}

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
      setError(e instanceof ApiError ? e.message : 'No se pudo anular');
    }
  }

  if (!insp && !error) {
    return (
      <div className="page">
        <div className="empty-panel">
          <Spin size="large" />
        </div>
      </div>
    );
  }
  if (!insp) {
    return (
      <div className="page">
        <Alert type="error" showIcon title={error || 'No se pudo cargar'} />
      </div>
    );
  }

  const items = insp.items ?? [];
  const cumplen = items.filter((i) => i.resultado === 'C').length;
  const noCumplen = items.filter((i) => i.resultado === 'NC').length;
  const respondidos = items.filter((i) => i.resultado).length;
  const pct = insp.cumplimiento_pct ?? (respondidos ? Math.round((cumplen / respondidos) * 100) : null);
  const est = estadoInfo(insp.estado);

  const grupos: { area: string; items: ItemInspeccion[] }[] = [];
  for (const it of items) {
    let g = grupos.find((x) => x.area === it.area);
    if (!g) {
      g = { area: it.area, items: [] };
      grupos.push(g);
    }
    g.items.push(it);
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow={`${insp.lista ?? ''} · ${insp.sede ?? `Sede ${insp.sede_id}`}`}
        title={`Chequeo N.º ${insp.id}`}
        subtitle={`${insp.fecha} · ${insp.responsable ?? ''} · ${insp.inicio_at}${insp.fin_at ? ` a ${insp.fin_at}` : ''}`}
        actions={
          <>
            <span className={`pill ${est.clase}`}>{est.label}</span>
            {pct != null && <span className="pill info">{pct}% cumplimiento</span>}
            <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
              Imprimir / PDF
            </Button>
          </>
        }
      />

      {error && <Alert type="error" showIcon title={error} closable onClose={() => setError('')} />}
      {insp.anulada_motivo && <Alert type="warning" showIcon title={`Anulada: ${insp.anulada_motivo}`} />}

      <div className="stat-grid">
        <div className="stat info">
          <div className="stat-value">{pct == null ? '—' : `${pct}%`}</div>
          <div className="stat-label">Cumplimiento</div>
        </div>
        <div className="stat ok">
          <div className="stat-value">{cumplen}</div>
          <div className="stat-label">Cumplen</div>
        </div>
        <div className="stat nc">
          <div className="stat-value">{noCumplen}</div>
          <div className="stat-label">No cumplen</div>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <span className="panel-title">Datos del chequeo</span>
          <span className="panel-sub">{items.length} ítems</span>
        </div>
        <div className="panel-body">
          <div className="detail-meta-grid">
            <div>
              <span>Fecha</span>
              <strong>{insp.fecha}</strong>
            </div>
            <div>
              <span>Responsable</span>
              <strong>{insp.responsable ?? '—'}</strong>
            </div>
            <div>
              <span>Inicio</span>
              <strong>{insp.inicio_at}</strong>
            </div>
            <div>
              <span>Fin</span>
              <strong>{insp.fin_at ?? '—'}</strong>
            </div>
            <div>
              <span>Firma / responsable</span>
              <strong>{insp.firma_nombre ?? '—'}</strong>
            </div>
            <div>
              <span>Recorrido confirmado</span>
              <strong>{insp.confirmacion ? 'Sí' : 'No'}</strong>
            </div>
          </div>
        </div>
      </section>

      {grupos.map((g) => (
        <section className="panel" key={g.area}>
          <div className="panel-head">
            <span className="panel-title">{g.area}</span>
            <span className="panel-sub">{g.items.length} ítems</span>
          </div>
          <div className="panel-body">
            <div className="check-rows">
              {g.items.map((it) => {
                const res = resultadoInfo(it.resultado);
                return (
                  <div className="check-row" key={it.item_id}>
                    <div className="check-row-main">
                      <p className="check-row-text">{it.texto}</p>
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
                      {(it.accion_tomada || it.responsable_area || it.area_oficina) && (
                        <p className="item-meta">
                          {it.accion_tomada && (
                            <>
                              <strong>Acción:</strong> {etiquetaAccion(it.accion_tomada)}
                            </>
                          )}
                          {it.area_oficina && (
                            <>
                              {it.accion_tomada ? ' · ' : null}
                              <strong>Área/oficina:</strong> {it.area_oficina}
                            </>
                          )}
                          {it.responsable_area && (
                            <>
                              {it.accion_tomada || it.area_oficina ? ' · ' : null}
                              <strong>Responsable área:</strong> {it.responsable_area}
                            </>
                          )}
                        </p>
                      )}
                      {it.evidencias.length > 0 && (
                        <div className="galeria-evidencias">
                          {it.evidencias.map((e) => (
                            <EvidenciaImg key={e} id={e} />
                          ))}
                        </div>
                      )}
                    </div>
                    <span className={`pill ${res.clase}`}>{res.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ))}

      {esSupervisor && insp.estado === 'finalizada' && (
        <section className="panel no-print">
          <div className="panel-head">
            <span className="panel-title">Anular chequeo</span>
          </div>
          <div className="panel-body">
            <label className="field-label" htmlFor="motivo">
              Motivo (obligatorio)
            </label>
            <Input.TextArea id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={255} rows={3} />
            <Button danger style={{ marginTop: 12 }} onClick={anular}>
              Anular chequeo
            </Button>
          </div>
        </section>
      )}

      <div className="form-actions no-print">
        <Link to="/">
          <Button icon={<ArrowLeftOutlined />}>Volver</Button>
        </Link>
        <Link to={`/inspecciones/${insp.id}`}>
          <Button>Ir al chequeo</Button>
        </Link>
      </div>
    </div>
  );
}
