import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Card, Input, Select, Space, Spin, Typography } from 'antd';
import { ArrowLeftOutlined, CameraOutlined, DeleteOutlined, SaveOutlined } from '@ant-design/icons';
import { get, put, del, subirArchivo, ApiError } from '../api';
import { EvidenciaImg } from '../components/EvidenciaImg';
import type { Inspeccion, ItemInspeccion, AccionTomada } from '../types';

const { Title, Text, Paragraph } = Typography;
const acciones: { value: AccionTomada; label: string }[] = [
  { value: 'apague', label: 'Apagué' },
  { value: 'desconecte', label: 'Desconecté' },
  { value: 'cerre', label: 'Cerré' },
  { value: 'reporte', label: 'Reporté (no lo pude solucionar)' },
];

export function NoCumpleEvidencia() {
  const { id, itemId } = useParams();
  const nav = useNavigate();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [item, setItem] = useState<ItemInspeccion | null>(null);
  const [observacion, setObservacion] = useState('');
  const [accionTomada, setAccionTomada] = useState<AccionTomada | undefined>();
  const [responsableArea, setResponsableArea] = useState('');
  const [areaOficina, setAreaOficina] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [evidencias, setEvidencias] = useState<number[]>([]);

  const cargar = useCallback(async () => {
    try {
      const d = await get<Inspeccion>(`/inspecciones/${id}`);
      const it = (d.items ?? []).find((x) => x.item_id === Number(itemId)) ?? null;
      setItem(it);
      setObservacion(it?.observacion ?? '');
      setAccionTomada(it?.accion_tomada ?? undefined);
      setResponsableArea(it?.responsable_area ?? '');
      setAreaOficina(it?.area_oficina ?? '');
      setEvidencias(it?.evidencias ?? []);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar');
    }
  }, [id, itemId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function guardarObs() {
    if (!item) return;
    await put(`/inspecciones/${id}/respuestas/${item.item_id}`, {
      resultado: 'NC',
      observacion,
      accion_tomada: accionTomada ?? null,
      responsable_area: responsableArea || undefined,
      area_oficina: areaOficina || undefined,
    });
    await cargar();
  }

  async function onFoto(file: File | undefined) {
    if (!file || !item) return;
    setBusy(true);
    setError('');
    try {
      await guardarObs();
      const d = await get<Inspeccion>(`/inspecciones/${id}`);
      const rid = (d.items ?? []).find((x) => x.item_id === item.item_id)?.respuesta_id;
      if (rid == null) throw new ApiError(422, 'Guarda primero la respuesta');
      await subirArchivo(`/respuestas/${rid}/evidencias`, file, file.name || 'foto.png');
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo subir la foto');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function borrar(evid: number) {
    try {
      await del(`/evidencias/${evid}`);
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo borrar');
    }
  }

  async function guardar() {
    setBusy(true);
    setError('');
    try {
      if (!accionTomada) throw new ApiError(422, 'Selecciona la acción tomada');
      await guardarObs();
      nav(`/inspecciones/${id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar');
    } finally {
      setBusy(false);
    }
  }

  if (!item)
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );

  const puedeGuardar = !!observacion.trim() && !!accionTomada;

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            No cumple y evidencia
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            Registra la novedad, la acción tomada y la evidencia.
          </Paragraph>
        </div>
      </div>

      <Card style={{ marginBottom: 16 }}>
        <Text type="secondary">
          {item.area}
          {item.critico ? ' · Crítico' : ''}
        </Text>
        <Paragraph style={{ marginTop: 8, marginBottom: 0, fontSize: 16 }}>{item.texto}</Paragraph>
        {item.horario && (
          <Text type="secondary" style={{ display: 'block', marginTop: 6 }}>
            <Text strong>Horario:</Text> {item.horario}
          </Text>
        )}
        {item.descripcion && (
          <Paragraph type="secondary" style={{ marginTop: 6, marginBottom: 0, whiteSpace: 'pre-wrap' }}>
            {item.descripcion}
          </Paragraph>
        )}
      </Card>

      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} closable onClose={() => setError('')} />}

      <Card title="Detalle de la novedad" style={{ marginBottom: 16 }}>
        <div className="grid cols-2">
          <div>
            <Text strong>Área / oficina (opcional)</Text>
            <Input
              value={areaOficina}
              onChange={(e) => setAreaOficina(e.target.value)}
              placeholder="Ej. Oficina contabilidad"
              style={{ marginTop: 6 }}
            />
          </div>
          <div>
            <Text strong>Responsable del área (opcional)</Text>
            <Input
              value={responsableArea}
              onChange={(e) => setResponsableArea(e.target.value)}
              placeholder="Nombre del responsable"
              style={{ marginTop: 6 }}
            />
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          <Text strong>Acción tomada *</Text>
          <Select
            value={accionTomada}
            onChange={setAccionTomada}
            placeholder="Selecciona una acción"
            options={acciones}
            style={{ width: '100%', marginTop: 6 }}
          />
        </div>

        <div style={{ marginTop: 14 }}>
          <Text strong>Descripción de la novedad *</Text>
          <Input.TextArea
            id="obs"
            value={observacion}
            maxLength={1000}
            showCount
            rows={4}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Describe lo que falla, dónde está y qué se observó…"
            style={{ marginTop: 6 }}
          />
        </div>
      </Card>

      <Card title="Evidencia fotográfica" style={{ marginBottom: 16 }}>
        <Paragraph type="secondary" style={{ marginTop: 0 }}>
          Toma una foto o selecciona una imagen (JPG/PNG, máx. 5 MB). Se exige al menos una para finalizar.
        </Paragraph>
        {evidencias.length === 0 && (
          <Alert
            type="warning"
            showIcon
            message="Falta evidencia: agrega al menos una foto antes de finalizar el chequeo."
            style={{ marginBottom: 12 }}
          />
        )}
        <input
          ref={fileRef}
          id="foto"
          type="file"
          accept="image/jpeg,image/png"
          capture="environment"
          disabled={busy}
          onChange={(e) => onFoto(e.target.files?.[0])}
          style={{ display: 'none' }}
        />
        <Space wrap>
          <Button icon={<CameraOutlined />} onClick={() => fileRef.current?.click()} loading={busy}>
            Agregar foto
          </Button>
          <Text type="secondary">{evidencias.length} evidencia(s)</Text>
        </Space>
        {evidencias.length > 0 && (
          <div className="lista-cards" style={{ marginTop: 16 }}>
            {evidencias.map((e) => (
              <Card key={e} size="small">
                <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                  <div className="galeria-evidencias" style={{ marginTop: 0 }}>
                    <EvidenciaImg id={e} />
                  </div>
                  <div>
                    <Text type="secondary" style={{ display: 'block', marginBottom: 8 }}>
                      Evidencia #{e}
                    </Text>
                    <Button danger icon={<DeleteOutlined />} onClick={() => borrar(e)}>
                      Borrar
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </Card>

      <Space wrap>
        <Button type="primary" icon={<SaveOutlined />} onClick={guardar} loading={busy} disabled={!puedeGuardar}>
          Guardar y volver
        </Button>
        <Button icon={<ArrowLeftOutlined />} onClick={() => nav(`/inspecciones/${id}`)}>
          Volver al chequeo
        </Button>
      </Space>
    </div>
  );
}
