import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Alert, Button, Card, Empty, Select, Space, Tag, Typography } from 'antd';
import { PlusOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { get, post, ApiError } from '../api';
import type { Sede, Lista, InspeccionResumen } from '../types';

const { Title, Text, Paragraph } = Typography;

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

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Inicio
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Registra un chequeo de cierre o continúa uno en curso.
          </Paragraph>
        </div>
      </div>

      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}

      <Card title="Nuevo chequeo" style={{ marginBottom: 24 }}>
        <div className="grid cols-2">
          <div>
            <Text strong>Sede</Text>
            <Select
              value={sedeId}
              onChange={setSedeId}
              placeholder="Selecciona una sede"
              options={sedes.map((s) => ({ value: s.id, label: s.nombre }))}
              style={{ width: '100%', marginTop: 6 }}
            />
          </div>
          <div>
            <Text strong>Lista de chequeo</Text>
            <Select
              value={listaId}
              onChange={setListaId}
              placeholder="Selecciona una lista"
              options={listas.map((l) => ({ value: l.id, label: l.nombre }))}
              style={{ width: '100%', marginTop: 6 }}
            />
          </div>
        </div>
        <div style={{ marginTop: 20 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={iniciar} loading={busy} disabled={!sedeId || !listaId} size="large">
            Iniciar chequeo
          </Button>
        </div>
      </Card>

      <Title level={4} style={{ marginBottom: 12 }}>
        Mis chequeos recientes
      </Title>
      {historial.length === 0 ? (
        <Card>
          <Empty description="Sin chequeos todavía. Cuando inicies uno, aparecerá aquí." />
        </Card>
      ) : (
        <div className="lista-cards">
          {historial.map((i) => (
            <Card key={i.id} size="small" className="card-inspeccion">
              <div className="card-inspeccion-body">
                <div>
                  <Text strong style={{ fontSize: 15 }}>
                    {i.lista}
                  </Text>
                  <div>
                    <Text type="secondary">
                      {i.sede} · {i.fecha} · {i.responsable}
                    </Text>
                  </div>
                  <Space size={[6, 6]} wrap style={{ marginTop: 10 }}>
                    <Tag color={colorEstado(i.estado)}>{etiquetaEstado(i.estado)}</Tag>
                    {i.cumplimiento_pct != null && <Tag color="blue">{i.cumplimiento_pct} %</Tag>}
                  </Space>
                </div>
                <Space wrap>
                  <Link to={`/inspecciones/${i.id}/detalle`}>
                    <Button>Ver detalle</Button>
                  </Link>
                  {i.estado === 'borrador' && (
                    <Link to={`/inspecciones/${i.id}`}>
                      <Button type="primary" icon={<ArrowRightOutlined />}>
                        Continuar
                      </Button>
                    </Link>
                  )}
                </Space>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function etiquetaEstado(e: string) {
  return e === 'finalizada' ? 'Finalizada' : e === 'anulada' ? 'Anulada' : 'Borrador';
}

function colorEstado(e: string) {
  if (e === 'finalizada') return 'success';
  if (e === 'anulada') return 'error';
  return 'processing';
}
