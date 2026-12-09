import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { Alert, Button, Card, Checkbox, Input, Modal, Progress, Space, Spin, Tag, Typography } from 'antd';
import { CheckCircleFilled, CloseCircleFilled, MinusCircleFilled } from '@ant-design/icons';
import { get, put, post, ApiError } from '../api';
import type { Inspeccion, ItemInspeccion, Resultado } from '../types';

const { Title, Text, Paragraph } = Typography;

export function Chequeo() {
  const { id } = useParams();
  const nav = useNavigate();
  const [insp, setInsp] = useState<Inspeccion | null>(null);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [pisoActivo, setPisoActivo] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [modalFin, setModalFin] = useState(false);
  const [confirmacion, setConfirmacion] = useState(false);
  const [firmaNombre, setFirmaNombre] = useState('');

  const cargar = useCallback(async () => {
    try {
      const d = await get<Inspeccion>(`/inspecciones/${id}`);
      setInsp(d);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar');
    }
  }, [id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const items = useMemo(() => insp?.items ?? [], [insp]);
  const pisos = useMemo(() => [...new Set(items.map((i) => i.area))], [items]);
  useEffect(() => {
    if (!pisoActivo && pisos.length) setPisoActivo(pisos[0]);
  }, [pisos, pisoActivo]);

  const editable = insp?.estado === 'borrador';
  const respondidos = items.filter((i) => i.resultado).length;
  const total = items.length;
  const itemsPiso = items.filter((i) => i.area === pisoActivo);
  const pendientes = items.filter((i) => !i.resultado).length;
  const pct = total ? Math.round((respondidos / total) * 100) : 0;

  async function responder(it: ItemInspeccion, resultado: Resultado) {
    if (!editable) return;
    setMsg('');
    setError('');
    try {
      await put(`/inspecciones/${id}/respuestas/${it.item_id}`, { resultado, observacion: it.observacion ?? undefined });
      await cargar();
      if (resultado === 'NC') nav(`/inspecciones/${id}/no-cumple/${it.item_id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar');
    }
  }

  async function finalizar() {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const r = await post<{ cumplimiento_pct: number; no_conformidades: number }>(`/inspecciones/${id}/finalizar`, {
        confirmacion,
        firma_nombre: firmaNombre,
      });
      setMsg(`Finalizado. Cumplimiento ${r.cumplimiento_pct} % · ${r.no_conformidades} no conformidad(es).`);
      setModalFin(false);
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo finalizar');
    } finally {
      setBusy(false);
    }
  }

  if (!insp) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Chequeo por piso
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            {insp.lista ?? 'Lista'} · {insp.sede ?? `Sede ${insp.sede_id}`}
          </Paragraph>
        </div>
        <Tag color={insp.estado === 'finalizada' ? 'success' : insp.estado === 'anulada' ? 'error' : 'processing'}>
          {insp.estado === 'finalizada' ? 'Finalizada' : insp.estado === 'anulada' ? 'Anulada' : 'Borrador'}
        </Tag>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
          <Text strong>Avance</Text>
          <Text type="secondary">
            {respondidos} de {total} respondidos · {pendientes} pendientes
          </Text>
        </div>
        <Progress
          percent={pct}
          status={insp.estado === 'anulada' ? 'exception' : pct === 100 ? 'success' : 'active'}
          aria-label={`Avance: ${respondidos} de ${total}`}
        />
      </Card>

      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} closable onClose={() => setError('')} />}
      {msg && <Alert type="success" showIcon message={msg} style={{ marginBottom: 16 }} />}

      {!editable && (
        <Alert
          type={insp.estado === 'finalizada' ? 'success' : 'warning'}
          showIcon
          style={{ marginBottom: 16 }}
          message={insp.estado === 'finalizada' ? `Chequeo finalizado · ${insp.cumplimiento_pct ?? ''} %` : 'Chequeo anulado'}
          description={insp.anulada_motivo ? `Motivo: ${insp.anulada_motivo}` : undefined}
          action={
            <Link to={`/inspecciones/${id}/detalle`}>
              <Button size="small">Ver detalle</Button>
            </Link>
          }
        />
      )}

      <div className="pisos" role="group" aria-label="Pisos">
        {pisos.map((p) => {
          const hechos = items.filter((i) => i.area === p && i.resultado).length;
          const tot = items.filter((i) => i.area === p).length;
          return (
            <button
              key={p}
              type="button"
              aria-pressed={p === pisoActivo}
              className={p === pisoActivo ? 'piso-btn activo' : 'piso-btn'}
              onClick={() => setPisoActivo(p)}
            >
              {p} ({hechos}/{tot})
            </button>
          );
        })}
      </div>

      <div className="lista-cards">
        {itemsPiso.map((it) => (
          <Card key={it.item_id} className={`item ${it.resultado ?? ''}`} size="small">
            <Space size={[6, 6]} wrap style={{ marginBottom: 8 }}>
              {it.critico ? <Tag color="error">Crítico</Tag> : null}
              {it.foto_requerida ? <Tag color="blue">Foto requerida</Tag> : null}
              {it.resultado && <Tag color={colorResultado(it.resultado)}>{etiquetaResultado(it.resultado)}</Tag>}
            </Space>

            <Paragraph style={{ marginBottom: 4, fontSize: 15 }}>{it.texto}</Paragraph>
            {it.horario && (
              <Text type="secondary" style={{ display: 'block', marginBottom: 4 }}>
                <Text strong>Horario:</Text> {it.horario}
              </Text>
            )}
            {it.descripcion && (
              <Paragraph type="secondary" style={{ marginBottom: 8, whiteSpace: 'pre-wrap' }}>
                {it.descripcion}
              </Paragraph>
            )}
            {it.observacion && (
              <Paragraph type="secondary" style={{ marginBottom: 8 }}>
                <Text strong>Obs:</Text> {it.observacion}
              </Paragraph>
            )}
            {it.evidencias.length > 0 && (
              <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
                {it.evidencias.length} evidencia(s)
              </Text>
            )}

            <div className="seg-respuesta" role="group" aria-label={`Resultado para ${it.texto}`}>
              <button
                type="button"
                className={it.resultado === 'C' ? 'seg-btn sel-C' : 'seg-btn'}
                disabled={!editable}
                onClick={() => responder(it, 'C')}
              >
                <CheckCircleFilled /> Cumple
              </button>
              <button
                type="button"
                className={it.resultado === 'NC' ? 'seg-btn sel-NC' : 'seg-btn'}
                disabled={!editable}
                onClick={() => responder(it, 'NC')}
              >
                <CloseCircleFilled /> No cumple
              </button>
              <button
                type="button"
                className={it.resultado === 'NA' ? 'seg-btn sel-NA' : 'seg-btn'}
                disabled={!editable}
                onClick={() => responder(it, 'NA')}
              >
                <MinusCircleFilled /> No aplica
              </button>
            </div>

            {it.resultado === 'NC' && editable && (
              <div style={{ marginTop: 12 }}>
                <Link to={`/inspecciones/${id}/no-cumple/${it.item_id}`}>
                  <Button>Observación y foto</Button>
                </Link>
              </div>
            )}
          </Card>
        ))}
      </div>

      {editable && (
        <div style={{ marginTop: 20, position: 'sticky', bottom: 12 }}>
          <Button type="primary" size="large" block disabled={pendientes > 0} onClick={() => setModalFin(true)}>
            {pendientes > 0 ? `Finalizar (faltan ${pendientes})` : 'Finalizar chequeo'}
          </Button>
        </div>
      )}

      <Modal
        title="Finalizar chequeo"
        open={modalFin}
        onCancel={() => setModalFin(false)}
        onOk={finalizar}
        okText="Confirmar y finalizar"
        cancelText="Cancelar"
        confirmLoading={busy}
        okButtonProps={{ disabled: !confirmacion || !firmaNombre.trim() }}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Alert
            type="info"
            showIcon
            message="Al finalizar se calculará el cumplimiento y se generarán las no conformidades de los ítems marcados como No cumple."
          />
          <Checkbox checked={confirmacion} onChange={(e) => setConfirmacion(e.target.checked)}>
            Confirmo que recorrí todos los pisos/áreas y que la información registrada es verídica.
          </Checkbox>
          <div>
            <Text strong>Firma (nombre completo del responsable) *</Text>
            <Input
              value={firmaNombre}
              onChange={(e) => setFirmaNombre(e.target.value)}
              placeholder="Escribe tu nombre completo"
              style={{ marginTop: 6 }}
            />
          </div>
        </Space>
      </Modal>
    </div>
  );
}

function etiquetaResultado(r: Resultado) {
  return r === 'C' ? 'Cumple' : r === 'NC' ? 'No cumple' : 'N/A';
}
function colorResultado(r: Resultado) {
  return r === 'C' ? 'success' : r === 'NC' ? 'error' : 'default';
}
