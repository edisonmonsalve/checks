import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Card, Empty, Select, Space, Statistic, Tag, Typography } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import { ApiError, get } from '../api';
import type { NCResumen, ResumenNC, Sede } from '../types';

const { Title, Text, Paragraph } = Typography;

export function NoConformidades() {
  const [ncs, setNcs] = useState<NCResumen[]>([]);
  const [resumen, setResumen] = useState<ResumenNC | null>(null);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [f, setF] = useState({ estado: '', sede_id: '', critica: '', vencidas: '' });
  const [page, setPage] = useState(1);
  const [hayMas, setHayMas] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    const params = new URLSearchParams({ limit: '20', page: String(page) });
    if (f.estado) params.set('estado', f.estado);
    if (f.sede_id) params.set('sede_id', f.sede_id);
    if (f.critica) params.set('critica', f.critica);
    if (f.vencidas) params.set('vencidas', f.vencidas);
    try {
      const rows = await get<NCResumen[]>(`/no-conformidades?${params.toString()}`);
      setNcs(rows);
      setHayMas(rows.length === 20);
      setError('');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las no conformidades');
    }
  }, [f, page]);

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

  function cambiarFiltro(campo: keyof typeof f, valor: string) {
    setF((prev) => ({ ...prev, [campo]: valor }));
    setPage(1);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            No conformidades
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Seguimiento de hallazgos y acciones correctivas/preventivas.
          </Paragraph>
        </div>
      </div>

      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}

      {resumen && (
        <div className="grid cols-4" style={{ marginBottom: 16 }}>
          <Card size="small">
            <Statistic title="Abiertas" value={resumen.abiertas} />
          </Card>
          <Card size="small">
            <Statistic title="En ejecución" value={resumen.en_ejecucion} />
          </Card>
          <Card size="small">
            <Statistic title="Cerradas" value={resumen.cerradas} />
          </Card>
          <Card size="small">
            <Statistic title="Vencidas" value={resumen.vencidas} valueStyle={{ color: resumen.vencidas > 0 ? '#C0352B' : undefined }} />
          </Card>
        </div>
      )}

      <Card title="Filtros" style={{ marginBottom: 16 }}>
        <div className="grid cols-2">
          <div>
            <Text strong>Estado</Text>
            <Select
              value={f.estado || undefined}
              allowClear
              placeholder="Todos"
              onChange={(v) => cambiarFiltro('estado', v ?? '')}
              style={{ width: '100%', marginTop: 6 }}
              options={[
                { value: 'abierta', label: 'Abierta' },
                { value: 'en_ejecucion', label: 'En ejecución' },
                { value: 'cerrada', label: 'Cerrada' },
              ]}
            />
          </div>
          <div>
            <Text strong>Sede</Text>
            <Select
              value={f.sede_id || undefined}
              allowClear
              placeholder="Todas"
              onChange={(v) => cambiarFiltro('sede_id', v ?? '')}
              style={{ width: '100%', marginTop: 6 }}
              options={sedes.map((s) => ({ value: String(s.id), label: s.nombre }))}
            />
          </div>
          <div>
            <Text strong>Criticidad</Text>
            <Select
              value={f.critica || undefined}
              allowClear
              placeholder="Todas"
              onChange={(v) => cambiarFiltro('critica', v ?? '')}
              style={{ width: '100%', marginTop: 6 }}
              options={[
                { value: '1', label: 'Crítica' },
                { value: '0', label: 'No crítica' },
              ]}
            />
          </div>
          <div>
            <Text strong>Vencidas</Text>
            <Select
              value={f.vencidas || undefined}
              allowClear
              placeholder="Todas"
              onChange={(v) => cambiarFiltro('vencidas', v ?? '')}
              style={{ width: '100%', marginTop: 6 }}
              options={[{ value: '1', label: 'Solo vencidas' }]}
            />
          </div>
        </div>
      </Card>

      {ncs.length === 0 ? (
        <Card>
          <Empty description="Sin no conformidades para los filtros seleccionados." />
        </Card>
      ) : (
        <div className="lista-cards">
          {ncs.map((n) => (
            <Card key={n.id} size="small">
              <div className="card-inspeccion-body">
                <div>
                  <Space size={[6, 6]} wrap style={{ marginBottom: 8 }}>
                    {n.critica ? <Tag color="error">Crítica</Tag> : <Tag>No crítica</Tag>}
                    <Tag color={n.estado === 'cerrada' ? 'success' : n.estado === 'en_ejecucion' ? 'processing' : 'warning'}>
                      {etiquetaEstado(n.estado)}
                    </Tag>
                    {n.vencida ? <Tag color="error">Vencida</Tag> : null}
                  </Space>
                  <Paragraph style={{ marginBottom: 4 }}>{n.texto}</Paragraph>
                  <Text type="secondary">
                    {n.area} · {n.sede}
                  </Text>
                </div>
                <Link to={`/no-conformidades/${n.id}`}>
                  <Button>Ver / acciones</Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {(page > 1 || hayMas) && (
        <Space style={{ marginTop: 16 }}>
          <Button icon={<LeftOutlined />} disabled={page === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Anterior
          </Button>
          <Text type="secondary">Página {page}</Text>
          <Button icon={<RightOutlined />} disabled={!hayMas} onClick={() => setPage((p) => p + 1)}>
            Siguiente
          </Button>
        </Space>
      )}
    </div>
  );
}

function etiquetaEstado(e: string) {
  return e === 'abierta' ? 'Abierta' : e === 'en_ejecucion' ? 'En ejecución' : 'Cerrada';
}
