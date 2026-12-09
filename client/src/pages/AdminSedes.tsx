import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Input, Space, Tag, Typography } from 'antd';
import { get, post, patch, del, ApiError } from '../api';
import type { Sede, Piso } from '../types';

const { Title, Text } = Typography;

export function AdminSedes() {
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [sel, setSel] = useState<Sede | null>(null);
  const [pisos, setPisos] = useState<Piso[]>([]);
  const [error, setError] = useState('');
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
  const [pisoNombre, setPisoNombre] = useState('');

  const cargar = useCallback(async () => {
    try {
      setSedes(await get<Sede[]>('/sedes'));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las sedes');
    }
  }, []);
  useEffect(() => {
    void cargar();
  }, [cargar]);

  async function abrir(s: Sede) {
    setError('');
    try {
      setSel(s);
      setPisos(await get<Piso[]>(`/sedes/${s.id}/pisos`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los pisos');
    }
  }
  async function crearSede() {
    if (nombre.trim().length < 2) return;
    try {
      await post('/sedes', { nombre, direccion: direccion || null });
      setNombre('');
      setDireccion('');
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo crear');
    }
  }
  async function toggleActiva(s: Sede) {
    setError('');
    try {
      await patch(`/sedes/${s.id}`, { activa: !s.activa });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cambiar el estado');
    }
  }
  async function guardarSede(s: Sede, body: Partial<Sede>) {
    setError('');
    try {
      await patch(`/sedes/${s.id}`, body);
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar la sede');
    }
  }
  async function crearPiso() {
    if (!sel || !pisoNombre.trim()) return;
    setError('');
    try {
      await post(`/sedes/${sel.id}/pisos`, { nombre: pisoNombre, orden: pisos.length });
      setPisoNombre('');
      await abrir(sel);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo crear el piso');
    }
  }
  async function editarPiso(p: Piso, body: Partial<Piso>) {
    if (!sel) return;
    setError('');
    try {
      await patch(`/sedes/${sel.id}/pisos/${p.id}`, body);
      await abrir(sel);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar el piso');
    }
  }
  async function borrarPiso(p: Piso) {
    if (!sel) return;
    setError('');
    try {
      await del(`/sedes/${sel.id}/pisos/${p.id}`);
      await abrir(sel);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo borrar el piso');
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Admin: sedes y pisos
          </Title>
          <Text type="secondary">Configura sedes y áreas/pisos usados en los chequeos.</Text>
        </div>
      </div>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
      <div className="grid cols-2">
        <Card title="Sedes">
          <div className="lista-cards">
            {sedes.map((s) => (
              <Card key={s.id} size="small">
                <Text strong>Nombre</Text>
                <Input
                  defaultValue={s.nombre}
                  onBlur={(e) => e.target.value !== s.nombre && guardarSede(s, { nombre: e.target.value })}
                  style={{ marginTop: 6, marginBottom: 10 }}
                />
                <Text strong>Dirección</Text>
                <Input
                  defaultValue={s.direccion ?? ''}
                  placeholder="Dirección"
                  onBlur={(e) => guardarSede(s, { direccion: e.target.value || null })}
                  style={{ marginTop: 6 }}
                />
                <Space wrap style={{ marginTop: 12 }}>
                  {!s.activa && <Tag>Inactiva</Tag>}
                  <Button onClick={() => abrir(s)}>Pisos</Button>
                  <Button onClick={() => toggleActiva(s)}>{s.activa ? 'Desactivar' : 'Activar'}</Button>
                </Space>
              </Card>
            ))}
          </div>
          <div style={{ marginTop: 16 }}>
            <Text strong>Nueva sede</Text>
            <Input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              style={{ marginTop: 6, marginBottom: 10 }}
              placeholder="Nombre de la sede"
            />
            <Text strong>Dirección</Text>
            <Input
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              style={{ marginTop: 6 }}
              placeholder="Dirección (opcional)"
            />
            <Button type="primary" style={{ marginTop: 12 }} onClick={crearSede}>
              Crear sede
            </Button>
          </div>
        </Card>

        <Card title={sel ? `Pisos: ${sel.nombre}` : 'Pisos'}>
          {!sel ? (
            <Text type="secondary">Selecciona una sede para administrar sus pisos.</Text>
          ) : (
            <>
              <div className="lista-cards">
                {pisos.map((p) => (
                  <Card key={p.id} size="small">
                    <Text strong>Nombre</Text>
                    <Input
                      defaultValue={p.nombre}
                      onBlur={(e) => e.target.value !== p.nombre && editarPiso(p, { nombre: e.target.value })}
                      style={{ marginTop: 6, marginBottom: 10 }}
                    />
                    <Text strong>Orden</Text>
                    <Input
                      type="number"
                      defaultValue={p.orden}
                      onBlur={(e) => editarPiso(p, { orden: Number(e.target.value) })}
                      style={{ marginTop: 6 }}
                    />
                    <Button danger style={{ marginTop: 12 }} onClick={() => borrarPiso(p)}>
                      Borrar
                    </Button>
                  </Card>
                ))}
              </div>
              <div style={{ marginTop: 16 }}>
                <Text strong>Nuevo piso / área</Text>
                <Input
                  value={pisoNombre}
                  onChange={(e) => setPisoNombre(e.target.value)}
                  style={{ marginTop: 6 }}
                  placeholder="Ej. Piso 1"
                />
                <Button type="primary" style={{ marginTop: 12 }} onClick={crearPiso}>
                  Agregar piso
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
