import { mkdir } from 'node:fs/promises';
import { app } from './app.js';
import env from './config.js';

await mkdir(env.UPLOAD_DIR, { recursive: true });
app.listen(env.PORT, () => console.log(`API de auditorías en http://localhost:${env.PORT}`));
