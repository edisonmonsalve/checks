import { afterAll, describe, expect, it } from 'vitest';
import { pool } from './db.js';

/**
 * Pruebas de integración de reglas de negocio que viven en la base de datos.
 * Se ejecutan solo con DB_INTEGRATION=1 y una base con el esquema aplicado
 * (CI lo hace después de scripts/setup-db.mjs). Cada prueba usa una transacción
 * y termina con ROLLBACK para no dejar datos.
 */
const activo = process.env.DB_INTEGRATION === '1';

describe.skipIf(!activo)('reglas de negocio en MariaDB', () => {
  afterAll(async () => {
    await pool.end();
  });

  it('impide dos versiones vigentes para la misma lista (RNF-10)', async () => {
    const cx = await pool.getConnection();
    try {
      await cx.beginTransaction();
      const [listas] = await cx.query<any[]>('SELECT lista_id FROM lista_versiones WHERE vigente = 1 LIMIT 1');
      expect(listas.length).toBe(1);
      const listaId = listas[0].lista_id;
      const [users] = await cx.query<any[]>('SELECT id FROM users ORDER BY id LIMIT 1');
      expect(users.length).toBe(1);
      const [max] = await cx.query<any[]>('SELECT COALESCE(MAX(version), 0) AS v FROM lista_versiones WHERE lista_id = ?', [listaId]);

      await expect(
        cx.query('INSERT INTO lista_versiones (lista_id, version, vigente, publicada_por) VALUES (?,?,?,?)', [
          listaId,
          max[0].v + 1,
          1,
          users[0].id,
        ]),
      ).rejects.toThrow(/duplicate|uq|vigente/i);
    } finally {
      await cx.rollback();
      cx.release();
    }
  });

  it('impide que quien verifica sea el responsable o quien ejecutó (RN-06/RN-08)', async () => {
    const cx = await pool.getConnection();
    try {
      await cx.beginTransaction();
      const [sedes] = await cx.query<any[]>('SELECT id FROM sedes ORDER BY id LIMIT 1');
      const [listas] = await cx.query<any[]>('SELECT id FROM listas ORDER BY id LIMIT 1');
      const [users] = await cx.query<any[]>('SELECT id FROM users ORDER BY id LIMIT 1');
      expect(sedes.length && listas.length && users.length).toBeTruthy();
      const sedeId = sedes[0].id;
      const listaId = listas[0].id;
      const userId = users[0].id;

      const [version] = await cx.query<any>('SELECT COALESCE(MAX(version), 0) + 1 AS v FROM lista_versiones WHERE lista_id = ?', [listaId]);
      const [insVersion] = await cx.query<any>('INSERT INTO lista_versiones (lista_id, version, vigente, publicada_por) VALUES (?,?,0,?)', [
        listaId,
        version[0].v,
        userId,
      ]);
      const [item] = await cx.query<any>(
        "INSERT INTO lista_items (version_id, area, texto, critico, foto_requerida) VALUES (?, 'Prueba', 'Ítem de integración', 0, 0)",
        [insVersion.insertId],
      );
      const [insp] = await cx.query<any>(
        "INSERT INTO inspecciones (sede_id, lista_id, version_id, responsable_id, fecha) VALUES (?,?,?,?, '2099-12-31')",
        [sedeId, listaId, insVersion.insertId, userId],
      );
      const [resp] = await cx.query<any>("INSERT INTO respuestas (inspeccion_id, item_id, resultado) VALUES (?,?, 'NC')", [
        insp.insertId,
        item.insertId,
      ]);
      const [nc] = await cx.query<any>('INSERT INTO no_conformidades (respuesta_id, sede_id, critica) VALUES (?,?,1)', [
        resp.insertId,
        sedeId,
      ]);
      const [acpm] = await cx.query<any>(
        "INSERT INTO acpm (nc_id, tipo, causa_raiz, accion, responsable_id, fecha_limite, ejecutada_por) VALUES (?, 'correctiva', 'Causa', 'Acción', ?, '2099-12-31', ?)",
        [nc.insertId, userId, userId],
      );

      await expect(cx.query('UPDATE acpm SET verificada_por = ? WHERE id = ?', [userId, acpm.insertId])).rejects.toThrow(
        /check|constraint|verificador/i,
      );
    } finally {
      await cx.rollback();
      cx.release();
    }
  });

  it('exige exactamente un dueño en cada evidencia (RNF-10)', async () => {
    const cx = await pool.getConnection();
    try {
      await cx.beginTransaction();
      const [users] = await cx.query<any[]>('SELECT id FROM users ORDER BY id LIMIT 1');
      const base = ['sin-dueno.jpg', 'image/jpeg', 10, 'a'.repeat(64), users[0].id];
      await expect(
        cx.query('INSERT INTO evidencias (ruta, mime, tamano_bytes, sha256, subida_por) VALUES (?,?,?,?,?)', base),
      ).rejects.toThrow(/check|constraint|chk_dueno/i);
    } finally {
      await cx.rollback();
      cx.release();
    }
  });
});
