import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { get, post, patch, subirArchivo, ApiError } from '../api';
import { useAuth } from '../auth';
import { EvidenciaImg } from '../components/EvidenciaImg';
import type { NCDetalle, UsuarioAdmin } from '../types';

const hoy = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export function DetalleNC() {
  const { id } = useParams();
  const { usuario, esSupervisor } = useAuth();
  const [nc, setNC] = useState<NCDetalle | null>(null);
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // form acción
  const [tipo, setTipo] = useState<'correctiva' | 'preventiva'>('correctiva');
  const [causa, setCausa] = useState('');
  const [accion, setAccion] = useState('');
  const [responsable, setResponsable] = useState<number | ''>('');
  const [limite, setLimite] = useState(hoy());
  const [verif, setVerif] = useState<Record<number, string>>({});

  const cargar = useCallback(async () => {
    try {
      setNC(await get<NCDetalle>(`/no-conformidades/${id}`));
    } catch (e) {
      // RF-30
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
    if (responsable === '') return;
    setBusy(true);
    setError('');
    try {
      await post(`/no-conformidades/${id}/acpm`, { tipo, causa_raiz: causa, accion, responsable_id: responsable, fecha_limite: limite }); // RF-32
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
      // RF-34 solo responsable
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
      // RF-35
      setError(e instanceof ApiError ? e.message : 'No se pudo verificar');
    }
  }

  if (!nc) return <div className="cargando">Cargando…</div>;

  return (
    <div>
      <h1>No conformidad · Plan de acción</h1>
      <div className="card">
        <div className="acciones">
          {nc.critica ? <span className="badge nc">Crítica</span> : null}
          <span className={`badge ${nc.estado === 'cerrada' ? 'ok' : 'info'}`}>{nc.estado}</span>
        </div>
        <div style={{ margin: '6px 0' }}>{nc.texto}</div>
        <div className="muted">
          {nc.area} · {nc.sede}
        </div>
        {nc.observacion && <div className="muted">Obs: {nc.observacion}</div>}
        <div className="muted">{nc.evidencias_origen.length} foto(s) de origen</div>
        {nc.evidencias_origen.length > 0 && (
          <div className="galeria-evidencias">
            {nc.evidencias_origen.map((e) => (
              <EvidenciaImg key={e} id={e} />
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      <h2>Acciones (ACPM)</h2>
      {nc.acciones.length === 0 ? (
        <p className="muted">Sin acciones.</p>
      ) : (
        <ul className="lista">
          {nc.acciones.map((a) => {
            const esResponsable = a.responsable_id === usuario?.id;
            return (
              <li key={a.id} className="card">
                <div className="acciones">
                  <span className="badge info">{a.tipo}</span>
                  <span className={`badge ${a.estado === 'verificada' ? 'ok' : 'info'}`}>{a.estado}</span>
                  {a.vencida ? <span className="badge nc">Vencida</span> : null}
                </div>
                <div style={{ margin: '6px 0' }}>
                  <strong>{a.accion}</strong>
                </div>
                <div className="muted">Causa raíz: {a.causa_raiz}</div>
                <div className="muted">
                  Responsable: {a.responsable} · Límite: {a.fecha_limite}
                </div>
                <div className="muted">{a.evidencias.length} evidencia(s) de cierre</div>
                {a.evidencias.length > 0 && (
                  <div className="galeria-evidencias">
                    {a.evidencias.map((e) => (
                      <EvidenciaImg key={e} id={e} />
                    ))}
                  </div>
                )}
                {a.verificacion_eficacia && <div className="muted">Verificación: {a.verificacion_eficacia}</div>}

                {esResponsable && a.estado !== 'verificada' && nc.estado !== 'cerrada' && (
                  <div className="acciones">
                    {a.estado === 'abierta' && (
                      <button className="btn outline sm" onClick={() => cambiarEstado(a.id, 'en_ejecucion')}>
                        En ejecución
                      </button>
                    )}
                    {(a.estado === 'abierta' || a.estado === 'en_ejecucion') && (
                      <label className="btn outline sm" style={{ cursor: 'pointer' }}>
                        Subir evidencia
                        <input
                          type="file"
                          accept="image/jpeg,image/png"
                          hidden
                          onChange={(e) => subirEvidencia(a.id, e.target.files?.[0])}
                        />
                      </label>
                    )}
                    {(a.estado === 'en_ejecucion' || a.estado === 'abierta') && a.evidencias.length > 0 && (
                      <button className="btn sm" onClick={() => cambiarEstado(a.id, 'ejecutada')}>
                        Marcar ejecutada
                      </button>
                    )}
                  </div>
                )}

                {esSupervisor && a.estado === 'ejecutada' && nc.estado !== 'cerrada' && a.responsable_id !== usuario?.id && (
                  <div style={{ marginTop: 8 }}>
                    <label htmlFor={`v${a.id}`}>Nota de eficacia (obligatoria)</label>
                    <input
                      id={`v${a.id}`}
                      value={verif[a.id] ?? ''}
                      onChange={(e) => setVerif({ ...verif, [a.id]: e.target.value })}
                      minLength={5}
                    />
                    <div className="acciones">
                      <button className="btn sm" disabled={(verif[a.id] ?? '').trim().length < 5} onClick={() => verificar(a.id)}>
                        Verificar
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {esSupervisor && nc.estado !== 'cerrada' && (
        <section className="card">
          <h3>Nueva acción</h3>
          <label>Tipo</label>
          <select value={tipo} onChange={(e) => setTipo(e.target.value as 'correctiva' | 'preventiva')}>
            <option value="correctiva">Correctiva</option>
            <option value="preventiva">Preventiva</option>
          </select>
          <label htmlFor="causa">Causa raíz</label>
          <textarea id="causa" value={causa} onChange={(e) => setCausa(e.target.value)} minLength={3} />
          <label htmlFor="accion">Acción</label>
          <textarea id="accion" value={accion} onChange={(e) => setAccion(e.target.value)} minLength={3} />
          <label>Responsable</label>
          <select value={responsable} onChange={(e) => setResponsable(Number(e.target.value))}>
            <option value="">—</option>
            {usuarios
              .filter((u) => u.activo)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
          </select>
          <label htmlFor="limite">Fecha límite</label>
          <input id="limite" type="date" value={limite} onChange={(e) => setLimite(e.target.value)} />
          <div className="acciones">
            <button
              className="btn"
              disabled={busy || causa.trim().length < 3 || accion.trim().length < 3 || responsable === ''}
              onClick={crearAccion}
            >
              Crear acción
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
