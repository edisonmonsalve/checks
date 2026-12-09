import { z } from 'zod';

const env = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().default(3000),
    DB_HOST: z.string().default('localhost'),
    DB_PORT: z.coerce.number().default(3306),
    DB_USER: z.string(),
    DB_PASSWORD: z.string().default(''), // MariaDB sin contraseña permitido en desarrollo
    DB_NAME: z.string().default('auditorias'),
    DB_TIMEZONE: z.string().default('-05:00'), // Colombia
    JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
    UPLOAD_DIR: z.string().default('./uploads'),
    // Retención de evidencias (política Ley 1581). La usa scripts/purgar-evidencias.mjs.
    RETENCION_DIAS: z.coerce.number().int().min(30).default(365),
    // Webhook opcional para avisos (RF-42). Sin URL, no se envían notificaciones.
    NOTIFICACION_WEBHOOK_URL: z.string().url().optional(),
    // Orígenes permitidos separados por coma. En producción no se admite "*".
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    // true solo si la API está detrás de un proxy de confianza (nginx, balanceador).
    TRUST_PROXY: z
      .string()
      .default('false')
      .transform((v) => v === 'true'),
  })
  .superRefine((e, ctx) => {
    const origenes = e.CORS_ORIGIN.split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    if (!origenes.length) {
      ctx.addIssue({ code: 'custom', path: ['CORS_ORIGIN'], message: 'CORS_ORIGIN no puede estar vacío' });
    }
    if (e.NODE_ENV === 'production' && origenes.includes('*')) {
      ctx.addIssue({ code: 'custom', path: ['CORS_ORIGIN'], message: 'CORS_ORIGIN no puede ser * en producción' });
    }
    if (e.NODE_ENV === 'production' && e.JWT_SECRET === 'cambia-esto-por-un-secreto-largo') {
      ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'Cambia el JWT_SECRET de ejemplo antes de producción' });
    }
  })
  .parse(process.env);

export default env;
