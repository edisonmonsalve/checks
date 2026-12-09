import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Button, Empty, Select } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { get, post, ApiError } from '../api';
import { PageHeader } from '../components/PageHeader';
import type { Sede, Lista, InspeccionResumen } from '../types';

function estadoInfo(estado: string) {
  if (estado === 'finalizada') return { clase: 'ok', label: 'Completado' };
  if (estado === 'anulada') return { clase: 'nc', label: 'Anulada' };
  return { clase: 'info', label: 'En curso' };
}

function fechaHoy() {
  return new Intl.DateTimeFormat('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
}

export function Inicio() {
  const nav = useNavigate();
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [listas, setListas] = useState<Lista[]>([]);
  const [sedeId, setSedeId] = useState<number | undefined>();
  const [listaId, setListaId] = useState<number | undefined>();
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
    if (!sedeId || !listaId) return;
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

  const sedeActual = sedes.find((s) => s.id === sedeId)?.nombre ?? 'DISCOL';
  const enCurso = historial.filter((i) => i.estado === 'borrador').length;
  const finalizadas = historial.filter((i) => i.estado === 'finalizada').length;
  const ncTotal = historial.reduce((total, i) => total + (i.no_conformidades ?? 0), 0);
  const pct = historial.map((i) => i.cumplimiento_pct).filter((v): v is number => v != null);
  const promedio = pct.length ? Math.round(pct.reduce((a, b) => a + b, 0) / pct.length) : null;

  return (
    <div className="page">
      <PageHeader
        eyebrow={`${sedeActual} · ${fechaHoy()}`}
        title="Chequeos de hoy"
        subtitle="Registra el cierre de sede o continúa un chequeo en curso."
      />

      {error && <Alert type="error" showIcon title={error} closable onClose={() => setError('')} />}

      <div className="stat-grid">
        <div className="stat info">
          <div className="stat-value">{enCurso}</div>
          <div className="stat-label">En curso</div>
        </div>
        <div className="stat ok">
          <div className="stat-value">{finalizadas}</div>
          <div className="stat-label">Completados</div>
        </div>
        <div className="stat">
          <div className="stat-value">{promedio == null ? '—' : `${promedio}%`}</div>
          <div className="stat-label">Cumplimiento prom.</div>
        </div>
        <div className="stat nc">
          <div className="stat-value">{ncTotal}</div>
          <div className="stat-label">NC generadas</div>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <span className="panel-title">Nuevo chequeo</span>
          <span className="panel-sub">Elige la sede y la lista</span>
        </div>
        <div className="panel-body">
          <div className="form-grid cols-2">
            <div>
              <label className="field-label" htmlFor="sede-chequeo">
                Sede
              </label>
              <Select
                id="sede-chequeo"
                value={sedeId}
                onChange={setSedeId}
                placeholder="Selecciona una sede"
                showSearch
                optionFilterProp="label"
                options={sedes.map((s) => ({ value: s.id, label: s.nombre }))}
                style={{ width: '100%' }}
                aria-label="Sede del chequeo"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="lista-chequeo">
                Lista de chequeo
              </label>
              <Select
                id="lista-chequeo"
                value={listaId}
                onChange={setListaId}
                placeholder="Selecciona una lista"
                showSearch
                optionFilterProp="label"
                options={listas.map((l) => ({ value: l.id, label: l.nombre }))}
                style={{ width: '100%' }}
                aria-label="Lista de chequeo"
              />
            </div>
          </div>
          <div className="cta-row">
            <Button type="primary" size="large" icon={<PlusOutlined />} onClick={iniciar} loading={busy} disabled={!sedeId || !listaId}>
              Iniciar chequeo
            </Button>
          </div>
        </div>
      </section>

      <div className="section-title">
        <h2>Chequeos recientes</h2>
        <span className="meta">{historial.length ? `${historial.length} registros` : 'Sin registros'}</span>
      </div>

      {historial.length === 0 ? (
        <section className="panel">
          <div className="empty-panel">
            <Empty description="Sin chequeos todavía. Cuando inicies uno, aparecerá aquí." image={Empty.PRESENTED_IMAGE_SIMPLE} />
          </div>
        </section>
      ) : (
        <div className="check-list">
          {historial.map((i) => {
            const est = estadoInfo(i.estado);
            return (
              <article className="check-card" key={i.id}>
                <div className="check-card-top">
                  <div>
                    <h3 className="check-title">{i.lista}</h3>
                    <p className="check-meta">
                      {i.sede} · {i.fecha} · {i.responsable}
                    </p>
                  </div>
                  <span className={`pill ${est.clase}`}>{est.label}</span>
                </div>
                <div className="check-card-bottom">
                  <div className="check-metrics">
                    {i.cumplimiento_pct != null && (
                      <span className="check-pct">
                        {i.cumplimiento_pct}% <small>cumplimiento</small>
                      </span>
                    )}
                    {i.no_conformidades > 0 && <span className="pill nc">{i.no_conformidades} NC</span>}
                  </div>
                  <div className="check-actions">
                    <Link to={`/inspecciones/${i.id}/detalle`}>
                      <Button size="small">Ver detalle</Button>
                    </Link>
                    {i.estado === 'borrador' && (
                      <Link to={`/inspecciones/${i.id}`}>
                        <Button type="primary" size="small">
                          Continuar
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
