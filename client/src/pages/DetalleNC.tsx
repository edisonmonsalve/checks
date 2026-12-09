import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Alert, Button, Input, Select, Spin } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { get, post, patch, subirArchivo, ApiError } from '../api';
import { useAuth } from '../auth';
import { EvidenciaImg } from '../components/EvidenciaImg';
import { PageHeader } from '../components/PageHeader';
import type { NCDetalle, UsuarioAdmin } from '../types';

type NCDetalleExt = NCDetalle & {
  accion_tomada?: string | null;
  area_oficina?: string | null;
  responsable_area?: string | null;
};

const hoy = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function estadoNC(estado: string) {
  if (estado === 'cerrada') return { clase: 'ok', label: 'Cerrada' };
  if (estado === 'en_ejecucion') return { clase: 'info', label: 'En ejecución' };
  return { clase: 'warn', label: 'Abierta' };
}

function estadoAccion(estado: string) {
  if (estado === 'verificada') return { clase: 'ok', label: 'Verificada' };
  if (estado === 'ejecutada') return { clase: 'info', label: 'Ejecutada' };
  if (estado === 'en_ejecucion') return { clase: 'warn', label: 'En ejecución' };
  return { clase: 'neutral', label: 'Abierta' };
}

function etiquetaAccionTomada(a: string) {
  return (
    ({ apague: 'Apagué', desconecte: 'Desconecté', cerre: 'Cerré', reporte: 'Reporté', no_aplica: 'No aplica' } as Record<string, string>)[
      a
    ] ?? a
  );
}

