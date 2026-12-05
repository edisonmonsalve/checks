import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { get, put, del, subirArchivo, ApiError } from '../api';
import { EvidenciaImg } from '../components/EvidenciaImg';
import type { Inspeccion, ItemInspeccion } from '../types';

export function NoCumpleEvidencia() {
  const { id, itemId } = useParams();
  const nav = useNavigate();
  const [item, setItem] = useState<ItemInspeccion | null>(null);
  const [observacion, setObservacion] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [evidencias, setEvidencias] = useState<number[]>([]);

  const cargar = useCallback(async () => {
    try {
      const d = await get<Inspeccion>(`/inspecciones/${id}`);
      const it = (d.items ?? []).find((x) => x.item_id === Number(itemId)) ?? null;
      setItem(it);
      setObservacion(it?.observacion ?? '');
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
    // RN-03: todo «No cumple» lleva observación.
    await put(`/inspecciones/${id}/respuestas/${item.item_id}`, { resultado: 'NC', observacion });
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
      await subirArchivo(`/respuestas/${rid}/evidencias`, file, file.name || 'foto.png'); // RF-22 cámara o galería
      await cargar();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo subir la foto');
    } finally {
      setBusy(false);
    }
  }

  async function borrar(evid: number) {
    try {
      await del(`/evidencias/${evid}`);
      await cargar();
    } catch (e) {
      // RF-26 solo en borrador
      setError(e instanceof ApiError ? e.message : 'No se pudo borrar');
    }
  }

  async function guardar() {
    setBusy(true);
    setError('');
    try {
      await guardarObs();
      nav(`/inspecciones/${id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo guardar');
    } finally {
      setBusy(false);
    }
  }

  if (!item) return <div className="cargando">Cargando…</div>;

  return (
    <div>
      <h1>No cumple y evidencia</h1>
      <div className="card">
        <p className="muted">
          {item.area}
          {item.critico ? ' · Crítico' : ''}
        </p>
        <div style={{ marginBottom: 8 }}>{item.texto}</div>

        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}

        <label htmlFor="obs">Observación (obligatoria)</label>
        <textarea
          id="obs"
          value={observacion}
          maxLength={1000}
          onChange={(e) => setObservacion(e.target.value)}
          placeholder="Describe lo que falla…"
        />

        <label htmlFor="foto">Foto de evidencia (cámara o galería)</label>
        {/* RF-22; RF-23 JPG/PNG ≤5MB validado en servidor; capture abre la cámara. */}
        <input
          id="foto"
          type="file"
          accept="image/jpeg,image/png"
          capture="environment"
          disabled={busy}
          onChange={(e) => onFoto(e.target.files?.[0])}
        />

        <div className="muted" style={{ marginTop: 8 }}>
          {evidencias.length} evidencia(s). Se exige al menos una foto para finalizar.
        </div>

        <div className="acciones">
          <button className="btn" disabled={busy || !observacion.trim()} onClick={guardar}>
            Guardar
          </button>
          <button className="btn outline" onClick={() => nav(`/inspecciones/${id}`)}>
            Volver
          </button>
        </div>
      </div>

      {evidencias.length > 0 && (
        <section className="card">
          <h3>Evidencias</h3>
          <ul className="lista">
            {evidencias.map((e) => (
              <li key={e} className="card">
                <div className="galeria-evidencias">
                  <EvidenciaImg id={e} />
                </div>
                <div className="acciones">
                  <span className="muted">Evidencia #{e}</span>
                  <button className="btn outline sm" onClick={() => borrar(e)}>
                    Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
