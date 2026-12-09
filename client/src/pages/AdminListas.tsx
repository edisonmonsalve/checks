import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Checkbox, Input, Modal, Select, Space, Tag, Typography } from 'antd';
import { get, post, patch, ApiError } from '../api';
import type { Lista, ItemLista } from '../types';

const { Title, Text } = Typography;

export function AdminListas() {
  const [listas, setListas] = useState<Lista[]>([]);
  const [sel, setSel] = useState<Lista | null>(null);
  const [items, setItems] = useState<ItemLista[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [nombre, setNombre] = useState('');
  const [replicarIdx, setReplicarIdx] = useState<number | null>(null);
  const [replicarPisos, setReplicarPisos] = useState<string[]>([]);
  const areas = Array.from(new Set(items.map((i) => i.area.trim()).filter(Boolean)));

  const cargar = useCallback(async () => {
    try {
      setListas(await get<Lista[]>('/listas'));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las listas');
    }
  }, []);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function abrir(l: Lista) {
    setSel(l);
    setMsg('');
    setError('');
    try {
      const v = await get<{ items: ItemLista[] }>(`/listas/${l.id}/vigente`);
      setItems(v.items.map((i) => ({ ...i })));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo abrir la lista');
    }
  }
  async function crearLista() {
    if (nombre.trim().length < 2) return;
    try {
      await post('/listas', {
        nombre,
        items: [{ area: 'General', texto: 'Ítem inicial', descripcion: null, horario: null, critico: false, foto_requerida: false }],
      });
      setNombre('');
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo crear');
    }
  }
  async function publicar() {
    if (!sel) return;
    setError('');
    setMsg('');
    try {
      const r = await post<{ version: number }>(`/listas/${sel.id}/versiones`, { items: items.map(strip) });
      setMsg(`Versión ${r.version} publicada.`);
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo publicar');
    }
  }
  async function toggleActiva(l: Lista) {
    setError('');
    try {
      await patch(`/listas/${l.id}`, { activa: !l.activa });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cambiar el estado');
    }
  }

  function abrirReplicar(idx: number) {
    const origen = items[idx];
    setReplicarIdx(idx);
    setReplicarPisos(areas.filter((a) => a !== origen.area));
  }

  function aplicarReplicacion() {
    if (replicarIdx === null) return;
    const origen = items[replicarIdx];
    const destinos = replicarPisos.map((p) => p.trim()).filter((p) => p && p !== origen.area);
    if (destinos.length) {
      const copias = destinos.map((area, k) => ({ ...origen, id: -Date.now() - k, area }));
      setItems([...items, ...copias]);
      setMsg(`Ítem replicado en ${destinos.length} piso(s). Publica la versión para guardarlo.`);
    }
    setReplicarIdx(null);
    setReplicarPisos([]);
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Admin: listas de chequeo
          </Title>
          <Text type="secondary">Crea listas y publica nuevas versiones de ítems (con horario y descripción).</Text>
        </div>
      </div>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
      {msg && <Alert type="success" showIcon message={msg} style={{ marginBottom: 16 }} />}

      <div className="grid cols-2">
        <Card title="Listas">
          <div className="lista-cards">
            {listas.map((l) => (
              <Card key={l.id} size="small">
                <Space direction="vertical" size={4} style={{ width: '100%' }}>
                  <Text strong>{l.nombre}</Text>
                  <Space wrap>
                    <Tag color="blue">v{l.version}</Tag>
                    <Tag>{l.items} ítems</Tag>
                    {!l.activa && <Tag>Inactiva</Tag>}
                  </Space>
                  <Space wrap style={{ marginTop: 8 }}>
                    <Button onClick={() => abrir(l)}>Editar</Button>
                    <Button onClick={() => toggleActiva(l)}>{l.activa ? 'Desactivar' : 'Activar'}</Button>
                  </Space>
                </Space>
              </Card>
            ))}
          </div>
          <div style={{ marginTop: 16 }}>
            <Text strong>Nueva lista</Text>
            <Input
              id="nl"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              style={{ marginTop: 6 }}
              placeholder="Nombre de la lista"
            />
            <Button type="primary" style={{ marginTop: 12 }} onClick={crearLista}>
              Crear lista
            </Button>
          </div>
        </Card>

        <Card title={sel ? `Editar: ${sel.nombre}` : 'Editor de ítems'}>
          {!sel ? (
            <Text type="secondary">Selecciona una lista para editar sus ítems.</Text>
          ) : (
            <>
              <div className="lista-cards">
                {items.map((it, idx) => (
                  <Card key={idx} size="small">
                    <Text strong>Área / piso</Text>
                    <Input
                      value={it.area}
                      onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, area: e.target.value } : x)))}
                      style={{ marginTop: 6, marginBottom: 10 }}
                    />
                    <Text strong>Actividad / texto</Text>
                    <Input
                      value={it.texto}
                      onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, texto: e.target.value } : x)))}
                      style={{ marginTop: 6, marginBottom: 10 }}
                    />
                    <Text strong>Horario</Text>
                    <Input
                      value={it.horario ?? ''}
                      onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, horario: e.target.value } : x)))}
                      placeholder="Ej. 06:00 - 07:00"
                      style={{ marginTop: 6, marginBottom: 10 }}
                    />
                    <Text strong>Descripción / instrucciones</Text>
                    <Input.TextArea
                      value={it.descripcion ?? ''}
                      onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, descripcion: e.target.value } : x)))}
                      rows={3}
                      style={{ marginTop: 6, marginBottom: 10 }}
                    />
                    <Space direction="vertical">
                      <Checkbox
                        checked={!!it.critico}
                        onChange={(e) => setItems(items.map((x, j) => (j === idx ? { ...x, critico: e.target.checked ? 1 : 0 } : x)))}
                      >
                        Crítico
                      </Checkbox>
                      <Checkbox
                        checked={!!it.foto_requerida}
                        onChange={(e) =>
                          setItems(items.map((x, j) => (j === idx ? { ...x, foto_requerida: e.target.checked ? 1 : 0 } : x)))
                        }
                      >
                        Foto requerida
                      </Checkbox>
                    </Space>
                    <div style={{ marginTop: 10 }}>
                      <Space wrap>
                        <Button onClick={() => abrirReplicar(idx)}>Replicar en otros pisos</Button>
                        <Button danger onClick={() => setItems(items.filter((_, j) => j !== idx))}>
                          Quitar
                        </Button>
                      </Space>
                    </div>
                  </Card>
                ))}
              </div>
              <Space wrap style={{ marginTop: 16 }}>
                <Button
                  onClick={() =>
                    setItems([
                      ...items,
                      {
                        id: -Date.now(),
                        area: 'General',
                        texto: 'Nuevo ítem',
                        descripcion: '',
                        horario: '',
                        critico: 0,
                        foto_requerida: 0,
                        orden: items.length,
                      },
                    ])
                  }
                >
                  Agregar ítem
                </Button>
                <Button type="primary" onClick={publicar}>
                  Publicar versión nueva
                </Button>
              </Space>
            </>
          )}
        </Card>
      </div>

      <Modal
        title="Replicar ítem en otros pisos"
        open={replicarIdx !== null}
        onCancel={() => {
          setReplicarIdx(null);
          setReplicarPisos([]);
        }}
        onOk={aplicarReplicacion}
        okText="Replicar"
        cancelText="Cancelar"
      >
        <Text type="secondary">
          Se creará una copia del ítem (texto, horario, descripción y marcas) en cada piso elegido. Escribe uno nuevo si no aparece en la
          lista.
        </Text>
        <Select
          mode="tags"
          value={replicarPisos}
          onChange={setReplicarPisos}
          options={areas.map((a) => ({ value: a, label: a }))}
          placeholder="Piso 1, Piso 2, …"
          style={{ width: '100%', marginTop: 12 }}
          tokenSeparators={[',']}
        />
      </Modal>
    </div>
  );
}

function strip(it: ItemLista) {
  return {
    area: it.area,
    texto: it.texto,
    descripcion: it.descripcion || null,
    horario: it.horario || null,
    critico: !!it.critico,
    foto_requerida: !!it.foto_requerida,
  };
}
