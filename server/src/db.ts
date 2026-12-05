import mysql, { type ResultSetHeader } from 'mysql2/promise';
import env from './config.js';

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  decimalNumbers: true,
  charset: 'utf8mb4',
  timezone: env.DB_TIMEZONE,
});

// Fecha/hora en la zona horaria de la sede (por defecto Colombia); también afecta CURDATE()/NOW() en SQL.
// Evento 'connection' del pool mysql2 entrega la conexión callback (no promise): usar forma callback.
pool.on('connection', (cx) => {
  (cx as any).query('SET time_zone = ?', [env.DB_TIMEZONE], (err: Error | null) => {
    if (err) console.error(`No se pudo aplicar DB_TIMEZONE=${env.DB_TIMEZONE}:`, err.message);
  });
});

type Cx = { query: (sql: string, params?: any[]) => Promise<any> };
const base = pool as unknown as Cx;

export async function q<T = any>(sql: string, params: any[] = [], cx: Cx = base): Promise<T[]> {
  const [rows] = await cx.query(sql, params);
  return rows as T[];
}

export async function run(sql: string, params: any[] = [], cx: Cx = base): Promise<ResultSetHeader> {
  const [res] = await cx.query(sql, params);
  return res as ResultSetHeader;
}

export async function tx<T>(fn: (cx: mysql.PoolConnection) => Promise<T>): Promise<T> {
  const cx = await pool.getConnection();
  try {
    await cx.beginTransaction();
    const out = await fn(cx);
    await cx.commit();
    return out;
  } catch (e) {
    await cx.rollback();
    throw e;
  } finally {
    cx.release();
  }
}

export async function log(cx: Cx | undefined, userId: number, entidad: string, entidadId: number, accion: string, detalle?: unknown) {
  await run(
    'INSERT INTO auditoria_log (user_id, entidad, entidad_id, accion, detalle) VALUES (?,?,?,?,?)',
    [userId, entidad, entidadId, accion, detalle ? JSON.stringify(detalle) : null],
    cx,
  );
}
