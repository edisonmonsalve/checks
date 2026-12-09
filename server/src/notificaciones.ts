import env from './config.js';

export interface EventoNotificacion {
  evento: 'nc_critica' | 'accion_vencida' | 'prueba';
  [clave: string]: unknown;
}

/**
 * Envía un aviso a un webhook genérico (Teams, Slack, n8n, etc.).
 * Sin NOTIFICACION_WEBHOOK_URL no hace nada: la app funciona igual.
 * Nunca lanza: un fallo de red no debe tumbar la operación.
 */
export async function notificar(payload: EventoNotificacion): Promise<boolean> {
  const url = env.NOTIFICACION_WEBHOOK_URL;
  if (!url) return false;
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...payload, fecha: new Date().toISOString() }),
      signal: AbortSignal.timeout(5000),
    });
    if (!r.ok) {
      console.error(`Webhook ${payload.evento}: HTTP ${r.status}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`Webhook ${payload.evento}: ${(e as Error).message}`);
    return false;
  }
}
