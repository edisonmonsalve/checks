import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Alert, Button, Input, Select, Spin } from 'antd';
import { ArrowLeftOutlined, CameraOutlined, DeleteOutlined, SaveOutlined } from '@ant-design/icons';
import { get, put, del, subirArchivo, ApiError } from '../api';
import { EvidenciaImg } from '../components/EvidenciaImg';
import { PageHeader } from '../components/PageHeader';
import type { Inspeccion, ItemInspeccion, AccionTomada } from '../types';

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
  const [insp, setInsp] = useState<Inspeccion | null>(null);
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
      setInsp(d);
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

  if (!item && !error) {
    return (
      <div className="page">
        <div className="empty-panel">
          <Spin size="large" />
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="page">
        <PageHeader eyebrow={`Chequeo N.º ${id}`} title="No cumple" />
        <Alert type="error" showIcon title={error || 'No se pudo cargar el ítem'} />
        <Button icon={<ArrowLeftOutlined />} onClick={() => nav(`/inspecciones/${id}`)}>
          Volver al chequeo
        </Button>
      </div>
    );
  }

  const puedeGuardar = !!observacion.trim() && !!accionTomada;

  return (
    <div className="page">
      <PageHeader
        eyebrow={`${insp?.lista ?? 'Chequeo'} · ${item.area}`}
        title="No cumple"
        subtitle={insp ? `${insp.sede ?? ''} · Chequeo N.º ${insp.id}` : undefined}
      />

      {error && <Alert type="error" showIcon title={error} closable onClose={() => setError('')} />}

      <section className="surface">
        <div className="item-tags">
          {item.critico ? <span className="pill nc">Crítico</span> : null}
          <span className="pill neutral">{item.area}</span>
        </div>
        <h2 className="item-text">{item.texto}</h2>
        {item.horario && (
          <p className="item-meta">
            <strong>Horario:</strong> {item.horario}
          </p>
        )}
        {item.descripcion && <p className="item-desc">{item.descripcion}</p>}
      </section>

      <section className="panel">
        <div className="panel-head">
          <span className="panel-title">Detalle de la novedad</span>
        </div>
        <div className="panel-body">
          <div className="form-grid cols-2">
            <div>
              <label className="field-label" htmlFor="area-oficina">
                Área / oficina (opcional)
              </label>
              <Input
                id="area-oficina"
                value={areaOficina}
                onChange={(e) => setAreaOficina(e.target.value)}
                placeholder="Ej. Oficina contabilidad"
              />
            </div>
            <div>
              <label className="field-label" htmlFor="responsable-area">
                Responsable del área (opcional)
              </label>
              <Input
                id="responsable-area"
                value={responsableArea}
                onChange={(e) => setResponsableArea(e.target.value)}
                placeholder="Nombre del responsable"
              />
            </div>
          </div>

          <div style={{ marginTop: 14 }}>
            <label className="field-label" htmlFor="accion">
              Acción tomada *
            </label>
            <Select
              id="accion"
              value={accionTomada}
              onChange={setAccionTomada}
              placeholder="Selecciona una acción"
              options={acciones}
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ marginTop: 14 }}>
            <label className="field-label" htmlFor="obs">
              Descripción de la novedad *
            </label>
            <Input.TextArea
              id="obs"
              value={observacion}
              maxLength={1000}
              showCount
              rows={4}
              onChange={(e) => setObservacion(e.target.value)}
              placeholder="Describe lo que falla, dónde está y qué se observó"
            />
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <span className="panel-title">Evidencia fotográfica</span>
          <span className="panel-sub">{evidencias.length} foto(s)</span>
        </div>
        <div className="panel-body">
          <p className="muted" style={{ marginTop: 0 }}>
            Toma una foto o selecciona una imagen (JPG/PNG, máx. 5 MB). Se exige al menos una para finalizar.
          </p>
          {evidencias.length === 0 && (
            <Alert type="warning" showIcon title="Falta evidencia: agrega al menos una foto antes de finalizar el chequeo." />
          )}
          <input
            ref={fileRef}
            id="foto"
            type="file"
            accept="image/jpeg,image/png"
            disabled={busy}
            onChange={(e) => onFoto(e.target.files?.[0])}
            style={{ display: 'none' }}
          />
          <div className="photo-grid">
            {evidencias.map((e) => (
              <div className="photo-tile" key={e}>
                <EvidenciaImg id={e} />
                <button type="button" className="photo-del" onClick={() => borrar(e)} aria-label={`Borrar evidencia ${e}`}>
                  <DeleteOutlined />
                </button>
              </div>
            ))}
            <button type="button" className="photo-add" onClick={() => fileRef.current?.click()} disabled={busy}>
              <CameraOutlined />
              <span>Agregar foto</span>
            </button>
          </div>
        </div>
      </section>

      <div className="form-actions">
        <Button type="primary" size="large" icon={<SaveOutlined />} onClick={guardar} loading={busy} disabled={!puedeGuardar}>
          Guardar y volver
        </Button>
        <Button size="large" icon={<ArrowLeftOutlined />} onClick={() => nav(`/inspecciones/${id}`)}>
          Volver al chequeo
        </Button>
      </div>
    </div>
  );
}
