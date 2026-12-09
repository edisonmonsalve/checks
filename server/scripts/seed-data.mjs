import { readFileSync } from 'node:fs';
import mysql from 'mysql2/promise';

const sql = readFileSync(new URL('../db/seed_cierre_sede.sql', import.meta.url), 'utf8').replace(/^\uFEFF/, '');
const c = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  multipleStatements: true,
});
await c.query(sql);
await c.end();
console.log('Datos de cierre de sede / servicios generales cargados.');
