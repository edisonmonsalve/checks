// Aplica las migraciones SQL pendientes y registra su checksum en schema_migrations.
// Uso:
//   npm run migrate                # aplica pendientes (en BD vacía aplica schema.sql y marca baseline)
//   npm run migrate -- --dry-run   # muestra qué haría
//   npm run migrate -- --baseline  # marca todas como aplicadas (esquema recién creado)
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const baseline = args.has('--baseline');
const dir = fileURLToPath(new URL('../db/migrations', import.meta.url));
const schemaPath = fileURLToPath(new URL('../db/schema.sql', import.meta.url));
const dbName = process.env.DB_NAME ?? 'auditorias';

// Hash estable: ignora BOM y normaliza finales de línea (CRLF -> LF) para que
// el checksum no dependa del sistema operativo.
const hashSql = (sql) =>
  createHash('sha256')
    .update(sql.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n'))
    .digest('hex');
const leerSql = async (path) => (await readFile(path, 'utf8')).replace(/^\uFEFF/, '');

const conn = await mysql.createConnection({
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  charset: 'utf8mb4',
  multipleStatements: true,
  timezone: process.env.DB_TIMEZONE ?? '-05:00',
});

await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName.replace(/`/g, '``')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
await conn.query(`USE \`${dbName.replace(/`/g, '``')}\``);

const [tablas] = await conn.query('SHOW TABLES');
const bdVacia = tablas.length === 0;
const archivos = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();

if (bdVacia) {
  if (dryRun) {
    console.log(`→ Base "${dbName}" vacía: se aplicaría db/schema.sql y se marcarían ${archivos.length} migración(es) como baseline.`);
    await conn.end();
    process.exit(0);
  }
  const schema = await leerSql(schemaPath);
  console.log(`→ Base "${dbName}" vacía: aplicando db/schema.sql…`);
  await conn.query(schema);
  for (const nombre of archivos) {
    const sql = await leerSql(join(dir, nombre));
    await conn.query('INSERT IGNORE INTO schema_migrations (nombre, sha256) VALUES (?, ?)', [nombre, hashSql(sql)]);
  }
  await conn.end();
  console.log(`Esquema aplicado. ${archivos.length} migración(es) marcadas como baseline.`);
  process.exit(0);
}

await conn.query(`
  CREATE TABLE IF NOT EXISTS schema_migrations (
    nombre     VARCHAR(255) NOT NULL PRIMARY KEY,
    sha256     CHAR(64) NOT NULL,
    aplicada_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
`);

const [filas] = await conn.query('SELECT nombre, sha256 FROM schema_migrations');
const aplicadas = new Map(filas.map((f) => [f.nombre, f.sha256]));

let pendientes = 0;
let fallos = 0;

for (const nombre of archivos) {
  const sql = await leerSql(join(dir, nombre));
  const sha256 = hashSql(sql);
  const previa = aplicadas.get(nombre);

  if (previa) {
    if (previa !== sha256) {
      console.error(`✗ ${nombre}: el archivo cambió después de aplicarse (checksum distinto). Crea una migración nueva.`);
      fallos++;
    } else {
      console.log(`✓ ${nombre}: ya aplicada`);
    }
    continue;
  }

  pendientes++;
  if (dryRun) {
    console.log(`→ ${nombre}: pendiente`);
    continue;
  }

  if (baseline) {
    console.log(`• ${nombre}: marcada como aplicada (baseline)`);
  } else {
    console.log(`→ ${nombre}: aplicando…`);
    try {
      await conn.query(sql);
    } catch (e) {
      console.error(`✗ ${nombre}: ${e.message}`);
      fallos++;
      break;
    }
  }
  await conn.query('INSERT INTO schema_migrations (nombre, sha256) VALUES (?, ?)', [nombre, sha256]);
}

await conn.end();
if (fallos) {
  console.error(`${fallos} migración(es) con error.`);
  process.exitCode = 1;
} else {
  console.log(`${pendientes} migración(es) pendiente(s) procesada(s).`);
}
