import { Router } from 'express';
import multer from 'multer';
import sharp from 'sharp';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import env from '../config.js';
import { log, q, run, tx } from '../db.js';
import { auth, type AuthUser, HttpError, id, me, sedesDe } from '../http.js';

const r = Router();
r.use(auth);

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
export const subirUna = upload.single('archivo');

/** Valida el tipo real por los primeros bytes, no por la extensión. */
function detectar(buf: Buffer): { mime: string; ext: string } | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png' };
  return null;
}

/**
 * Re-codifica la imagen: limita dimensiones y elimina metadatos (EXIF/GPS).
 * Sharp descarta metadatos por defecto; no se debe llamar withMetadata().
 */
async function normalizar(buffer: Buffer, t: { mime: string; ext: string }): Promise<{ buffer: Buffer; mime: string; ext: string }> {
  try {
    const base = sharp(buffer, { failOn: 'error', limitInputPixels: 40_000_000 }).rotate();
    const meta = await base.metadata();
    const lado = Math.max(meta.width ?? 0, meta.height ?? 0);
    const redimensionada = lado > 2048 ? base.resize({ width: 2048, height: 2048, fit: 'inside', withoutEnlargement: true }) : base;
    const out =
      t.mime === 'image/png'
        ? await redimensionada.png({ compressionLevel: 9 }).toBuffer()
        : await redimensionada.jpeg({ quality: 82, mozjpeg: true }).toBuffer();
    return { buffer: out, mime: t.mime, ext: t.ext };
  } catch {
    throw new HttpError(415, 'La imagen no se pudo procesar');
  }
}

export async function guardarArchivo(
  file: Express.Multer.File | undefined,
  userId: number,
  sedeId: number,
  dueno: { respuestaId?: number; acpmId?: number },
): Promise<number> {
  if (!file) throw new HttpError(400, 'Falta el archivo (campo "archivo")');
  const tipo = detectar(file.buffer);
  if (!tipo) throw new HttpError(415, 'Solo se aceptan imágenes JPG o PNG');
  const normal = await normalizar(file.buffer, tipo);
  const now = new Date();
  const ruta = path.join(
    String(sedeId),
    String(now.getFullYear()),
    String(now.getMonth() + 1).padStart(2, '0'),
    `${randomUUID()}.${normal.ext}`,
  );
  const abs = path.resolve(env.UPLOAD_DIR, ruta);
  await mkdir(path.dirname(abs), { recursive: true, mode: 0o700 });
  await writeFile(abs, normal.buffer, { mode: 0o600 });
  const sha = createHash('sha256').update(normal.buffer).digest('hex');
  try {
    return await tx(async (cx) => {
      const ins = await run(
        'INSERT INTO evidencias (respuesta_id, acpm_id, ruta, mime, tamano_bytes, sha256, subida_por) VALUES (?,?,?,?,?,?,?)',
        [dueno.respuestaId ?? null, dueno.acpmId ?? null, ruta, normal.mime, normal.buffer.length, sha, userId],
        cx,
      );
      await log(cx, userId, 'evidencia', ins.insertId, 'subir', {
        respuesta_id: dueno.respuestaId ?? null,
        acpm_id: dueno.acpmId ?? null,
        sha256: sha,
      });
      return ins.insertId;
    });
  } catch (e) {
    // Si falla la transacción, no dejar el archivo huérfano en disco.
    await unlink(abs).catch(() => {});
    throw e;
  }
}

r.post('/respuestas/:id/evidencias', subirUna, async (req, res) => {
  const u = me(req);
  const [x] = await q(
    `SELECT i.estado, i.responsable_id, i.sede_id FROM respuestas r JOIN inspecciones i ON i.id = r.inspeccion_id WHERE r.id = ?`,
    [id(req.params.id)],
  );
  if (!x) throw new HttpError(404, 'Respuesta no encontrada');
  if (x.responsable_id !== u.id || x.estado !== 'borrador') throw new HttpError(409, 'La inspección ya no se puede editar');
  const eid = await guardarArchivo(req.file, u.id, x.sede_id, { respuestaId: id(req.params.id) });
  res.status(201).json({ id: eid });
});

async function puedeVer(u: AuthUser, row: any) {
  if (u.rol === 'admin') return true;
  // RF-25: hace falta permiso sobre la sede.
  if (!((await sedesDe(u)) ?? []).includes(row.sede_id)) return false;
  if (u.rol === 'supervisor') return true;
  // operador: su chequeo, su acción, o una acción propia sobre la NC de origen.
  if (row.insp_resp === u.id || row.acpm_resp === u.id) return true;
  const [x] = await q(
    `SELECT 1 AS ok FROM acpm a JOIN no_conformidades n ON n.id = a.nc_id
      WHERE a.responsable_id = ? AND (n.respuesta_id <=> ? OR a.id <=> ?)`,
    [u.id, row.respuesta_id ?? null, row.acpm_id ?? null],
  );
  return !!x;
}

const SELECT_EV = `SELECT e.*, COALESCE(i.sede_id, n.sede_id) AS sede_id, i.responsable_id AS insp_resp, i.estado AS insp_estado, a.responsable_id AS acpm_resp, a.estado AS acpm_estado, n.estado AS nc_estado
    FROM evidencias e
LEFT JOIN respuestas r ON r.id = e.respuesta_id LEFT JOIN inspecciones i ON i.id = r.inspeccion_id
LEFT JOIN acpm a ON a.id = e.acpm_id LEFT JOIN no_conformidades n ON n.id = a.nc_id
   WHERE e.id = ?`;

r.get('/evidencias/:id', async (req, res) => {
  const [row] = await q(SELECT_EV, [id(req.params.id)]);
  if (!row || !(await puedeVer(me(req), row))) throw new HttpError(404, 'Evidencia no encontrada');
  const ext = row.mime === 'image/png' ? 'png' : 'jpg';
  res.type(row.mime);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', `inline; filename="evidencia-${row.id}.${ext}"`);
  res.sendFile(path.resolve(env.UPLOAD_DIR, row.ruta));
});

r.delete('/evidencias/:id', async (req, res) => {
  const u = me(req);
  const [row] = await q(SELECT_EV, [id(req.params.id)]);
  if (!row) throw new HttpError(404, 'Evidencia no encontrada');
  if (row.respuesta_id != null) {
    // RF-26: evidencia de respuesta, solo su responsable y mientras el chequeo es borrador.
    if (row.insp_resp !== u.id) throw new HttpError(404, 'Evidencia no encontrada');
    if (row.insp_estado !== 'borrador') throw new HttpError(409, 'Solo se borran evidencias de un borrador');
  } else {
    // evidencia de acción: solo el responsable y mientras la acción no está verificada ni la NC cerrada.
    if (row.acpm_resp !== u.id) throw new HttpError(404, 'Evidencia no encontrada');
    if (row.acpm_estado === 'verificada' || row.nc_estado === 'cerrada')
      throw new HttpError(409, 'No se puede borrar evidencia de una acción verificada');
  }
  await tx(async (cx) => {
    await run('DELETE FROM evidencias WHERE id = ?', [row.id], cx);
    await log(cx, u.id, 'evidencia', row.id, 'eliminar', { ruta: row.ruta });
  });
  await unlink(path.resolve(env.UPLOAD_DIR, row.ruta)).catch(() => {});
  res.json({ ok: true });
});

export default r;
