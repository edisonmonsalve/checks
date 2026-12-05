import { mkdir } from 'node:fs/promises';
import { app } from './app.js';
import env from './config.js';
import { pool } from './db.js';

await mkdir(env.UPLOAD_DIR, { recursive: true });

const server = app.listen(env.PORT, () => console.log(`API de auditorías en http://localhost:${env.PORT}`));

server.on('error', (err) => {
  console.error('No se pudo iniciar la API:', err);
  process.exit(1);
});

let cerrando = false;
async function cerrar(signal: string) {
  if (cerrando) return;
  cerrando = true;
  console.log(`Recibido ${signal}; cerrando la API…`);
  const forzar = setTimeout(() => {
    console.error('Cierre forzado tras 10 s');
    process.exit(1);
  }, 10_000);
  forzar.unref();
  server.close(async (err) => {
    if (err) console.error('Error al cerrar el servidor:', err);
    try {
      await pool.end();
    } catch (e) {
      console.error('Error al cerrar el pool:', e);
    }
    clearTimeout(forzar);
    process.exit(err ? 1 : 0);
  });
}

process.on('SIGTERM', () => void cerrar('SIGTERM'));
process.on('SIGINT', () => void cerrar('SIGINT'));
process.on('unhandledRejection', (reason) => {
  console.error('Promesa rechazada no manejada:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Excepción no capturada:', err);
  process.exit(1);
});
