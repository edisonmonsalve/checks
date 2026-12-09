import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Alert, Button, Card, Input, Space, Spin, Tag, Typography } from 'antd';
import { ArrowLeftOutlined, PrinterOutlined } from '@ant-design/icons';
import { get, post, ApiError } from '../api';
import { useAuth } from '../auth';
import { EvidenciaImg } from '../components/EvidenciaImg';
import type { Inspeccion } from '../types';

const { Title, Text, Paragraph } = Typography;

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

  if (!insp && !error)
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  if (!insp) return <Alert type="error" showIcon message={error || 'No se pudo cargar'} />;

  const items = insp.items ?? [];

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Detalle de inspección
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            {insp.lista ?? ''} · {insp.sede ?? `Sede ${insp.sede_id}`}
          </Paragraph>
        </div>
        <Space wrap>
          <Button className="no-print" icon={<PrinterOutlined />} onClick={() => window.print()}>
            Imprimir / PDF
          </Button>
          <Tag color={insp.estado === 'finalizada' ? 'success' : insp.estado === 'anulada' ? 'error' : 'processing'}>{insp.estado}</Tag>
          {insp.cumplimiento_pct != null && <Tag color="blue">{insp.cumplimiento_pct} %</Tag>}
        </Space>
      </div>

      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}

      <Card style={{ marginBottom: 16 }}>
        <Space direction="vertical" size={4}>
          <Text>
            <Text strong>Fecha:</Text> {insp.fecha}
          </Text>
          <Text>
            <Text strong>Responsable:</Text> {insp.responsable ?? ''}
          </Text>
          <Text type="secondary">
            Inicio {insp.inicio_at} · Fin {insp.fin_at ?? '—'}
          </Text>
          {insp.firma_nombre && (
            <Text>
              <Text strong>Firma/responsable:</Text> {insp.firma_nombre}
            </Text>
          )}
          {insp.confirmacion ? <Text type="secondary">Recorrido confirmado.</Text> : null}
          {insp.anulada_motivo && <Alert type="warning" showIcon message={`Anulada: ${insp.anulada_motivo}`} />}
        </Space>
      </Card>

      <div className="lista-cards">
        {items.map((it) => (
          <Card key={it.item_id} size="small" className={`item ${it.resultado ?? ''}`}>
            <Text type="secondary">
              {it.area}
              {it.critico ? ' · Crítico' : ''}
            </Text>
            <Paragraph style={{ margin: '6px 0 4px' }}>{it.texto}</Paragraph>
            {it.horario && (
              <Text type="secondary" style={{ display: 'block' }}>
                <Text strong>Horario:</Text> {it.horario}
              </Text>
            )}
            {it.descripcion && (
              <Paragraph type="secondary" style={{ marginTop: 4, marginBottom: 8, whiteSpace: 'pre-wrap' }}>
                {it.descripcion}
              </Paragraph>
            )}
            <Space wrap size={[6, 6]}>
              <Tag color={it.resultado === 'C' ? 'success' : it.resultado === 'NC' ? 'error' : 'default'}>
                {it.resultado === 'C' ? '✔ Cumple' : it.resultado === 'NC' ? '✘ No cumple' : '— N/A'}
              </Tag>
              {it.evidencias.length > 0 && <Tag color="blue">{it.evidencias.length} evidencia(s)</Tag>}
            </Space>
            {it.observacion && (
              <Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0 }}>
                <Text strong>Obs:</Text> {it.observacion}
              </Paragraph>
            )}
            {(it.accion_tomada || it.responsable_area || it.area_oficina) && (
              <Paragraph type="secondary" style={{ marginTop: 4, marginBottom: 0 }}>
                {it.accion_tomada && (
                  <>
                    <Text strong>Acción:</Text> {etiquetaAccion(it.accion_tomada)} ·{' '}
                  </>
                )}
                {it.area_oficina && (
                  <>
                    <Text strong>Área/oficina:</Text> {it.area_oficina} ·{' '}
                  </>
                )}
                {it.responsable_area && (
                  <>
                    <Text strong>Responsable área:</Text> {it.responsable_area}
                  </>
                )}
              </Paragraph>
            )}
            {it.evidencias.length > 0 && (
              <div className="galeria-evidencias">
                {it.evidencias.map((e) => (
                  <EvidenciaImg key={e} id={e} />
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>

      {esSupervisor && insp.estado === 'finalizada' && (
        <Card title="Anular chequeo" style={{ marginTop: 16 }}>
          <Text strong>Motivo (obligatorio)</Text>
          <Input.TextArea
            id="motivo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={255}
            rows={3}
            style={{ marginTop: 8 }}
          />
          <Button danger style={{ marginTop: 12 }} onClick={anular}>
            Anular
          </Button>
        </Card>
      )}

      <div style={{ marginTop: 16 }}>
        <Link to="/">
          <Button icon={<ArrowLeftOutlined />}>Volver</Button>
        </Link>
      </div>
    </div>
  );
}

function etiquetaAccion(a: string) {
  return (
    ({ apague: 'Apagué', desconecte: 'Desconecté', cerre: 'Cerré', reporte: 'Reporté', no_aplica: 'No aplica' } as Record<string, string>)[
      a
    ] ?? a
  );
}
