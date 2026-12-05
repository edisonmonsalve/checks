import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Alert, Button, Card, Input, Select, Space, Spin, Tag, Typography } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import { get, post, patch, subirArchivo, ApiError } from '../api';
import { useAuth } from '../auth';
import { EvidenciaImg } from '../components/EvidenciaImg';
import type { NCDetalle, UsuarioAdmin } from '../types';

const { Title, Text, Paragraph } = Typography;
const hoy = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export function DetalleNC() {
  const { id } = useParams();
  const { usuario, esSupervisor } = useAuth();
  const [nc, setNC] = useState<NCDetalle | null>(null);
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tipo, setTipo] = useState<'correctiva' | 'preventiva'>('correctiva');
  const [causa, setCausa] = useState('');
  const [accion, setAccion] = useState('');
  const [responsable, setResponsable] = useState<number | undefined>();
  const [limite, setLimite] = useState(hoy());
  const [verif, setVerif] = useState<Record<number, string>>({});

  const cargar = useCallback(async () => {
    try {
      setNC(await get<NCDetalle>(`/no-conformidades/${id}`));
    } catch (e) {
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
    if (!responsable) return;
    setBusy(true);
    setError('');
    try {
      await post(`/no-conformidades/${id}/acpm`, { tipo, causa_raiz: causa, accion, responsable_id: responsable, fecha_limite: limite });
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
      setError(e instanceof ApiError ? e.message : 'No se pudo verificar');
    }
  }

  if (!nc && !error)
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    );
  if (!nc) return <Alert type="error" showIcon message={error || 'No se pudo cargar'} />;

  const ncAny = nc as any;
  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            No conformidad · Plan de acción
          </Title>
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            {nc.area} · {nc.sede}
          </Paragraph>
        </div>
        <Space wrap>
          {nc.critica ? <Tag color="error">Crítica</Tag> : <Tag>No crítica</Tag>}
          <Tag color={nc.estado === 'cerrada' ? 'success' : nc.estado === 'en_ejecucion' ? 'processing' : 'warning'}>{nc.estado}</Tag>
        </Space>
      </div>

      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} closable onClose={() => setError('')} />}

      <Card style={{ marginBottom: 16 }}>
        <Paragraph style={{ fontSize: 15 }}>{nc.texto}</Paragraph>
        {nc.observacion && (
          <Paragraph type="secondary">
            <Text strong>Observación:</Text> {nc.observacion}
          </Paragraph>
        )}
        {(ncAny.accion_tomada || ncAny.area_oficina || ncAny.responsable_area) && (
          <Paragraph type="secondary" style={{ marginBottom: 0 }}>
            {ncAny.accion_tomada && (
              <>
                <Text strong>Acción tomada:</Text>{' '}
                {{ apague: 'Apagué', desconecte: 'Desconecté', cerre: 'Cerré', reporte: 'Reporté', no_aplica: 'No aplica' }[
                  ncAny.accion_tomada as string
                ] ?? ncAny.accion_tomada}{' '}
                ·{' '}
              </>
            )}
            {ncAny.area_oficina && (
              <>
                <Text strong>Área/oficina:</Text> {ncAny.area_oficina} ·{' '}
              </>
            )}
            {ncAny.responsable_area && (
              <>
                <Text strong>Responsable área:</Text> {ncAny.responsable_area}
              </>
            )}
          </Paragraph>
        )}
        <Text type="secondary" style={{ display: 'block', marginTop: 8 }}>
          {nc.evidencias_origen.length} foto(s) de origen
        </Text>
        {nc.evidencias_origen.length > 0 && (
          <div className="galeria-evidencias">
            {nc.evidencias_origen.map((e) => (
              <EvidenciaImg key={e} id={e} />
            ))}
          </div>
        )}
      </Card>

      <Title level={4} style={{ marginBottom: 12 }}>
        Acciones (ACPM)
      </Title>
      {nc.acciones.length === 0 ? (
        <Card>
          <Text type="secondary">Sin acciones registradas.</Text>
        </Card>
      ) : (
        <div className="lista-cards">
          {nc.acciones.map((a) => {
            const esResponsable = a.responsable_id === usuario?.id;
            return (
              <Card key={a.id} size="small">
                <Space size={[6, 6]} wrap style={{ marginBottom: 8 }}>
                  <Tag color="blue">{a.tipo}</Tag>
                  <Tag color={a.estado === 'verificada' ? 'success' : a.estado === 'ejecutada' ? 'processing' : 'default'}>{a.estado}</Tag>
                  {a.vencida ? <Tag color="error">Vencida</Tag> : null}
                </Space>
                <Paragraph style={{ marginBottom: 4 }}>
                  <Text strong>{a.accion}</Text>
                </Paragraph>
                <Text type="secondary" style={{ display: 'block' }}>
                  Causa raíz: {a.causa_raiz}
                </Text>
                <Text type="secondary" style={{ display: 'block' }}>
                  Responsable: {a.responsable} · Límite: {a.fecha_limite}
                </Text>
                <Text type="secondary" style={{ display: 'block' }}>
                  {a.evidencias.length} evidencia(s) de cierre
                </Text>
                {a.evidencias.length > 0 && (
                  <div className="galeria-evidencias">
                    {a.evidencias.map((e) => (
                      <EvidenciaImg key={e} id={e} />
                    ))}
                  </div>
                )}
                {a.verificacion_eficacia && (
                  <Paragraph style={{ marginTop: 8, marginBottom: 0 }}>
                    <Text strong>Verificación:</Text> {a.verificacion_eficacia}
                  </Paragraph>
                )}

                {esResponsable && a.estado !== 'verificada' && nc.estado !== 'cerrada' && (
                  <Space wrap style={{ marginTop: 12 }}>
                    {a.estado === 'abierta' && <Button onClick={() => cambiarEstado(a.id, 'en_ejecucion')}>En ejecución</Button>}
                    {(a.estado === 'abierta' || a.estado === 'en_ejecucion') && (
                      <>
                        <input
                          id={`ev-${a.id}`}
                          type="file"
                          accept="image/jpeg,image/png"
                          hidden
                          onChange={(e) => {
                            void subirEvidencia(a.id, e.target.files?.[0]);
                            e.currentTarget.value = '';
                          }}
                        />
                        <Button icon={<UploadOutlined />} onClick={() => document.getElementById(`ev-${a.id}`)?.click()}>
                          Subir evidencia
                        </Button>
                      </>
                    )}
                    {(a.estado === 'en_ejecucion' || a.estado === 'abierta') && a.evidencias.length > 0 && (
                      <Button type="primary" onClick={() => cambiarEstado(a.id, 'ejecutada')}>
                        Marcar ejecutada
                      </Button>
                    )}
                  </Space>
                )}

                {esSupervisor && a.estado === 'ejecutada' && nc.estado !== 'cerrada' && a.responsable_id !== usuario?.id && (
                  <div style={{ marginTop: 16 }}>
                    <Text strong>Nota de eficacia (obligatoria)</Text>
                    <Input
                      value={verif[a.id] ?? ''}
                      onChange={(e) => setVerif({ ...verif, [a.id]: e.target.value })}
                      style={{ marginTop: 6, marginBottom: 8 }}
                      placeholder="Describe la verificación de eficacia"
                    />
                    <Button type="primary" disabled={(verif[a.id] ?? '').trim().length < 5} onClick={() => verificar(a.id)}>
                      Verificar
                    </Button>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {esSupervisor && nc.estado !== 'cerrada' && (
        <Card title="Nueva acción" style={{ marginTop: 16 }}>
          <div className="grid cols-2">
            <div>
              <Text strong>Tipo</Text>
              <Select
                value={tipo}
                onChange={setTipo}
                style={{ width: '100%', marginTop: 6 }}
                options={[
                  { value: 'correctiva', label: 'Correctiva' },
                  { value: 'preventiva', label: 'Preventiva' },
                ]}
              />
            </div>
            <div>
              <Text strong>Responsable</Text>
              <Select
                showSearch
                optionFilterProp="label"
                value={responsable}
                onChange={setResponsable}
                placeholder="Selecciona responsable"
                style={{ width: '100%', marginTop: 6 }}
                options={usuarios.filter((u) => u.activo).map((u) => ({ value: u.id, label: u.nombre }))}
              />
            </div>
          </div>
          <div style={{ marginTop: 14 }}>
            <Text strong>Causa raíz</Text>
            <Input.TextArea value={causa} onChange={(e) => setCausa(e.target.value)} rows={3} style={{ marginTop: 6 }} />
          </div>
          <div style={{ marginTop: 14 }}>
            <Text strong>Acción</Text>
            <Input.TextArea value={accion} onChange={(e) => setAccion(e.target.value)} rows={3} style={{ marginTop: 6 }} />
          </div>
          <div style={{ marginTop: 14, maxWidth: 260 }}>
            <Text strong>Fecha límite</Text>
            <Input type="date" value={limite} onChange={(e) => setLimite(e.target.value)} style={{ marginTop: 6 }} />
          </div>
          <Button
            type="primary"
            style={{ marginTop: 16 }}
            loading={busy}
            disabled={causa.trim().length < 3 || accion.trim().length < 3 || !responsable}
            onClick={crearAccion}
          >
            Crear acción
          </Button>
        </Card>
      )}
    </div>
  );
}
