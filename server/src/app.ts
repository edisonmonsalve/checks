import express from 'express';
import { errorHandler, HttpError } from './http.js';
import authRouter from './modules/auth.js';
import usuarios from './modules/usuarios.js';
import sedes from './modules/sedes.js';
import listas from './modules/listas.js';
import inspecciones from './modules/inspecciones.js';
import evidencias from './modules/evidencias.js';
import noConformidades from './modules/noconformidades.js';
import reportes from './modules/reportes.js';

export const app = express();
app.use(express.json({ limit: '1mb' }));

// CORS para el frontend (client/). Origen configurable; por defecto permisivo en desarrollo.
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*';
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', CORS_ORIGIN);
  res.header('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') { res.sendStatus(204); return; }
  next();
});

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
