// Purga de evidencias antiguas (política de retención, Ley 1581).
// Uso:
//   npm run purgar:evidencias                      # simulación con RETENCION_DIAS (365)
//   npm run purgar:evidencias -- --dias=730        # simulación con otro plazo
//   npm run purgar:evidencias -- --aplicar         # borra de verdad
//   npm run purgar:evidencias -- --aplicar --incluir-abiertas
//
// Por seguridad, no toca evidencias de NC o acciones aún abiertas salvo que se
// pase --incluir-abiertas. Los archivos se eliminan del disco tras borrar la fila.
import { access, unlink } from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';

const args = process.argv.slice(2);
const opt = (nombre, def) => {
  const pref = `--${nombre}=`;
  const found = args.find((a) => a.startsWith(pref));
  return found ? found.slice(pref.length) : def;
};
const aplicar = args.includes('--aplicar');
const incluirAbiertas = args.includes('--incluir-abiertas');
const dias = Number(opt('dias', process.env.RETENCION_DIAS ?? 365));
const uploadDir = path.resolve(process.env.UPLOAD_DIR ?? './uploads');

if (!Number.isFinite(dias) || dias < 30) {
  console.error('El plazo debe ser un número de días mayor o igual a 30.');
  process.exit(1);
}

const conn = await mysql.createConnection({
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'auditorias',
  charset: 'utf8mb4',
});

const [filas] = await conn.query(
  `SELECT e.id, e.ruta, e.tamano_bytes
     FROM evidencias e
     LEFT JOIN respuestas r ON r.id = e.respuesta_id
     LEFT JOIN no_conformidades n ON n.respuesta_id = e.respuesta_id
     LEFT JOIN acpm a ON a.id = e.acpm_id
     LEFT JOIN no_conformidades na ON na.id = a.nc_id
    WHERE e.subida_at < (NOW() - INTERVAL ? DAY)
      AND (? OR COALESCE(n.estado, na.estado) = 'cerrada' OR (n.id IS NULL AND na.id IS NULL))`,
  [dias, incluirAbiertas],
);

const bytes = filas.reduce((s, f) => s + Number(f.tamano_bytes ?? 0), 0);
const mb = (bytes / (1024 * 1024)).toFixed(2);

if (!filas.length) {
  console.log(`Sin evidencias de más de ${dias} días para purgar.`);
  await conn.end();
  process.exit(0);
}

console.log(`${aplicar ? 'Se eliminarán' : 'Se eliminarían'} ${filas.length} evidencia(s) (${mb} MB) de más de ${dias} días.`);
if (!incluirAbiertas) console.log('Se conservan las evidencias ligadas a NC o acciones abiertas.');

if (!aplicar) {
  console.log('Simulación: agrega --aplicar para ejecutar el borrado.');
  await conn.end();
  process.exit(0);
}

let borradas = 0;
let archivosFallidos = 0;
for (const f of filas) {
  const abs = path.resolve(uploadDir, f.ruta);
  // Solo borrar dentro de UPLOAD_DIR para evitar rutas maliciosas.
  if (!abs.startsWith(uploadDir + path.sep)) {
    console.warn(`Ruta fuera del directorio de cargas, se omite: ${f.ruta}`);
    archivosFallidos++;
    continue;
  }
  try {
    await access(abs); // falla si el archivo ya no está
    await unlink(abs);
  } catch {
    archivosFallidos++;
  }
  await conn.execute('DELETE FROM evidencias WHERE id = ?', [f.id]);
  borradas++;
}

// Registro de auditoría del proceso (usuario 0 = sistema).
await conn.execute(
  `INSERT INTO auditoria_log (user_id, entidad, entidad_id, accion, detalle)
   VALUES (0, 'evidencias', 0, 'purgar', ?)`,
  [JSON.stringify({ dias, borradas, archivos_fallidos: archivosFallidos, bytes, incluir_abiertas: incluirAbiertas })],
);

console.log(`Listo: ${borradas} evidencia(s) eliminadas. Archivos no encontrados: ${archivosFallidos}.`);
await conn.end();
