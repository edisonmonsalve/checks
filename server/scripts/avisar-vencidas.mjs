// Aviso de acciones ACPM vencidas (RF-42).
// Uso: npm run avisar:vencidas
// Requiere NOTIFICACION_WEBHOOK_URL; si no está definido, solo lista en consola.
import mysql from 'mysql2/promise';

const url = process.env.NOTIFICACION_WEBHOOK_URL;
const conn = await mysql.createConnection({
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'auditorias',
  charset: 'utf8mb4',
  timezone: process.env.DB_TIMEZONE ?? '-05:00',
});

const [filas] = await conn.query(`
  SELECT a.id, a.fecha_limite, a.estado, u.nombre AS responsable, s.nombre AS sede, n.critica
    FROM acpm a
    JOIN no_conformidades n ON n.id = a.nc_id
    JOIN sedes s ON s.id = n.sede_id
    JOIN users u ON u.id = a.responsable_id
   WHERE a.estado <> 'verificada' AND a.fecha_limite < CURDATE()
   ORDER BY a.fecha_limite, a.id
`);

if (!filas.length) {
  console.log('Sin acciones vencidas.');
  await conn.end();
  process.exit(0);
}

console.log(`${filas.length} acción(es) vencida(s):`);
for (const f of filas) {
  console.log(`- #${f.id} ${f.fecha_limite} · ${f.sede} · ${f.responsable}${f.critica ? ' · NC crítica' : ''}`);
}

if (!url) {
  console.log('NOTIFICACION_WEBHOOK_URL no está definido: no se envía aviso.');
  await conn.end();
  process.exit(0);
}

try {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      evento: 'accion_vencida',
      total: filas.length,
      acciones: filas.map((f) => ({
        id: f.id,
        fecha_limite: f.fecha_limite,
        sede: f.sede,
        responsable: f.responsable,
        critica: !!f.critica,
      })),
      fecha: new Date().toISOString(),
    }),
    signal: AbortSignal.timeout(5000),
  });
  console.log(r.ok ? `Aviso enviado (HTTP ${r.status}).` : `El webhook respondió HTTP ${r.status}.`);
} catch (e) {
  console.error(`No se pudo enviar el aviso: ${e.message}`);
  process.exitCode = 1;
}
await conn.end();