export function DetalleNC() {
  const { id } = useParams();
  const { usuario, esSupervisor } = useAuth();
  const [nc, setNC] = useState<NCDetalleExt | null>(null);
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tipo, setTipo] = useState<'correctiva' | 'preventiva'>('correctiva');
  const [causa, setCausa] = useState('');
  const [accion, setAccion] = useState('');
  const [responsable, setResponsable] = useState<number | undefined>();
  const [limite, setLimite] = useState(hoy());
  const [verif, setVerif] = useState<Record<number, string>>({});

  const cargar = useCallback(async () => {
    try {
      setNC(await get<NCDetalleExt>(`/no-conformidades/${id}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar');
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    get<UsuarioAdmin[]>('/usuarios')
      .then(setUsuarios)
      .catch(() => {});
  }, []);

  async function crearAccion() {
    if (!responsable) return;
    setBusy(true);
    setError('');
    try {
      await post(`/no-conformidades/${id}/acpm`, { tipo, causa_raiz: causa, accion, responsable_id: responsable, fecha_limite: limite });
      setCausa('');
      setAccion('');
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo crear la acción');
    } finally {
      setBusy(false);
    }
  }

  async function cambiarEstado(aid: number, estado: 'en_ejecucion' | 'ejecutada') {
    setError('');
    try {
      await patch(`/acpm/${aid}`, { estado });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cambiar el estado');
    }
  }

  async function subirEvidencia(aid: number, file: File | undefined) {
    if (!file) return;
    setError('');
    try {
      await subirArchivo(`/acpm/${aid}/evidencias`, file, file.name || 'foto.png');
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo subir');
    }
  }

  async function verificar(aid: number) {
    setError('');
    try {
      await post(`/acpm/${aid}/verificar`, { verificacion_eficacia: verif[aid] ?? '' });
      setVerif({ ...verif, [aid]: '' });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo verificar');
    }
  }

  if (!nc && !error) {
    return (
      <div className="page">
        <div className="empty-panel">
          <Spin size="large" />
        </div>
      </div>
    );
  }
  if (!nc) {
    return (
      <div className="page">
        <Alert type="error" showIcon title={error || 'No se pudo cargar'} />
      </div>
    );
  }

  const est = estadoNC(nc.estado);

  return (
    <div className="page">
      <PageHeader
        eyebrow={`NC-${nc.id} · ${nc.sede} · ${nc.area}`}
        title="Plan de acción (ACPM)"
        subtitle="Seguimiento de la no conformidad y verificación de eficacia."
        actions={
          <>
            {nc.critica ? <span className="pill nc">Crítica</span> : <span className="pill neutral">No crítica</span>}
            <span className={`pill ${est.clase}`}>{est.label}</span>
            {nc.vencida ? <span className="pill nc">Vencida</span> : null}
          </>
        }
      />

      {error && <Alert type="error" showIcon title={error} closable onClose={() => setError('')} />}

      <section className="panel">
        <div className="panel-head">
          <span className="panel-title">No conformidad</span>
          <span className="panel-sub">Creada {nc.creada_at}</span>
        </div>
        <div className="panel-body">
          <p className="item-text">{nc.texto}</p>
          {nc.observacion && (
            <p className="item-obs">
              <strong>Observación:</strong> {nc.observacion}
            </p>
          )}
          {(nc.accion_tomada || nc.area_oficina || nc.responsable_area) && (
            <p className="item-meta">
              {nc.accion_tomada && (
                <>
                  <strong>Acción tomada:</strong> {etiquetaAccionTomada(nc.accion_tomada)}
                </>
              )}
              {nc.area_oficina && (
                <>
                  {nc.accion_tomada ? ' · ' : null}
                  <strong>Área/oficina:</strong> {nc.area_oficina}
                </>
              )}
              {nc.responsable_area && (
                <>
                  {nc.accion_tomada || nc.area_oficina ? ' · ' : null}
                  <strong>Responsable área:</strong> {nc.responsable_area}
                </>
              )}
            </p>
          )}
          <p className="item-meta">{nc.evidencias_origen.length} foto(s) de origen</p>
          {nc.evidencias_origen.length > 0 && (
            <div className="galeria-evidencias">
              {nc.evidencias_origen.map((e) => (
                <EvidenciaImg key={e} id={e} />
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="section-title">
        <h2>Acciones (ACPM)</h2>
        <span className="meta">{nc.acciones.length} registradas</span>
      </div>

      {nc.acciones.length === 0 ? (
        <section className="panel">
          <div className="empty-panel">Sin acciones registradas.</div>
        </section>
      ) : (
        <div className="stack">
          {nc.acciones.map((a) => {
            const esResponsable = a.responsable_id === usuario?.id;
            const ea = estadoAccion(a.estado);
            return (
              <article className="acpm-card" key={a.id}>
                <div className="acpm-head">
                  <span className="pill info">{a.tipo === 'correctiva' ? 'Correctiva' : 'Preventiva'}</span>
                  <span className={`pill ${ea.clase}`}>{ea.label}</span>
                  {a.vencida ? <span className="pill nc">Vencida</span> : null}
                  <span className="muted" style={{ marginLeft: 'auto' }}>
                    #{a.id}
                  </span>
                </div>

                <p className="acpm-title">{a.accion}</p>
                <p className="nc-meta">
                  <strong>Causa raíz:</strong> {a.causa_raiz}
                </p>
                <p className="nc-meta">
                  <strong>Responsable:</strong> {a.responsable} · <strong>Límite:</strong> {a.fecha_limite}
                </p>
                <p className="nc-meta">{a.evidencias.length} evidencia(s) de cierre</p>

                {a.evidencias.length > 0 && (
                  <div className="galeria-evidencias">
                    {a.evidencias.map((e) => (
                      <EvidenciaImg key={e} id={e} />
                    ))}
                  </div>
                )}

                {a.verificacion_eficacia && (
                  <p className="item-obs">
                    <strong>Verificación:</strong> {a.verificacion_eficacia}
                  </p>
                )}

                {esResponsable && a.estado !== 'verificada' && nc.estado !== 'cerrada' && (
                  <div className="form-actions">
                    {a.estado === 'abierta' && <Button onClick={() => cambiarEstado(a.id, 'en_ejecucion')}>En ejecución</Button>}
                    {(a.estado === 'abierta' || a.estado === 'en_ejecucion') && (
                      <>
                        <input
                          id={`ev-${a.id}`}
                          type="file"
                          accept="image/jpeg,image/png"
                          hidden
                          onChange={(e) => {
                            void subirEvidencia(a.id, e.target.files?.[0]);
                            e.currentTarget.value = '';
                          }}
                        />
                        <Button icon={<UploadOutlined />} onClick={() => document.getElementById(`ev-${a.id}`)?.click()}>
                          Subir evidencia
                        </Button>
                      </>
                    )}
                    {(a.estado === 'en_ejecucion' || a.estado === 'abierta') && a.evidencias.length > 0 && (
                      <Button type="primary" onClick={() => cambiarEstado(a.id, 'ejecutada')}>
                        Marcar ejecutada
                      </Button>
                    )}
                  </div>
                )}

                {esSupervisor && a.estado === 'ejecutada' && nc.estado !== 'cerrada' && a.responsable_id !== usuario?.id && (
                  <div style={{ marginTop: 12 }}>
                    <label className="field-label" htmlFor={`verif-${a.id}`}>
                      Nota de eficacia (obligatoria)
                    </label>
                    <Input
                      id={`verif-${a.id}`}
                      value={verif[a.id] ?? ''}
                      onChange={(e) => setVerif({ ...verif, [a.id]: e.target.value })}
                      placeholder="Describe la verificación de eficacia"
                    />
                    <Button
                      type="primary"
                      style={{ marginTop: 10 }}
                      disabled={(verif[a.id] ?? '').trim().length < 5}
                      onClick={() => verificar(a.id)}
                    >
                      Verificar
                    </Button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {esSupervisor && nc.estado !== 'cerrada' && (
        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Nueva acción</span>
            <span className="panel-sub">Plan de acción correctivo o preventivo</span>
          </div>
          <div className="panel-body">
            <div>
              <span className="field-label">Tipo de acción</span>
              <div className="seg-2">
                <button
                  type="button"
                  className={tipo === 'correctiva' ? 'piso-btn activo' : 'piso-btn'}
                  onClick={() => setTipo('correctiva')}
                >
                  Correctiva
                </button>
                <button
                  type="button"
                  className={tipo === 'preventiva' ? 'piso-btn activo' : 'piso-btn'}
                  onClick={() => setTipo('preventiva')}
                >
                  Preventiva
                </button>
              </div>
            </div>

            <div className="form-grid cols-2" style={{ marginTop: 14 }}>
              <div>
                <label className="field-label" htmlFor="causa">
                  Causa raíz
                </label>
                <Input.TextArea id="causa" value={causa} onChange={(e) => setCausa(e.target.value)} rows={3} />
              </div>
              <div>
                <label className="field-label" htmlFor="accion-acpm">
                  Acción
                </label>
                <Input.TextArea id="accion-acpm" value={accion} onChange={(e) => setAccion(e.target.value)} rows={3} />
              </div>
              <div>
                <label className="field-label" htmlFor="responsable-acpm">
                  Responsable
                </label>
                <Select
                  id="responsable-acpm"
                  showSearch
                  optionFilterProp="label"
                  value={responsable}
                  onChange={setResponsable}
                  placeholder="Selecciona responsable"
                  style={{ width: '100%' }}
                  options={usuarios.filter((u) => u.activo).map((u) => ({ value: u.id, label: u.nombre }))}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="limite">
                  Fecha límite
                </label>
                <Input id="limite" type="date" value={limite} onChange={(e) => setLimite(e.target.value)} />
              </div>
            </div>

            <div className="form-actions">
              <Button
                type="primary"
                loading={busy}
                disabled={causa.trim().length < 3 || accion.trim().length < 3 || !responsable}
                onClick={crearAccion}
              >
                Crear acción
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
