import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import env from './config.js';
import { asignarRequestId, errorHandler, HttpError } from './http.js';
import authRouter from './modules/auth.js';
import usuarios from './modules/usuarios.js';
import sedes from './modules/sedes.js';
import listas from './modules/listas.js';
import inspecciones from './modules/inspecciones.js';
import evidencias from './modules/evidencias.js';
import noConformidades from './modules/noconformidades.js';
import reportes from './modules/reportes.js';

export const app = express();

// Identificador de correlación en todas las respuestas (logs y soporte).
app.use(asignarRequestId);

// Cabeceras de seguridad y ocultar la tecnología del servidor.
app.disable('x-powered-by');
app.set('trust proxy', env.TRUST_PROXY);
app.use(
  helmet({
    // La API sirve JSON e imágenes; el frontend se sirve aparte.
    crossOriginResourcePolicy: { policy: 'same-site' },
  }),
);

// CORS con allowlist configurable. En producción CORS_ORIGIN no puede ser "*" (config.ts).
const ORIGENES = env.CORS_ORIGIN.split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const permiteTodos = ORIGENES.includes('*');
  const permitido = !origin || permiteTodos || ORIGENES.includes(origin);
  if (origin && permitido) {
    res.header('Access-Control-Allow-Origin', permiteTodos ? '*' : origin);
    res.header('Vary', 'Origin');
    res.header('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Request-Id');
    res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.header('Access-Control-Expose-Headers', 'x-request-id');
    res.header('Access-Control-Max-Age', '600');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(permitido ? 204 : 403);
    return;
  }
  next();
});

app.use(express.json({ limit: '1mb', strict: true }));

// Límite general por IP para contener scraping y abuso (el login tiene el suyo).
app.use(
  '/api',
  rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: (req) => req.path === '/health',
    handler: (_req, res) => {
      res.status(429).json({ error: 'Demasiadas peticiones; intenta más tarde' });
    },
  }),
);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});
app.use('/api/auth', authRouter);
app.use('/api/usuarios', usuarios);
app.use('/api/sedes', sedes);
app.use('/api/listas', listas);
app.use('/api/inspecciones', inspecciones);
app.use('/api', evidencias);
app.use('/api', noConformidades);
app.use('/api/reportes', reportes);

app.use((_req, _res, next) => next(new HttpError(404, 'Ruta no encontrada')));
app.use(errorHandler);
