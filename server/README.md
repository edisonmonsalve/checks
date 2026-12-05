# Servidor · API de auditorías

API REST en **Express 5 + TypeScript** con **MariaDB** (`mysql2`), validación **Zod**, autenticación **JWT** y almacenamiento local de evidencias. El frontend vive en `../client` y consume `/api` como proxy.

## Requisitos

- Node.js **20.19+** (recomendado 22/24, ver `.nvmrc` en la raíz).
- MariaDB **10.5+**.
- Variables de entorno: copia `.env.example` a `.env` y ajusta `DB_*`, `JWT_SECRET` (≥32 caracteres) y `ADMIN_*`.

## Puesta en marcha

```bash
npm ci
cp .env.example .env
npm run migrate   # crea la BD si falta; si está vacía aplica schema.sql y marca migraciones
npm run seed      # admin + Sede Centro + 3 listas (requiere ADMIN_EMAIL/ADMIN_PASSWORD)
npm run dev       # http://localhost:3000/api/health
```

Comandos de migración:

```bash
npm run migrate                # instala/aplica lo pendiente
npm run migrate -- --dry-run   # muestra qué haría
npm run migrate -- --baseline  # marca migraciones como aplicadas (para una BD ya creada con schema.sql)
```

## Scripts

| Script                       | Uso                                                                      |
| ---------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                | API con recarga (`tsx watch`) y `.env` si existe                         |
| `npm run build`              | Compila a `dist/` (excluye tests)                                        |
| `npm start`                  | Ejecuta `dist/index.js`                                                  |
| `npm run seed`               | Datos iniciales; requiere `ADMIN_EMAIL`/`ADMIN_PASSWORD`                 |
| `npm run migrate`            | Runner de migraciones con tabla `schema_migrations`                      |
| `npm run typecheck`          | TypeScript estricto, incluye tests (`tsconfig.test.json`)                |
| `npm test` / `test:coverage` | Vitest; cobertura v8 y `lcov`                                            |
| `npm run lint` / `format`    | ESLint 10 / Prettier                                                     |
| `npm run smoke`              | No existe como script: usa `node scripts/smoke.mjs` con la API encendida |

## Estructura

```text
src/
  config.ts          entorno validado con Zod
  db.ts              pool, q/run, tx y auditoría
  http.ts            JWT, roles, ámbito por sede, HttpError y errorHandler
  app.ts             helmet, CORS, rate limit y montaje de rutas
  index.ts           arranque y cierre ordenado
  modules/           auth, usuarios, sedes, listas, inspecciones,
                     evidencias, noconformidades, reportes
db/
  schema.sql         esquema completo
  migrations/        cambios incrementales
scripts/
  migrate.mjs        runner de migraciones
  setup-db.mjs       aplica schema.sql sin cliente mariadb (CI)
  smoke.mjs          prueba e2e contra la API
```

## Seguridad operativa

- `helmet`, `x-powered-by` desactivado, CORS con allowlist (`CORS_ORIGIN`), rate limit general y doble límite en login.
- `JWT_SECRET` ≥32; tokens HS256 de 12 h; cada petición revalida usuario activo y rol en la base.
- Evidencias: JPG/PNG ≤5 MB, validadas por contenido, re-codificadas con `sharp` (máx. 2048 px), sin EXIF/GPS y guardadas con permisos restrictivos.
- `TRUST_PROXY=true` solo detrás de nginx/balanceador. En producción usa HTTPS, `UPLOAD_DIR` privado y un store compartido para rate limit si hay varias instancias.
- Revisa [`../SECURITY.md`](../SECURITY.md) antes de desplegar.

## API

Contrato resumido en [`../docs/openapi.yaml`](../docs/openapi.yaml). Prueba de humo: `node scripts/smoke.mjs` (API encendida y `BASE`, `ADMIN`, `PASS` en el entorno).

## Pruebas

```bash
npm run lint
npm run typecheck
npm run build
npm test
npm run test:coverage
npm audit --omit=dev
```

El CI usa MariaDB 11 y ejecuta esquema, `migrate --baseline`, seed, arranque y smoke.
