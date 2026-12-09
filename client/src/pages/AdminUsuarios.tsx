import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Input, Modal, Select, Switch, Table } from 'antd';
import { get, post, patch, ApiError } from '../api';
import { AdminTabs } from '../components/AdminTabs';
import { PageHeader } from '../components/PageHeader';
import type { UsuarioAdmin, Sede } from '../types';

interface UsuarioForm {
  nombre: string;
  email: string;
  password: string;
  rol: string;
  cargo: string;
  activo: boolean;
  sedes: number[];
}

interface UsuarioModal {
  modo: 'crear' | 'editar';
  id?: number;
  form: UsuarioForm;
}

type Filtro = 'todos' | 'aseo' | 'porteria' | 'supervisor' | 'admin';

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

const filtros: { value: Filtro; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'aseo', label: 'Aseo' },
  { value: 'porteria', label: 'Portería' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'admin', label: 'Administrador' },
];

const formVacio: UsuarioForm = {
  nombre: '',
  email: '',
  password: '',
  rol: 'operador',
  cargo: '',
  activo: true,
  sedes: [],
};

function cargoLabel(cargo: string | null) {
  if (cargo === 'aseo') return 'Aseo';
  if (cargo === 'porteria') return 'Portería';
  return '—';
}

function rolLabel(rol: string) {
  if (rol === 'admin') return 'Administrador';
  if (rol === 'supervisor') return 'Supervisor';
  return 'Operador';
}

