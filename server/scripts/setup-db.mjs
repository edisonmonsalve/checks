// Aplica db/schema.sql sin necesitar cliente mariadb en el runner. Uso en CI/setup.
import { readFileSync } from 'node:fs';
import mysql from 'mysql2/promise';

const conn = await mysql.createConnection({
  host: process.env.DB_HOST ?? '127.0.0.1',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'auditorias',
  charset: 'utf8mb4',
  multipleStatements: true,
  timezone: process.env.DB_TIMEZONE ?? '-05:00',
});

const sql = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8').replace(/^\uFEFF/, '');
await conn.query(sql);
await conn.end();
console.log('Esquema aplicado en', process.env.DB_NAME ?? 'auditorias');
