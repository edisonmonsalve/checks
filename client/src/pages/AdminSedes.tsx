import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Input, Modal, Popconfirm } from 'antd';
import { get, post, patch, del, ApiError } from '../api';
import { AdminTabs } from '../components/AdminTabs';
import { PageHeader } from '../components/PageHeader';
import type { Sede, Piso } from '../types';

interface SedeModal {
  modo: 'crear' | 'editar';
  id?: number;
  form: { nombre: string; direccion: string };
}

interface PisoModal {
  modo: 'crear' | 'editar';
  id?: number;
  form: { nombre: string; orden: number };
}

export function AdminSedes() {
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [sel, setSel] = useState<Sede | null>(null);
  const [pisos, setPisos] = useState<Piso[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sedeModal, setSedeModal] = useState<SedeModal | null>(null);
  const [pisoModal, setPisoModal] = useState<PisoModal | null>(null);

  const cargar = useCallback(async (auto = false) => {
    try {
      const lista = await get<Sede[]>('/sedes');
      setSedes(lista);
      setSel((prev) => (prev ? (lista.find((s) => s.id === prev.id) ?? prev) : prev));
      if (auto && lista.length) {
        setSel(lista[0]);
        setPisos(await get<Piso[]>(`/sedes/${lista[0].id}/pisos`));
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudieron cargar las sedes');
    }
  }, []);

  useEffect(() => {
    void cargar(true);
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

  async function toggleActiva(s: Sede) {
    setError('');
    try {
      await patch(`/sedes/${s.id}`, { activa: !s.activa });
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cambiar el estado');
    }
  }

  async function guardarSedeModal() {
    if (!sedeModal) return;
    const nombre = sedeModal.form.nombre.trim();
    if (nombre.length < 2) {
      setError('El nombre de la sede es obligatorio.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const body = { nombre, direccion: sedeModal.form.direccion.trim() || null };
      if (sedeModal.modo === 'crear') await post('/sedes', body);
      else await patch(`/sedes/${sedeModal.id}`, body);
      setSedeModal(null);
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar la sede');
    } finally {
      setBusy(false);
    }
  }

  async function guardarPisoModal() {
    if (!pisoModal || !sel) return;
    const nombre = pisoModal.form.nombre.trim();
    if (!nombre) {
      setError('El nombre del piso o área es obligatorio.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const body = { nombre, orden: pisoModal.form.orden };
      if (pisoModal.modo === 'crear') await post(`/sedes/${sel.id}/pisos`, body);
      else await patch(`/sedes/${sel.id}/pisos/${pisoModal.id}`, body);
      setPisoModal(null);
      await abrir(sel);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar el piso');
    } finally {
      setBusy(false);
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
    <div className="page">
      <PageHeader
        eyebrow="Administración"
        title="Sedes y pisos"
        subtitle="Define dónde se hacen los chequeos y quién puede verlos."
        actions={
          <Button type="primary" onClick={() => setSedeModal({ modo: 'crear', form: { nombre: '', direccion: '' } })}>
            Nueva sede
          </Button>
        }
      />

      <AdminTabs />

      {error && <Alert type="error" showIcon title={error} closable onClose={() => setError('')} />}

      <div className="admin-split sedes-split">
        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Sedes</span>
            <span className="panel-sub">{sedes.length} registradas</span>
          </div>
          <div className="panel-body">
            {sedes.length === 0 ? (
              <div className="empty-panel">Aún no hay sedes. Crea la primera.</div>
            ) : (
              sedes.map((s) => (
                <div className={sel?.id === s.id ? 'sede-row activa' : 'sede-row'} key={s.id}>
                  <div className="data-main">
                    <p className="sede-name">{s.nombre}</p>
                    <p className="sede-meta">
                      {s.direccion || 'Sin dirección'} · {s.pisos ?? 0} pisos · {s.usuarios ?? 0} usuarios
                    </p>
                  </div>
                  <span className={s.activa ? 'pill ok' : 'pill neutral'}>{s.activa ? 'Activa' : 'Inactiva'}</span>
                  <div className="sede-actions">
                    <Button type="link" size="small" style={{ paddingInline: 4 }} onClick={() => abrir(s)}>
                      Pisos
                    </Button>
                    <Button
                      type="link"
                      size="small"
                      style={{ paddingInline: 4 }}
                      onClick={() =>
                        setSedeModal({
                          modo: 'editar',
                          id: s.id,
                          form: { nombre: s.nombre, direccion: s.direccion ?? '' },
                        })
                      }
                    >
                      Editar
                    </Button>
                    <Button type="link" size="small" style={{ paddingInline: 4 }} onClick={() => toggleActiva(s)}>
                      {s.activa ? 'Desactivar' : 'Activar'}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">{sel ? sel.nombre : 'Pisos y áreas'}</span>
            {sel ? (
              <Button size="small" onClick={() => setPisoModal({ modo: 'crear', form: { nombre: '', orden: pisos.length } })}>
                Agregar piso o área
              </Button>
            ) : null}
          </div>
          <div className="panel-body">
            {!sel ? (
              <div className="empty-panel">Selecciona una sede para administrar sus pisos.</div>
            ) : pisos.length === 0 ? (
              <div className="empty-panel">Esta sede no tiene pisos o áreas registradas.</div>
            ) : (
              <div className="data-list">
                {pisos.map((p) => (
                  <div className="data-row" key={p.id}>
                    <div className="data-main">
                      <p className="data-title">{p.nombre}</p>
                      <p className="data-sub">Orden {p.orden}</p>
                    </div>
                    <div className="sede-actions">
                      <Button
                        type="link"
                        size="small"
                        style={{ paddingInline: 4 }}
                        onClick={() => setPisoModal({ modo: 'editar', id: p.id, form: { nombre: p.nombre, orden: p.orden } })}
                      >
                        Editar
                      </Button>
                      <Popconfirm title="¿Borrar este piso o área?" okText="Borrar" cancelText="Cancelar" onConfirm={() => borrarPiso(p)}>
                        <Button type="link" size="small" danger style={{ paddingInline: 4 }}>
                          Borrar
                        </Button>
                      </Popconfirm>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      <Modal
        title={sedeModal?.modo === 'crear' ? 'Nueva sede' : 'Editar sede'}
        open={sedeModal !== null}
        onCancel={() => setSedeModal(null)}
        onOk={guardarSedeModal}
        okText="Guardar sede"
        cancelText="Cancelar"
        confirmLoading={busy}
      >
        {sedeModal && (
          <div className="form-grid">
            <div>
              <label className="field-label" htmlFor="sede-nombre">
                Nombre
              </label>
              <Input
                id="sede-nombre"
                value={sedeModal.form.nombre}
                onChange={(e) => setSedeModal({ ...sedeModal, form: { ...sedeModal.form, nombre: e.target.value } })}
                placeholder="Ej. Sede Centro"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="sede-direccion">
                Dirección
              </label>
              <Input
                id="sede-direccion"
                value={sedeModal.form.direccion}
                onChange={(e) => setSedeModal({ ...sedeModal, form: { ...sedeModal.form, direccion: e.target.value } })}
                placeholder="Dirección (opcional)"
              />
            </div>
          </div>
        )}
      </Modal>

      <Modal
        title={pisoModal?.modo === 'crear' ? 'Agregar piso o área' : 'Editar piso o área'}
        open={pisoModal !== null}
        onCancel={() => setPisoModal(null)}
        onOk={guardarPisoModal}
        okText="Guardar"
        cancelText="Cancelar"
        confirmLoading={busy}
      >
        {pisoModal && (
          <div className="form-grid cols-2">
            <div>
              <label className="field-label" htmlFor="piso-nombre">
                Nombre
              </label>
              <Input
                id="piso-nombre"
                value={pisoModal.form.nombre}
                onChange={(e) => setPisoModal({ ...pisoModal, form: { ...pisoModal.form, nombre: e.target.value } })}
                placeholder="Ej. Piso 1 o Entrada de vehículos"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="piso-orden">
                Orden
              </label>
              <Input
                id="piso-orden"
                type="number"
                value={pisoModal.form.orden}
                onChange={(e) => setPisoModal({ ...pisoModal, form: { ...pisoModal.form, orden: Number(e.target.value) } })}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
