import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Empty, Select } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { ApiError, get } from '../api';
import { PageHeader } from '../components/PageHeader';
import type { NCResumen, ResumenNC, Sede } from '../types';

type Quick = 'todas' | 'abiertas' | 'en_ejecucion' | 'vencidas' | 'cerradas';

const quickFiltros: { value: Quick; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'abiertas', label: 'Abiertas' },
  { value: 'en_ejecucion', label: 'En ejecución' },
  { value: 'vencidas', label: 'Vencidas' },
  { value: 'cerradas', label: 'Cerradas' },
];

function estadoInfo(estado: string) {
  if (estado === 'cerrada') return { clase: 'ok', label: 'Cerrada' };
  if (estado === 'en_ejecucion') return { clase: 'info', label: 'En ejecución' };
  return { clase: 'warn', label: 'Abierta' };
}

export function NoConformidades() {
  const [ncs, setNcs] = useState<NCResumen[]>([]);
  const [resumen, setResumen] = useState<ResumenNC | null>(null);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [quick, setQuick] = useState<Quick>('todas');
  const [f, setF] = useState({ sede_id: '', critica: '' });
  const [page, setPage] = useState(1);
  const [hayMas, setHayMas] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    const params = new URLSearchParams({ limit: '20', page: String(page) });
    if (quick === 'abiertas') params.set('estado', 'abierta');
    if (quick === 'en_ejecucion') params.set('estado', 'en_ejecucion');
    if (quick === 'cerradas') params.set('estado', 'cerrada');
    if (quick === 'vencidas') params.set('vencidas', '1');
    if (f.sede_id) params.set('sede_id', f.sede_id);
    if (f.critica) params.set('critica', f.critica);
    try {
      const rows = await get<NCResumen[]>(`/no-conformidades?${params.toString()}`);
      setNcs(rows);
      setHayMas(rows.length === 20);
      setError('');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las no conformidades');
    }
  }, [quick, f, page]);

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

  function cambiarQuick(v: Quick) {
    setQuick(v);
    setPage(1);
  }

  function cambiarFiltro(campo: 'sede_id' | 'critica', valor: string) {
    setF((prev) => ({ ...prev, [campo]: valor }));
    setPage(1);
  }

  function limpiar() {
    setQuick('todas');
    setF({ sede_id: '', critica: '' });
    setPage(1);
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Supervisión"
        title="No conformidades"
        subtitle="Seguimiento de hallazgos y acciones correctivas o preventivas."
      />

      {error && <Alert type="error" showIcon title={error} />}

      <div className="filter-bar" role="group" aria-label="Filtro rápido por estado">
        {quickFiltros.map((q) => (
          <button
            key={q.value}
            type="button"
            aria-pressed={quick === q.value}
            className={quick === q.value ? 'filter-pill activo' : 'filter-pill'}
            onClick={() => cambiarQuick(q.value)}
          >
            {q.label}
          </button>
        ))}
      </div>

      {resumen && (
        <div className="stat-grid">
          <div className="stat warn">
            <div className="stat-value">{resumen.abiertas}</div>
            <div className="stat-label">Abiertas</div>
          </div>
          <div className="stat info">
            <div className="stat-value">{resumen.en_ejecucion}</div>
            <div className="stat-label">En ejecución</div>
          </div>
          <div className="stat nc">
            <div className="stat-value">{resumen.vencidas}</div>
            <div className="stat-label">Vencidas</div>
          </div>
          <div className="stat ok">
            <div className="stat-value">{resumen.cerradas}</div>
            <div className="stat-label">Cerradas</div>
          </div>
        </div>
      )}

      <section className="surface">
        <div className="form-grid cols-2">
          <div>
            <label className="field-label" htmlFor="filtro-sede">
              Sede
            </label>
            <Select
              id="filtro-sede"
              value={f.sede_id || undefined}
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="Todas"
              onChange={(v) => cambiarFiltro('sede_id', v ?? '')}
              style={{ width: '100%' }}
              options={sedes.map((s) => ({ value: String(s.id), label: s.nombre }))}
            />
          </div>
          <div>
            <label className="field-label" htmlFor="filtro-critica">
              Criticidad
            </label>
            <Select
              id="filtro-critica"
              value={f.critica || undefined}
              allowClear
              placeholder="Todas"
              onChange={(v) => cambiarFiltro('critica', v ?? '')}
              style={{ width: '100%' }}
              options={[
                { value: '1', label: 'Crítica' },
                { value: '0', label: 'No crítica' },
              ]}
            />
          </div>
        </div>
        {(f.sede_id || f.critica || quick !== 'todas') && (
          <Button type="link" style={{ paddingLeft: 0, marginTop: 8 }} onClick={limpiar}>
            Limpiar filtros
          </Button>
        )}
      </section>

      {ncs.length === 0 ? (
        <section className="panel">
          <div className="empty-panel">
            <Empty description="Sin no conformidades para los filtros seleccionados." image={Empty.PRESENTED_IMAGE_SIMPLE} />
          </div>
        </section>
      ) : (
        <div className="nc-list">
          {ncs.map((n) => {
            const est = estadoInfo(n.estado);
            return (
              <article className="nc-card" key={n.id}>
                <div className="nc-head">
                  <h3 className="nc-title">
                    NC-{n.id} · {n.texto}
                  </h3>
                  <span className={`pill ${est.clase}`}>{est.label}</span>
                </div>
                <p className="nc-meta">
                  {n.area} · {n.sede}
                </p>
                <p className="nc-meta">
                  {n.responsable ? `Responsable ${n.responsable}` : 'Sin acción asignada'}
                  {n.fecha_limite ? ` · límite ${n.fecha_limite}` : ''}
                </p>
                <div className="nc-foot">
                  {n.critica ? <span className="pill nc">Crítica</span> : <span className="pill neutral">No crítica</span>}
                  {n.vencida ? <span className="pill nc">Vencida</span> : null}
                  <Link to={`/no-conformidades/${n.id}`}>
                    <Button size="small">Ver / acciones</Button>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {(page > 1 || hayMas) && (
        <div className="form-actions">
          <Button icon={<LeftOutlined />} disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Anterior
          </Button>
          <span className="muted" style={{ alignSelf: 'center' }}>
            Página {page}
          </span>
          <Button icon={<RightOutlined />} disabled={!hayMas} onClick={() => setPage((p) => p + 1)}>
            Siguiente
          </Button>
        </div>
      )}
    </div>
  );
}