export function AdminUsuarios() {
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [error, setError] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [modal, setModal] = useState<UsuarioModal | null>(null);
  const [busy, setBusy] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setUsuarios(await get<UsuarioAdmin[]>('/usuarios'));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar los usuarios');
    }
  }, []);

  useEffect(() => {
    void cargar();
    get<Sede[]>('/sedes')
      .then(setSedes)
      .catch(() => {});
  }, [cargar]);

  function abrirNuevo() {
    setError('');
    setMensaje('');
    setModal({ modo: 'crear', form: { ...formVacio } });
  }

  function abrirEdicion(u: UsuarioAdmin) {
    setError('');
    setMensaje('');
    const nombres = (u.sedes ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setModal({
      modo: 'editar',
      id: u.id,
      form: {
        nombre: u.nombre,
        email: u.email,
        password: '',
        rol: u.rol,
        cargo: u.cargo ?? '',
        activo: !!u.activo,
        sedes: sedes.filter((s) => nombres.includes(s.nombre)).map((s) => s.id),
      },
    });
  }

  async function guardar() {
    if (!modal) return;
    const f = modal.form;
    if (f.nombre.trim().length < 2 || !f.email.trim()) {
      setError('El nombre y el correo son obligatorios.');
      return;
    }
    if (modal.modo === 'crear' && f.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    setBusy(true);
    setError('');
    setMensaje('');
    try {
      const body = {
        nombre: f.nombre.trim(),
        email: f.email.trim(),
        rol: f.rol,
        cargo: f.cargo || null,
        activo: f.activo,
        sedes: f.sedes,
        ...(f.password ? { password: f.password } : {}),
      };
      if (modal.modo === 'crear') await post('/usuarios', body);
      else await patch(`/usuarios/${modal.id}`, body);
      setModal(null);
      await cargar();
      setMensaje(modal.modo === 'crear' ? 'Usuario creado.' : 'Usuario actualizado.');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar el usuario');
    } finally {
      setBusy(false);
    }
  }

  const visibles = usuarios.filter((u) => {
    if (filtro === 'todos') return true;
    if (filtro === 'aseo' || filtro === 'porteria') return u.cargo === filtro;
    return u.rol === filtro;
  });

  return (
    <div className="page">
      <PageHeader
        eyebrow="Administración"
        title="Usuarios y roles"
        subtitle="Define quién llena chequeos, quién los revisa y a qué sedes accede cada persona."
        actions={
          <Button type="primary" onClick={abrirNuevo}>
            Nuevo usuario
          </Button>
        }
      />

      <AdminTabs />

      {error && <Alert type="error" showIcon title={error} closable onClose={() => setError('')} />}
      {mensaje && <Alert type="success" showIcon title={mensaje} closable onClose={() => setMensaje('')} />}

      <div className="filter-bar" role="group" aria-label="Filtrar usuarios">
        {filtros.map((r) => (
          <button
            key={r.value}
            type="button"
            aria-pressed={filtro === r.value}
            className={filtro === r.value ? 'filter-pill activo' : 'filter-pill'}
            onClick={() => setFiltro(r.value)}
          >
            {r.label}
          </button>
        ))}
      </div>

      <div className="users-split">
        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Usuarios</span>
            <span className="panel-sub">
              {visibles.length} de {usuarios.length}
            </span>
          </div>
          <div className="table-wrap">
            <Table
              rowKey="id"
              dataSource={visibles}
              pagination={false}
              size="middle"
              scroll={{ x: 700 }}
              columns={[
                {
                  title: 'Usuario',
                  dataIndex: 'nombre',
                  render: (_: unknown, u: UsuarioAdmin) => (
                    <div>
                      <div style={{ fontWeight: 600 }}>{u.nombre}</div>
                      <div className="muted">{u.email}</div>
                    </div>
                  ),
                },
                {
                  title: 'Rol',
                  dataIndex: 'rol',
                  width: 150,
                  render: (_: unknown, u: UsuarioAdmin) => (
                    <div>
                      <div>{rolLabel(u.rol)}</div>
                      {u.cargo ? <div className="muted">{cargoLabel(u.cargo)}</div> : null}
                    </div>
                  ),
                },
                {
                  title: 'Sedes',
                  dataIndex: 'sedes',
                  width: 170,
                  render: (v: string | null) => <span className="muted">{v || 'Todas'}</span>,
                },
                {
                  title: 'Estado',
                  dataIndex: 'activo',
                  width: 100,
                  render: (v: number) => <span className={v ? 'pill ok' : 'pill neutral'}>{v ? 'Activo' : 'Inactivo'}</span>,
                },
                {
                  title: 'Acciones',
                  key: 'acciones',
                  width: 90,
                  render: (_: unknown, u: UsuarioAdmin) => (
                    <Button type="link" size="small" style={{ paddingInline: 0 }} onClick={() => abrirEdicion(u)}>
                      Editar
                    </Button>
                  ),
                },
              ]}
            />
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Qué puede hacer cada rol</span>
          </div>
          <div className="panel-body">
            <div className="role-list">
              <div className="role-item">
                <strong>Operador (aseo, portería)</strong>
                <span>Llena sus chequeos, toma fotos y ve sus propias no conformidades.</span>
              </div>
              <div className="role-item">
                <strong>Supervisor</strong>
                <span>Ve las inspecciones de sus sedes, gestiona no conformidades y ACPM, verifica eficacia y consulta reportes.</span>
              </div>
              <div className="role-item">
                <strong>Administrador</strong>
                <span>Configura sedes, pisos, listas y usuarios. Puede anular inspecciones.</span>
              </div>
            </div>
            <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>
              Quien verifica una acción no puede ser quien la ejecutó.
            </p>
          </div>
        </section>
      </div>

      <Modal
        title={modal?.modo === 'crear' ? 'Nuevo usuario' : 'Editar usuario'}
        open={modal !== null}
        onCancel={() => setModal(null)}
        onOk={guardar}
        okText={modal?.modo === 'crear' ? 'Crear usuario' : 'Guardar cambios'}
        cancelText="Cancelar"
        confirmLoading={busy}
        width={640}
      >
        {modal && (
          <div className="form-grid cols-2">
            <div>
              <label className="field-label" htmlFor="u-nombre">
                Nombre
              </label>
              <Input
                id="u-nombre"
                value={modal.form.nombre}
                onChange={(e) => setModal({ ...modal, form: { ...modal.form, nombre: e.target.value } })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="u-email">
                Correo
              </label>
              <Input
                id="u-email"
                type="email"
                value={modal.form.email}
                onChange={(e) => setModal({ ...modal, form: { ...modal.form, email: e.target.value } })}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="u-password">
                {modal.modo === 'crear' ? 'Contraseña' : 'Nueva contraseña (opcional, mín. 8)'}
              </label>
              <Input.Password
                id="u-password"
                value={modal.form.password}
                onChange={(e) => setModal({ ...modal, form: { ...modal.form, password: e.target.value } })}
                autoComplete="new-password"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="u-rol">
                Rol
              </label>
              <Select
                id="u-rol"
                value={modal.form.rol}
                onChange={(v) => setModal({ ...modal, form: { ...modal.form, rol: v } })}
                options={roles}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="u-cargo">
                Cargo
              </label>
              <Select
                id="u-cargo"
                value={modal.form.cargo}
                onChange={(v) => setModal({ ...modal, form: { ...modal.form, cargo: v } })}
                options={cargos}
                style={{ width: '100%' }}
              />
            </div>
            <div>
              <span className="field-label">Activo</span>
              <div style={{ paddingTop: 10 }}>
                <Switch checked={modal.form.activo} onChange={(v) => setModal({ ...modal, form: { ...modal.form, activo: v } })} />
              </div>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="field-label" htmlFor="u-sedes">
                Sedes asignadas
              </label>
              <Select
                id="u-sedes"
                showSearch
                optionFilterProp="label"
                mode="multiple"
                value={modal.form.sedes}
                onChange={(v) => setModal({ ...modal, form: { ...modal.form, sedes: v } })}
                options={sedes.map((s) => ({ value: s.id, label: s.nombre }))}
                style={{ width: '100%' }}
                placeholder="Selecciona sedes"
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
