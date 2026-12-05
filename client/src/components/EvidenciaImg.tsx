import { useEffect, useState } from 'react';
import { descargarBlob } from '../api';

/** Miniatura autenticada: descarga la evidencia con el token y libera el blob al desmontar. */
export function EvidenciaImg({ id, alt }: { id: number; alt?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let activo = true;
    let objectUrl: string | null = null;
    setUrl(null);
    setError(false);
    descargarBlob(`/evidencias/${id}`)
      .then((blob) => {
        if (!activo) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (activo) setError(true);
      });
    return () => {
      activo = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  if (error) return <span className="muted">Foto #{id} no disponible</span>;
  if (!url) return <span className="evidencia-mini cargando" aria-label={`Cargando foto ${id}`} />;
  return (
    <a href={url} target="_blank" rel="noreferrer" title={`Abrir evidencia ${id}`}>
      <img className="evidencia-mini" src={url} alt={alt ?? `Evidencia ${id}`} />
    </a>
  );
}
