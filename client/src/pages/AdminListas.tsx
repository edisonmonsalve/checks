import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Checkbox, Input, Modal, Select } from 'antd';
import { get, post, patch, ApiError } from '../api';
import { AdminTabs } from '../components/AdminTabs';
import { PageHeader } from '../components/PageHeader';
import type { Lista, ItemLista } from '../types';

interface ItemForm {
  area: string;
  texto: string;
  horario: string;
  descripcion: string;
  critico: boolean;
  foto_requerida: boolean;
}

interface Editor {
  idx: number | null;
  form: ItemForm;
}

const formVacio = (area: string): ItemForm => ({
  area,
  texto: '',
  horario: '',
  descripcion: '',
  critico: false,
  foto_requerida: false,
});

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

export function AdminListas() {
  const [listas, setListas] = useState<Lista[]>([]);
  const [sel, setSel] = useState<Lista | null>(null);
  const [items, setItems] = useState<ItemLista[]>([]);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [nombre, setNombre] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [replicar, setReplicar] = useState<string[]>([]);
  const areas = Array.from(new Set(items.map((i) => i.area.trim()).filter(Boolean)));

  const cargar = useCallback(async () => {
    try {
      const lista = await get<Lista[]>('/listas');
      setListas(lista);
      setSel((prev) => (prev ? (lista.find((l) => l.id === prev.id) ?? prev) : prev));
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
      setMsg('Lista creada.');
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

  function abrirEditor(idx: number) {
    const it = items[idx];
    setEditor({
      idx,
      form: {
        area: it.area,
        texto: it.texto,
        horario: it.horario ?? '',
        descripcion: it.descripcion ?? '',
        critico: !!it.critico,
        foto_requerida: !!it.foto_requerida,
      },
    });
    setReplicar([]);
  }

  function abrirNuevo() {
    setEditor({ idx: null, form: formVacio(areas[0] ?? 'General') });
    setReplicar([]);
  }

  function actualizarForm(patchForm: Partial<ItemForm>) {
    setEditor((prev) => (prev ? { ...prev, form: { ...prev.form, ...patchForm } } : prev));
  }

  function guardarItem() {
    if (!editor) return;
    const form = editor.form;
    if (!form.area.trim() || !form.texto.trim()) {
      setError('El área y el texto del ítem son obligatorios.');
      return;
    }
    const base = {
      area: form.area.trim(),
      texto: form.texto.trim(),
      horario: form.horario.trim() || null,
      descripcion: form.descripcion.trim() || null,
      critico: form.critico ? 1 : 0,
      foto_requerida: form.foto_requerida ? 1 : 0,
    };
    let next = [...items];
    if (editor.idx === null) {
      next.push({ id: -Date.now(), orden: next.length, ...base });
    } else {
      next[editor.idx] = { ...next[editor.idx], ...base };
    }
    const destinos = replicar.map((a) => a.trim()).filter((a) => a && a !== base.area);
    if (destinos.length) {
      next = [...next, ...destinos.map((area, k) => ({ id: -Date.now() - k - 1, orden: next.length + k, ...base, area }))];
      setMsg(`Ítem guardado y replicado en ${destinos.length} piso(s). Publica la versión para guardarlo.`);
    } else {
      setMsg('ítem actualizado. Publica la versión para guardarlo.');
    }
    setItems(next);
    setEditor(null);
    setReplicar([]);
    setError('');
  }

  function quitar(idx: number) {
    setItems(items.filter((_, j) => j !== idx));
    setMsg('ítem quitado del borrador. Publica la versión para guardarlo.');
  }

  return (
    <div className="page">
      <PageHeader
        eyebrow="Administración"
        title="Listas de chequeo"
        subtitle="Configura los ítems de cada proceso. Los cambios se publican como una versión nueva."
      />

      <AdminTabs />

      {error && <Alert type="error" showIcon title={error} closable onClose={() => setError('')} />}
      {msg && <Alert type="success" showIcon title={msg} closable onClose={() => setMsg('')} />}

      <div className="admin-split">
        <div className="stack-14">
          <section className="panel">
            <div className="panel-head">
              <span className="panel-title">Listas</span>
              <span className="panel-sub">{listas.length}</span>
            </div>
            <div className="panel-body">
              <div className="list-picker">
                {listas.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={sel?.id === l.id}
                    className={sel?.id === l.id ? 'list-card activa' : 'list-card'}
                    onClick={() => abrir(l)}
                  >
                    <span className="list-card-top">
                      <span className="list-card-name">{l.nombre}</span>
                      {!l.activa && <span className="pill neutral">Inactiva</span>}
                    </span>
                    <span className="muted">{l.items} ítems</span>
                    <span className="pill ok">Versión {l.version} vigente</span>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <span className="panel-title">Nueva lista</span>
            </div>
            <div className="panel-body">
              <label className="field-label" htmlFor="nl">
                Nombre de la lista
              </label>
              <Input id="nl" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Aseo por piso" />
              <div className="form-actions">
                <Button type="primary" onClick={crearLista} disabled={nombre.trim().length < 2}>
                  Crear lista
                </Button>
              </div>
            </div>
          </section>
        </div>

        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">{sel ? sel.nombre : 'Editor de ítems'}</span>
            {sel ? <span className="pill info">Borrador de la versión {(sel.version ?? 0) + 1}</span> : null}
          </div>

          {!sel ? (
            <div className="empty-panel">Selecciona una lista para editar sus ítems.</div>
          ) : (
            <>
              <div className="panel-actions">
                <Button type="primary" onClick={publicar}>
                  Publicar versión nueva
                </Button>
                <Button onClick={abrirNuevo}>Agregar ítem</Button>
                <Button onClick={() => toggleActiva(sel)}>{sel.activa ? 'Desactivar' : 'Activar'}</Button>
              </div>

              <div className="list-editor-head">
                <span>Área o piso</span>
                <span>Ítem</span>
                <span>Marcas</span>
                <span>Acciones</span>
              </div>

              {items.length === 0 ? (
                <div className="empty-panel">Esta lista no tiene ítems. Agrega el primero.</div>
              ) : (
                items.map((it, idx) => (
                  <div className="list-editor-row" key={`${it.id}-${idx}`}>
                    <div>
                      <span className="pill neutral">{it.area}</span>
                    </div>
                    <div className="list-item-main">
                      <strong>{it.texto}</strong>
                      <span className="muted">
                        {it.horario ? `Horario: ${it.horario} · ` : ''}
                        {it.descripcion || 'Sin descripción'}
                      </span>
                    </div>
                    <div className="list-item-flags">
                      {it.critico ? <span className="pill nc">Crítico</span> : null}
                      {it.foto_requerida ? <span className="pill info">Foto</span> : null}
                      {!it.critico && !it.foto_requerida ? <span className="muted">—</span> : null}
                    </div>
                    <div className="list-item-actions">
                      <Button size="small" onClick={() => abrirEditor(idx)}>
                        Editar
                      </Button>
                      <Button size="small" onClick={() => abrirEditor(idx)}>
                        Replicar
                      </Button>
                      <Button size="small" danger onClick={() => quitar(idx)}>
                        Quitar
                      </Button>
                    </div>
                  </div>
                ))
              )}

              <div className="panel-actions" style={{ borderBottom: 0, borderTop: '1px solid var(--fila)' }}>
                <span className="muted">
                  Al publicar se crea la versión {(sel.version ?? 0) + 1}. Los chequeos anteriores conservan su versión.
                </span>
              </div>
            </>
          )}
        </section>
      </div>

      <Modal
        title={editor?.idx === null ? 'Nuevo ítem' : 'Editar ítem'}
        open={editor !== null}
        onCancel={() => {
          setEditor(null);
          setReplicar([]);
        }}
        onOk={guardarItem}
        okText="Guardar ítem"
        cancelText="Cancelar"
        width={640}
      >
        {editor && (
          <div className="form-grid cols-2">
            <div>
              <label className="field-label" htmlFor="it-area">
                Área o piso
              </label>
              <Input
                id="it-area"
                value={editor.form.area}
                onChange={(e) => actualizarForm({ area: e.target.value })}
                placeholder="Ej. Piso 1"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="it-horario">
                Horario
              </label>
              <Input
                id="it-horario"
                value={editor.form.horario}
                onChange={(e) => actualizarForm({ horario: e.target.value })}
                placeholder="Ej. 06:00 - 07:00"
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="field-label" htmlFor="it-texto">
                Actividad / texto
              </label>
              <Input
                id="it-texto"
                value={editor.form.texto}
                onChange={(e) => actualizarForm({ texto: e.target.value })}
                placeholder="Describe el ítem a verificar"
              />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label className="field-label" htmlFor="it-desc">
                Descripción / instrucciones
              </label>
              <Input.TextArea
                id="it-desc"
                value={editor.form.descripcion}
                onChange={(e) => actualizarForm({ descripcion: e.target.value })}
                rows={3}
              />
            </div>
            <div>
              <span className="field-label">Marcas</span>
              <div className="stack">
                <Checkbox checked={editor.form.critico} onChange={(e) => actualizarForm({ critico: e.target.checked })}>
                  Crítico
                </Checkbox>
                <Checkbox checked={editor.form.foto_requerida} onChange={(e) => actualizarForm({ foto_requerida: e.target.checked })}>
                  Foto requerida
                </Checkbox>
              </div>
            </div>
            <div>
              <label className="field-label" htmlFor="it-replicar">
                Replicar en otros pisos
              </label>
              <Select
                id="it-replicar"
                mode="tags"
                value={replicar}
                onChange={setReplicar}
                options={areas.filter((a) => a !== editor.form.area).map((a) => ({ value: a, label: a }))}
                placeholder="Piso 2, Piso 3…"
                style={{ width: '100%' }}
                tokenSeparators={[',']}
              />
              <p className="field-hint">Crea una copia del ítem en cada piso elegido.</p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
