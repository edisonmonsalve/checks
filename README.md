# Auditorías e inspecciones

Monorepo: **`server/`** API REST + **`client/`** frontend web móvil primero (React + Vite + PWA). Ver [client/README.md](client/README.md).

## Servidor de auditorías e inspecciones

API REST para listas de chequeo configurables, evidencias con foto, no conformidades y planes de acción (ACPM).
Stack: Node 20+, Express 5, TypeScript, Zod, mysql2 y MariaDB.

## Puesta en marcha

```bash
npm install
cp .env.example .env            # edita las claves y el secreto JWT
mariadb -e "CREATE DATABASE auditorias CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
            CREATE USER 'auditorias'@'localhost' IDENTIFIED BY 'cambia-esto';
            GRANT ALL ON auditorias.* TO 'auditorias'@'localhost';"
mariadb auditorias < db/schema.sql
npm run seed                    # administrador, Sede Centro y las 3 listas de ejemplo
npm run dev                     # http://localhost:3000/api/health
```

Prueba del flujo completo (con la API encendida):

```bash
BASE=http://localhost:3000 ADMIN=admin@discol.com PASS=<tu clave> node scripts/smoke.mjs
```

Otros comandos: `npm run typecheck`, `npm test`, `npm run build` y `npm start`.

## Estructura

```
db/schema.sql                  Esquema completo (users, sedes, listas versionadas, inspecciones, NC, ACPM, evidencias, log)
src/config.ts                  Variables de entorno validadas con Zod
src/db.ts                      Pool, helpers q/run, transacciones y registro de auditoría
src/http.ts                    JWT, roles, alcance por sede y manejo de errores
src/modules/                   auth · usuarios · sedes · listas · inspecciones · evidencias · noconformidades · reportes
src/seed.ts                    Datos iniciales
scripts/smoke.mjs              Prueba de humo del flujo de punta a punta
```

## Endpoints (prefijo `/api`)

| Módulo | Rutas |
|---|---|
| Auth | `POST /auth/login` · `GET /auth/me` |
| Usuarios (admin) | `GET/POST /usuarios` · `PATCH /usuarios/:id` |
| Sedes | `GET /sedes` · `POST/PATCH /sedes` (admin) · `GET/POST /sedes/:id/pisos` |
| Listas | `GET /listas` · `GET /listas/:id/vigente` · `POST /listas` · `POST /listas/:id/versiones` (admin) |
| Inspecciones | `POST /inspecciones` · `GET /inspecciones` · `GET /inspecciones/:id` · `PUT /inspecciones/:id/respuestas/:itemId` · `POST /inspecciones/:id/finalizar` · `POST /inspecciones/:id/anular` |
| Evidencias | `POST /respuestas/:id/evidencias` (campo `archivo`) · `GET/DELETE /evidencias/:id` |
| NC y ACPM | `GET /no-conformidades` · `GET /no-conformidades/resumen` · `GET /no-conformidades/:id` · `POST /no-conformidades/:id/acpm` · `PATCH /acpm/:id` · `POST /acpm/:id/evidencias` · `POST /acpm/:id/verificar` |
| Reportes (supervisor, admin) | `GET /reportes/cumplimiento?agrupar=sede\|piso\|responsable\|lista` · `/reportes/no-conformidades` · `/reportes/reincidencias` |

Todas las rutas, salvo `login` y `health`, piden `Authorization: Bearer <token>`.

## Reglas que ya cumple

- Una inspección por sede, lista, fecha y responsable; volver a iniciarla devuelve el borrador existente.
- Finalizar exige todos los ítems respondidos; cada «No cumple» exige observación y al menos una foto.
- Una inspección finalizada no se edita; solo se anula (supervisor o admin) con motivo.
- Cada «No cumple» crea una no conformidad; la NC se cierra cuando todas sus acciones están verificadas.
- Quien ejecuta una acción no puede verificarla (se valida en el servicio y con un `CHECK` en la base).
- Las fotos se validan por su contenido (JPG o PNG, máximo 5 MB), se guardan en disco y solo se sirven con permisos.
- Las listas son versionadas: cada inspección conserva la versión con la que se hizo.

## Reglas que ya cumple (continuación)

- La sesión se revalida contra la base en cada petición: un usuario desactivado o con rol cambiado pierde el acceso de inmediato (no espera los 12 h del JWT).
- Límite de intentos de ingreso (5 fallos por correo+IP en 15 min → 429).
- Quien marca una acción como ejecutada es solo el responsable, y se exige evidencia antes de «ejecutada»; quien verifica es distinto del responsable y de quien ejecutó (`ejecutada_por`, servicio + `CHECK chk_verificador`).
- Al anular un chequeo se cierran todas sus NC no cerradas y se congelan sus acciones; no se pueden crear acciones ni cambiar estado en una NC cerrada.
- Registro de auditoría (`auditoria_log`) también de: crear inspección, crear NC, publicar versión, cambiar estado de acción, editar lista, subir evidencia y eliminar evidencia. Nada se borra en silencio.
- La evidencia se descarga con sesión **y permiso sobre la sede**; operador ve la suya, su acción o una acción propia sobre la NC de origen.
- Fechas/horas en zona horaria de la sede, por defecto Colombia (`DB_TIMEZONE=-05:00`, `TZ`).
- Pisos editables/reordenables/borrables; listas desactivables; usuario editable (incl. email) sin auto-desactivarse ni quitarse el rol de admin.
- `npm run typecheck`, `npm run build`, `npm test`, prueba de humo en CI (`.github/workflows/ci.yml`) contra MariaDB real.
- Respaldo diario `db/backup.sh` (dump + fotos, rotación 14 días).

## Antes de producción

- Pon un `JWT_SECRET` largo y aleatorio y HTTPS obligatorio (el límite de intentos es in-memory por instancia; con varias instancias usa un store compartido o proxy).
- Para varias instancias o para respaldos, mueve `UPLOAD_DIR` a almacenamiento en la nube y ejecuta `db/backup.sh` en cron; prueba la restauración.
- Privacidad de fotos (pueden mostrar personas): define retención y aviso al personal; revisa la Ley 1581 de 2012 con el área jurídica (RNF-04).
- Para bases ya creadas, aplica `db/migrations/20261204_revisiones.sql`.
- Si lo integras a `fullstack-template`, reutiliza su conexión y su tabla de usuarios: cambia `src/db.ts` y las consultas a `users`.
