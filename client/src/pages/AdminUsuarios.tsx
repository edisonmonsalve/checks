import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Input, Select, Space, Switch, Table, Tag, Typography } from 'antd';
import { get, post, patch, ApiError } from '../api';
import type { UsuarioAdmin, Sede } from '../types';

interface EdicionUsuario {
  id: number;
  nombre: string;
  email: string;
  rol: string;
  cargo: string;
  activo: boolean;
  password: string;
  sedes: number[];
}
const { Title, Text } = Typography;

export function AdminUsuarios() {
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [edit, setEdit] = useState<EdicionUsuario | null>(null);
  const [f, setF] = useState({ nombre: '', email: '', password: '', rol: 'operador', cargo: '', sedes: [] as number[] });

  const cargar = useCallback(async () => {
    setUsuarios(await get<UsuarioAdmin[]>('/usuarios'));
  }, []);
  useEffect(() => {
    void cargar();
    get<Sede[]>('/sedes')
      .then(setSedes)
      .catch(() => {});
  }, [cargar]);

  async function crear() {
    setError('');
    setMensaje('');
    try {
      await post('/usuarios', {
        nombre: f.nombre,
        email: f.email,
        password: f.password,
        rol: f.rol,
        cargo: f.cargo || null,
        sedes: f.sedes,
      });
      setF({ nombre: '', email: '', password: '', rol: 'operador', cargo: '', sedes: [] });
      await cargar();
      setMensaje('Usuario creado');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo crear');
    }
  }

  function abrirEdicion(u: UsuarioAdmin) {
    setError('');
    setMensaje('');
    const nombres = (u.sedes ?? '').split(',').map((s) => s.trim());
    setEdit({
      id: u.id,
      nombre: u.nombre,
      email: u.email,
      rol: u.rol,
      cargo: u.cargo ?? '',
      activo: !!u.activo,
      password: '',
      sedes: sedes.filter((s) => nombres.includes(s.nombre)).map((s) => s.id),
    });
  }

  async function guardarEdicion() {
    if (!edit) return;
    setError('');
    setMensaje('');
    try {
      await patch(`/usuarios/${edit.id}`, {
        nombre: edit.nombre,
        email: edit.email,
        rol: edit.rol,
        cargo: edit.cargo || null,
        activo: edit.activo,
        sedes: edit.sedes,
        ...(edit.password ? { password: edit.password } : {}),
      });
      setEdit(null);
      await cargar();
      setMensaje('Usuario actualizado');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo actualizar el usuario');
    }
  }

  async function toggleActivo(u: UsuarioAdmin) {
    setError('');
    setMensaje('');
    try {
      await patch(`/usuarios/${u.id}`, { activo: !u.activo });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cambiar el estado');
    }
  }

  async function cambiarRol(u: UsuarioAdmin, rol: string) {
    setError('');
    setMensaje('');
    try {
      await patch(`/usuarios/${u.id}`, { rol });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cambiar el rol');
    }
  }

  const roles = [
    { value: 'operador', label: 'Operador' },
    { value: 'supervisor', label: 'Supervisor' },
    { value: 'admin', label: 'Administrador' },
  ];
  const cargos = [
    { value: '', label: '—' },
    { value: 'aseo', label: 'Aseo' },
    { value: 'porteria', label: 'Portería' },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <Title level={2} style={{ marginBottom: 4 }}>
            Admin: usuarios y roles
          </Title>
          <Text type="secondary">Gestiona acceso, roles, cargos y sedes asignadas.</Text>
        </div>
      </div>
      {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
      {mensaje && <Alert type="success" showIcon message={mensaje} style={{ marginBottom: 16 }} />}

      <Card title="Usuarios" style={{ marginBottom: 16 }}>
        <Table
          rowKey="id"
          dataSource={usuarios}
          pagination={false}
          size="middle"
          scroll={{ x: 900 }}
          columns={[
            { title: 'Nombre', dataIndex: 'nombre' },
            { title: 'Correo', dataIndex: 'email' },
            {
              title: 'Rol',
              dataIndex: 'rol',
              render: (_: unknown, u: UsuarioAdmin) => (
                <Select value={u.rol} onChange={(v) => cambiarRol(u, v)} options={roles} style={{ width: 150 }} />
              ),
            },
            { title: 'Cargo', dataIndex: 'cargo', render: (v: string | null) => v || '—' },
            { title: 'Sedes', dataIndex: 'sedes', render: (v: string | null) => <Text type="secondary">{v ?? ''}</Text> },
            { title: 'Estado', dataIndex: 'activo', render: (v: number) => (v ? <Tag color="success">Activo</Tag> : <Tag>Inactivo</Tag>) },
            {
              title: 'Acciones',
              key: 'acciones',
              render: (_: unknown, u: UsuarioAdmin) => (
                <Space wrap>
                  <Button onClick={() => abrirEdicion(u)}>Editar</Button>
                  <Button onClick={() => toggleActivo(u)}>{u.activo ? 'Desactivar' : 'Activar'}</Button>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {edit && (
        <Card title="Editar usuario" style={{ marginBottom: 16 }}>
          <div className="grid cols-2">
            <div>
              <Text strong>Nombre</Text>
              <Input value={edit.nombre} onChange={(e) => setEdit({ ...edit, nombre: e.target.value })} style={{ marginTop: 6 }} />
            </div>
            <div>
              <Text strong>Correo</Text>
              <Input
                type="email"
                value={edit.email}
                onChange={(e) => setEdit({ ...edit, email: e.target.value })}
                style={{ marginTop: 6 }}
              />
            </div>
            <div>
              <Text strong>Rol</Text>
              <Select
                value={edit.rol}
                onChange={(v) => setEdit({ ...edit, rol: v })}
                options={roles}
                style={{ width: '100%', marginTop: 6 }}
              />
            </div>
            <div>
              <Text strong>Cargo</Text>
              <Select
                value={edit.cargo}
                onChange={(v) => setEdit({ ...edit, cargo: v })}
                options={cargos}
                style={{ width: '100%', marginTop: 6 }}
              />
            </div>
            <div>
              <Text strong>Nueva contraseña (opcional, mín. 8)</Text>
              <Input.Password
                value={edit.password}
                onChange={(e) => setEdit({ ...edit, password: e.target.value })}
                autoComplete="new-password"
                style={{ marginTop: 6 }}
              />
            </div>
            <div>
              <Text strong>Activo</Text>
              <div style={{ marginTop: 10 }}>
                <Switch checked={edit.activo} onChange={(v) => setEdit({ ...edit, activo: v })} />
              </div>
            </div>
          </div>
          <div style={{ marginTop: 14 }}>
            <Text strong>Sedes</Text>
            <Select
              showSearch
              optionFilterProp="label"
              mode="multiple"
              value={edit.sedes}
              onChange={(v) => setEdit({ ...edit, sedes: v })}
              options={sedes.map((s) => ({ value: s.id, label: s.nombre }))}
              style={{ width: '100%', marginTop: 6 }}
              placeholder="Selecciona sedes"
            />
          </div>
          <Space wrap style={{ marginTop: 16 }}>
            <Button type="primary" onClick={guardarEdicion}>
              Guardar cambios
            </Button>
            <Button onClick={() => setEdit(null)}>Cancelar</Button>
          </Space>
        </Card>
      )}

      <Card title="Crear usuario">
        <div className="grid cols-2">
          <div>
            <Text strong>Nombre</Text>
            <Input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} style={{ marginTop: 6 }} />
          </div>
          <div>
            <Text strong>Correo</Text>
            <Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} style={{ marginTop: 6 }} />
          </div>
          <div>
            <Text strong>Contraseña</Text>
            <Input.Password value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} style={{ marginTop: 6 }} />
          </div>
          <div>
            <Text strong>Rol</Text>
            <Select value={f.rol} onChange={(v) => setF({ ...f, rol: v })} options={roles} style={{ width: '100%', marginTop: 6 }} />
          </div>
          <div>
            <Text strong>Cargo</Text>
            <Select value={f.cargo} onChange={(v) => setF({ ...f, cargo: v })} options={cargos} style={{ width: '100%', marginTop: 6 }} />
          </div>
          <div>
            <Text strong>Sedes</Text>
            <Select
              showSearch
              optionFilterProp="label"
              mode="multiple"
              value={f.sedes}
              onChange={(v) => setF({ ...f, sedes: v })}
              options={sedes.map((s) => ({ value: s.id, label: s.nombre }))}
              style={{ width: '100%', marginTop: 6 }}
              placeholder="Selecciona sedes"
            />
          </div>
        </div>
        <Button type="primary" style={{ marginTop: 16 }} onClick={crear}>
          Crear usuario
        </Button>
      </Card>
    </div>
  );
}
