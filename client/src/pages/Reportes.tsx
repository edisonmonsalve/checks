import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Dropdown, Empty, Input, Select } from 'antd';
import type { MenuProps } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { get, descargarBlob, ApiError } from '../api';
import { PageHeader } from '../components/PageHeader';

interface Grupo {
  grupo: string;
  cumplen: number;
  no_cumplen: number;
  pct: number | null;
}
interface Cumplimiento {
  promedio_pct: number;
  grupos: Grupo[];
}
interface RepNC {
  total: number;
  abiertas: number;
  vencidas: number;
  dias_promedio_cierre: number | null;
}
interface Reincidencia {
  area: string;
  texto: string;
  nc_total: number;
}

async function descargar(path: string, nombre: string, setError: (m: string) => void) {
  try {
    const blob = await descargarBlob(path);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (e) {
    setError(e instanceof ApiError ? e.message : 'No se pudo exportar');
  }
}

export function Reportes() {
  const [agrupar, setAgrupar] = useState('sede');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [cumpl, setCumpl] = useState<Cumplimiento | null>(null);
  const [nc, setNC] = useState<RepNC | null>(null);
  const [reinc, setReinc] = useState<Reincidencia[]>([]);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    setError('');
    try {
      const p = new URLSearchParams();
      if (desde) p.set('desde', desde);
      if (hasta) p.set('hasta', hasta);
      const qs = p.toString();
      setCumpl(await get<Cumplimiento>(`/reportes/cumplimiento?agrupar=${agrupar}${qs ? '&' + qs : ''}`));
      setNC(await get<RepNC>(`/reportes/no-conformidades${qs ? '?' + qs : ''}`));
      setReinc(await get<Reincidencia[]>(`/reportes/reincidencias${qs ? '?' + qs : ''}`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los reportes');
    }
  }, [agrupar, desde, hasta]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const filtros = () => {
    const p = new URLSearchParams();
    if (desde) p.set('desde', desde);
    if (hasta) p.set('hasta', hasta);
    return p.toString();
  };

  function exportar(tipo: string) {
    const qs = filtros();
    if (tipo === 'cumplimiento') {
      void descargar(`/reportes/export/cumplimiento.csv?agrupar=${agrupar}${qs ? '&' + qs : ''}`, 'cumplimiento.csv', setError);
      return;
    }
    if (tipo === 'inspecciones') {
      void descargar(`/reportes/export/inspecciones.csv${qs ? '?' + qs : ''}`, 'inspecciones.csv', setError);
      return;
    }
    void descargar(`/reportes/export/no-conformidades.csv${qs ? '?' + qs : ''}`, 'no-conformidades.csv', setError);
  }

  const exportItems: MenuProps['items'] = [
    { key: 'cumplimiento', label: 'Cumplimiento (CSV)' },
    { key: 'inspecciones', label: 'Inspecciones (CSV)' },
    { key: 'no-conformidades', label: 'No conformidades (CSV)' },
  ];

  return (
    <div className="page">
      <PageHeader
        eyebrow="Supervisión"
        title="Reportes"
        subtitle="Cumplimiento, no conformidades y reincidencias por periodo."
        actions={
          <Dropdown menu={{ items: exportItems, onClick: ({ key }) => exportar(key) }} trigger={['click']}>
            <Button icon={<DownloadOutlined />}>Exportar reporte</Button>
          </Dropdown>
        }
      />

      {error && <Alert type="error" showIcon title={error} closable onClose={() => setError('')} />}

      <section className="panel">
        <div className="panel-head">
          <span className="panel-title">Periodo</span>
          <span className="panel-sub">Por defecto: últimos 30 días</span>
        </div>
        <div className="panel-body">
          <div className="form-grid cols-2">
            <div>
              <label className="field-label" htmlFor="agrupar">
                Agrupar por
              </label>
              <Select
                id="agrupar"
                showSearch
                optionFilterProp="label"
                value={agrupar}
                onChange={setAgrupar}
                style={{ width: '100%' }}
                options={[
                  { value: 'sede', label: 'Sede' },
                  { value: 'piso', label: 'Piso' },
                  { value: 'responsable', label: 'Responsable' },
                  { value: 'lista', label: 'Lista' },
                ]}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="desde">
                Desde
              </label>
              <Input id="desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} />
            </div>
            <div>
              <label className="field-label" htmlFor="hasta">
                Hasta
              </label>
              <Input id="hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} />
            </div>
          </div>
          <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>
            Umbral de cumplimiento aceptable: 90 %. Los CSV se abren directamente en Excel.
          </p>
        </div>
      </section>

      {nc && (
        <div className="stat-grid">
          <div className="stat warn">
            <div className="stat-value">{nc.abiertas}</div>
            <div className="stat-label">NC abiertas</div>
          </div>
          <div className="stat nc">
            <div className="stat-value">{nc.vencidas}</div>
            <div className="stat-label">NC vencidas</div>
          </div>
          <div className="stat">
            <div className="stat-value">{nc.total}</div>
            <div className="stat-label">NC total</div>
          </div>
          <div className="stat info">
            <div className="stat-value">{nc.dias_promedio_cierre ?? '—'}</div>
            <div className="stat-label">Días prom. cierre</div>
          </div>
        </div>
      )}

      {cumpl && (
        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Cumplimiento</span>
            <span className={`pill ${cumpl.promedio_pct >= 90 ? 'ok' : 'nc'}`}>
              {cumpl.promedio_pct >= 90 ? 'Aceptable' : 'Bajo umbral'}
            </span>
          </div>
          <div className="panel-body compliance-body">
            <div className="compliance-big">
              <span className="compliance-value">{cumpl.promedio_pct}%</span>
              <span className="muted">Cumplimiento promedio</span>
            </div>
            {cumpl.grupos.length === 0 ? (
              <Empty description="Sin datos de cumplimiento" image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <div className="bars">
                {cumpl.grupos.map((g) => {
                  const pct = g.pct ?? 0;
                  return (
                    <div className="bar-row" key={g.grupo}>
                      <div className="bar-label">
                        <span>{g.grupo}</span>
                        <strong>{g.pct == null ? '—' : `${g.pct}%`}</strong>
                      </div>
                      <div
                        className="bar-track"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={pct}
                        aria-label={`Cumplimiento de ${g.grupo}`}
                      >
                        <span style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      <section className="panel">
        <div className="panel-head">
          <span className="panel-title">Reincidencias (3+ NC)</span>
          <span className="panel-sub">{reinc.length} ítem(s)</span>
        </div>
        <div className="panel-body">
          {reinc.length === 0 ? (
            <Empty description="Sin reincidencias en el periodo." image={Empty.PRESENTED_IMAGE_SIMPLE} />
          ) : (
            <div className="data-list">
              {reinc.map((r, i) => (
                <div className="data-row" key={`${r.area}-${r.texto}-${i}`}>
                  <div className="data-main">
                    <p className="data-title">{r.texto}</p>
                    <p className="data-sub">{r.area}</p>
                  </div>
                  <span className="pill nc">{r.nc_total} NC</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
