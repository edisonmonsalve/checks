import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Empty, Input, Select, Space, Statistic, Table, Tag, Typography } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { get, descargarBlob, ApiError } from '../api';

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

const { Title, Text, Paragraph } = Typography;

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

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Reportes
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Cumplimiento, no conformidades y reincidencias por periodo.
          </Paragraph>
        </div>
        <Space wrap>
          <Button
            icon={<DownloadOutlined />}
            onClick={() => {
              const qs = filtros();
              void descargar(`/reportes/export/cumplimiento.csv?agrupar=${agrupar}${qs ? '&' + qs : ''}`, 'cumplimiento.csv', setError);
            }}
          >
            Cumplimiento CSV
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={() => {
              const qs = filtros();
              void descargar(`/reportes/export/inspecciones.csv${qs ? '?' + qs : ''}`, 'inspecciones.csv', setError);
            }}
          >
            Inspecciones CSV
          </Button>
          <Button
            icon={<DownloadOutlined />}
            onClick={() => {
              const qs = filtros();
              void descargar(`/reportes/export/no-conformidades.csv${qs ? '?' + qs : ''}`, 'no-conformidades.csv', setError);
            }}
          >
            NC CSV
          </Button>
        </Space>
      </div>

      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} closable onClose={() => setError('')} />}

      <Card style={{ marginBottom: 16 }}>
        <div className="grid cols-3">
          <div>
            <Text strong>Agrupar por</Text>
            <Select
              showSearch
              optionFilterProp="label"
              value={agrupar}
              onChange={setAgrupar}
              style={{ width: '100%', marginTop: 6 }}
              options={[
                { value: 'sede', label: 'Sede' },
                { value: 'piso', label: 'Piso' },
                { value: 'responsable', label: 'Responsable' },
                { value: 'lista', label: 'Lista' },
              ]}
            />
          </div>
          <div>
            <Text strong>Desde</Text>
            <Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} style={{ marginTop: 6 }} />
          </div>
          <div>
            <Text strong>Hasta</Text>
            <Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} style={{ marginTop: 6 }} />
          </div>
        </div>
        <Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
          Periodo por defecto: últimos 30 días. Umbral de cumplimiento aceptable: 90 %. Los CSV se abren en Excel.
        </Paragraph>
      </Card>

      {nc && (
        <div className="grid cols-4" style={{ marginBottom: 16 }}>
          <Card size="small">
            <Statistic title="NC abiertas" value={nc.abiertas} />
          </Card>
          <Card size="small">
            <Statistic title="NC vencidas" value={nc.vencidas} valueStyle={{ color: nc.vencidas > 0 ? '#D64545' : undefined }} />
          </Card>
          <Card size="small">
            <Statistic title="NC total" value={nc.total} />
          </Card>
          <Card size="small">
            <Statistic title="Promedio cierre (días)" value={nc.dias_promedio_cierre ?? '—'} />
          </Card>
        </div>
      )}

      {cumpl && (
        <Card
          title="Cumplimiento"
          style={{ marginBottom: 16 }}
          extra={
            <Space>
              <Text strong style={{ fontSize: 18 }}>
                {cumpl.promedio_pct} %
              </Text>
              <Tag color={cumpl.promedio_pct >= 90 ? 'success' : 'error'}>{cumpl.promedio_pct >= 90 ? 'Aceptable' : 'Bajo umbral'}</Tag>
            </Space>
          }
        >
          <Table
            rowKey={(r) => r.grupo}
            dataSource={cumpl.grupos}
            pagination={false}
            size="middle"
            locale={{ emptyText: <Empty description="Sin datos de cumplimiento" /> }}
            columns={[
              { title: 'Grupo', dataIndex: 'grupo' },
              { title: 'Cumple', dataIndex: 'cumplen', width: 110 },
              { title: 'No cumple', dataIndex: 'no_cumplen', width: 120 },
              { title: '%', dataIndex: 'pct', width: 100, render: (v: number | null) => `${v ?? 100} %` },
            ]}
          />
        </Card>
      )}

      <Card title="Reincidencias (3+ NC)">
        <Table
          rowKey={(r, i) => `${r.area}-${r.texto}-${i}`}
          dataSource={reinc}
          pagination={false}
          size="middle"
          locale={{ emptyText: <Empty description="Sin reincidencias en el periodo." /> }}
          columns={[
            { title: 'Área', dataIndex: 'area', width: 180 },
            { title: 'Ítem', dataIndex: 'texto' },
            { title: 'NC', dataIndex: 'nc_total', width: 90 },
          ]}
        />
      </Card>
    </div>
  );
}
