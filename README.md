# <img src="client/public/icon.svg" alt="" width="36" height="36" align="center" /> CHECKS

[![CI](https://github.com/edisonmonsalve/checks/actions/workflows/ci.yml/badge.svg)](https://github.com/edisonmonsalve/checks/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/Node-20.19%2B-339933.svg)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6.svg)](https://www.typescriptlang.org)

**Propuesta de aplicación `checks`.** Módulo de **auditorías e inspecciones de cierre de sede**:
listas de chequeo configurables con versión, respuestas **C / No cumple / N/A**, **evidencia fotográfica**,
**no conformidades (NC)**, **planes de acción correctiva y preventiva (ACPM)**, administración de sedes/pisos/usuarios
y **reportes**. Monorepo en español.

```
checks/
├── server/     API REST · Express 5 · TypeScript · Zod · mysql2 · MariaDB     (paquete "server")
├── client/     Frontend web móvil-primero · React 19 · Vite · PWA             (paquete "client")
├── docs/       Requisitos (ERS) + diseño UI/UX + informe de revisión
├── .github/    CI (lint, tests, cobertura, auditoría y smoke)
├── SECURITY.md · CONTRIBUTING.md
├── LICENSE     MIT
└── README.md
```

> **Sin `auditorias-*` en los nombres:** paquetes `server` / `client`, carpeta `server/`, repo `checks`.
> (El nombre de dominio "auditorías", la BD `auditorias` y el título son independientes.)

<p align="center">
  <img src="docs/prototipo-png/9 · Admin (escritorio) listas de chequeo.png" alt="Prototipo · Admin listas de chequeo" width="400" />
  <img src="docs/prototipo-png/2 · Chequeo por piso.png" alt="Prototipo · Chequeo por piso" width="240" />
</p>

*Icono del proyecto + vista previa del **prototipo de diseño**: Admin listas + Chequeo por piso.*

## Estado del proyecto

| Área | Estado |
|---|---|
| Endurecimiento HTTP/configuración | ✅ `helmet`, CORS con allowlist, rate limit, JWT HS256, cierre ordenado |
| Privacidad de evidencias | ✅ Re-codificación con `sharp`, sin EXIF/GPS, permisos restrictivos |
| Auditoría y reglas de negocio | ✅ Cambios administrativos auditados, validaciones y paginación |
| Frontend y accesibilidad | ✅ Sesión global, Error Boundary, progreso/pisos accesibles, miniaturas de evidencias e iconos PWA |
| Calidad y CI | ✅ ESLint, Prettier, Vitest, cobertura, auditoría, smoke, Docker y OpenAPI |

Informe completo y plan por bloques: [`docs/REVISION · Seguridad y buenas prácticas.md`](<docs/REVISION · Seguridad y buenas prácticas.md>). Política de seguridad: [`SECURITY.md`](SECURITY.md). Guía de contribución: [`CONTRIBUTING.md`](CONTRIBUTING.md).

---

## Tabla de contenidos

- [Estado del proyecto](#estado-del-proyecto)
- [Requisitos](#requisitos)
- [Inicio rápido](#inicio-rápido)
- [Estructura del repo](#estructura-del-repo)
- [Backend `server/`](#backend-server)
- [Frontend `client/`](#frontend-client)
- [Requisitos funcionales y reglas](#requisitos-funcionales-y-reglas) (ER §RF/RN)
- [API](#api)
- [Diseño UI/UX](#diseño-uiux)
- [Base de datos y migraciones](#base-de-datos-y-migraciones)
- [Pruebas](#pruebas)
- [Calidad y CI](#calidad-y-ci)
- [Configuración](#configuración)
- [Seguridad](#seguridad)
- [Respaldo](#respaldo)
- [Despliegue](#despliegue)
- [Buenas prácticas del repositorio](#buenas-prácticas-del-repositorio)
- [Contribuir](#contribuir)
- [Licencia](#licencia)

---

## Requisitos

- **Node.js 20.19+** (`--env-file-if-exists`); recomendado 22/24 (`.nvmrc` fija 22).
- **MariaDB 10.5+** (probado en 11/13; esquema `utf8mb4`).  *(MySQL 8 puede funcionar pero no es objetivo.)*
- **Git**.
- Opcional: **GitHub CLI** (`gh`), **MariaDB client** (no necesario: se usa `mysql2`).

## Inicio rápido

```bash
git clone https://github.com/edisonmonsalve/checks.git
cd checks

# 1) Base de datos
mariadb -e "CREATE DATABASE auditorias CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
            CREATE USER 'auditorias'@'localhost' IDENTIFIED BY 'cambia-esto';
            GRANT ALL ON auditorias.* TO 'auditorias'@'localhost';"
mariadb auditorias < server/db/schema.sql        # o: node server/scripts/setup-db.mjs

# 2) Backend
cd server
npm ci
cp .env.example .env                              # edita DB_*, JWT_SECRET, ADMIN_* (nunca commitees .env)
npm run seed                                      # admin + Sede Centro + 3 listas
npm run dev                                       # http://localhost:3000/api/health

# 3) Frontend (otra terminal)
cd ../client
npm ci
npm run dev                                       # http://localhost:5173 (proxy /api → :3000)
```

Credenciales seed por defecto (`.env` `ADMIN_EMAIL`/`ADMIN_PASSWORD`): `admin@discol.com` / tu `ADMIN_PASSWORD`.
**Cierra sesión / abre con el operador de prueba** creado por `scripts/smoke.mjs` si lo corres.

## Estructura del repo

```
server/
  db/schema.sql                 esquema completo (MariaDB)
  db/migrations/*.sql           migraciones incrementales
  db/backup.sh                  respaldo dump + fotos (cron, rotación 14 días)
  db/schema.sql / seed
  scripts/setup-db.mjs          aplica schema sin cliente mariadb (CI)
  scripts/smoke.mjs             prueba de humo e2e
  src/config.ts                 env validado con Zod
  src/db.ts                     pool, q/run, transacciones tx, registro de auditoría
  src/http.ts                   JWT, roles, ámbito por sede, errores
  src/modules/                  auth · usuarios · sedes · listas · inspecciones · evidencias · noconformidades · reportes
  src/seed.ts                   datos iniciales
client/
  src/pages/…                   11 pantallas
  src/components/Layout.tsx
  src/auth.tsx  src/api.ts  src/styles.css  vite.config.ts (PWA)
SECURITY.md                     política de seguridad y checklist de producción
CONTRIBUTING.md                 flujo de contribución, estilo y verificaciones
docs/
  ERS · Módulo de auditorías…md Especificación de requisitos (IEEE 29148/830)
  Diseño UI UX….html            prototipo 11 pantallas
  prototipo-png/                capturas del prototipo (11 PNG)
  …-png.zip                     paquete original
```

## Backend `server/`

- API REST JSON bajo `/api`, auth `Authorization: Bearer <jwt>`, JWT 12 h.
- TypeScript `strict`, Zod en **toda entrada**, parámetros SQL (sin inyección), transacciones en `finalizar`/`anular`/`verificar`/`crearVersion`.
- **CORS** con allowlist (`CORS_ORIGIN`), **`helmet`** y **rate limiting** (general + login: 5 fallos/15 min por IP+correo y 30/15 min por IP). Sesión revalidada contra BD por petición.
- Scripts: `npm run dev|build|start|seed|typecheck|lint|test|test:coverage|format`. `npm start` sirve `dist/` con `.env` si existe.
- Detalle API, reglas y endpoints abajo + `server/scripts/smoke.mjs`. 

## Frontend `client/`

- React 19 + Vite + TS, **PWA instalable** (`vite-plugin-pwa`, manifest, service worker, app-shell).
- **Idioma español**, **móvil primero**, admin escritorio. **Identidad DISCOL**: azul `#1565A0`, gris `#F4F4F4`, azul oscuro `#080E1E`; títulos **Archivo**, texto **Inter**.
- **11 pantallas** (ver tabla en [Diseño UI/UX](#diseño-uiux)). Roles `operador/supervisor/admin`. **Cierre de sesión**.
- **Accesibilidad (WCAG 2.1 AA)**: objetivos táctiles ≥44 px, ≤2 toques por ítem, **nunca solo color**, contraste, foco, `aria-*`, `lang="es"`.
- `npm run dev|build|preview|typecheck|lint|test|test:coverage|format`. `VITE_API_URL`. Ver [`client/README.md`](client/README.md).
- **No incluye** offline (RF-21 v1.1) ni compresión de imagen en dispositivo (RF-24 v1.1).

## Requisitos funcionales y reglas

Fuente de verdad: [`docs/ERS · Módulo de auditorías e inspecciones (Chequeo de cierre de sede).md`](docs/ERS%20·%20Módulo%20de%20auditorías%20e%20inspecciones%20(Chequeo%20de%20cierre%20de%20sede).md).
Resumen verificable (RF/RN + RNF):

**Núcleo**
- **RF-01** login + 12 h, mensaje genérico · **RF-02/RN-11** roles + ámbito por sede · **RF-03** logout.
- **RF-04/05** sedes + pisos · **RF-06** usuarios (rol, cargo, sedes, activo, reset contraseña, email).
- **RF-07–10/RN-09** listas + ítems (área/piso, crítico, foto requerida) + **versionado**; seed 3 listas.
- **RF-12–20** iniciar/retomar · C/NC/NA · avance + piso · **guardado por ítem** · finalizar todo respondido · **RN-03** NC=observación+foto · `foto_requerida` salvo N/A · **RN-02/RF-17** `C÷(C+NC)`, N/A no cuenta, 100 % si vacío · inmutable **RN-04/RF-18** · anular (motivo) **RN-10** · historial/filtros · `inicio/fin`.
- **RN-01** un chequeo por sede+lista+fecha+responsable.
- **RF-22/23** fotos cámara/galería · JPG/PNG ≤5 MB por **contenido** · **RF-25** sesión + permiso sobre sede · **RF-26** borrar en borrador · SHA-256 · el servidor re-codifica con `sharp` (máx. 2048 px) y elimina EXIF/GPS.
- **RF-27–31/RN-05/07** NC por «No cumple» + crítica + estados `abierta→en_ejecución→cerrada` + filtros/resumen + vencidas.
- **RF-32–37/RN-06/08** ACPM correctiva/preventiva + causa raíz + responsable + fecha límite · **solo responsable** ejecuta + **evidencia** · verificar eficacia · **verificador ≠ responsable y ≠ ejecutada_por** (`CHECK`) · cierre NC · `vencida`.
- **RF-38–40** cumplimiento por sede/piso/responsable/lista + periodo (30 d) + `promedio_pct` · NC abiertas/vencidas/`dias_promedio_cierre` · reincidencias ≥3. **RN-12** umbral 90 %.
- **RF-43/RNF-11** `auditoria_log` crear/finalizar/anular/verificar/actualizar/subir/eliminar. **Nada se borra en silencio.**
- **RNF-03** bcrypt + 12 h + validación + mínimo privilegio + rate limit + revocación · **RNF-09** TS strict + tests + CI · **RNF-10** transacciones + `UNIQUE`/`CHECK`/FK · **RNF-13** español + zona horaria Colombia · **RNF-12** env + `.env.example` · **RNF-07** PWA.

**Fuera de v1.0 / pendiente** (ERS §1.2/§10): offline (RF-21), exportación nativa a Excel/PDF (RF-41; hay CSV e impresión a PDF), validación con DISCOL (§11), **PWA a11y no probada con lector de pantalla**, restauración de respaldo no probada y aprobación jurídica de la política de retención. Las notificaciones (RF-42) tienen base por webhook configurable.

## API

Prefijo `/api`. Todas salvo `POST /auth/login` y `GET /api/health` requieren Bearer. `GET /api/health` → `{ "ok": true }`. Contrato resumido: [`docs/openapi.yaml`](docs/openapi.yaml).

| Módulo | Rutas |
|---|---|
| Auth | `POST /auth/login` · `GET /auth/me` |
| Usuarios | `GET/POST /usuarios` (admin; `GET` +supervisor) · `PATCH /usuarios/:id` (admin) |
| Sedes | `GET /sedes` · `POST/PATCH /sedes` (admin) · `GET/POST /sedes/:id/pisos` · `PATCH/DELETE /sedes/:id/pisos/:pid` |
| Listas | `GET /listas` · `GET /listas/:id/vigente` · `POST /listas` · `PATCH /listas/:id` · `POST /listas/:id/versiones` (admin) |
| Inspecciones | `POST /inspecciones` · `GET /inspecciones` · `GET /inspecciones/:id` · `PUT /inspecciones/:id/respuestas/:itemId` · `POST /inspecciones/:id/finalizar` · `POST /inspecciones/:id/anular` |
| Evidencias | `POST /respuestas/:id/evidencias` (`archivo`) · `GET/DELETE /evidencias/:id` · `POST /acpm/:id/evidencias` |
| NC | `GET /no-conformidades` · `GET /no-conformidades/resumen` · `GET /no-conformidades/:id` |
| ACPM | `POST /no-conformidades/:id/acpm` · `PATCH /acpm/:id` · `POST /acpm/:id/verificar` |
| Reportes (supervisor/admin) | `GET /reportes/cumplimiento?agrupar=sede\|piso\|responsable\|lista` · `/reportes/no-conformidades` · `/reportes/reincidencias` |

## Diseño UI/UX

- **Requisitos:** ERS `docs/`.
- **Prototipo 11 pantallas:** `docs/Diseño UI UX · Auditorías y cierre de sede (móvil).html`.
- **Capturas:** `docs/prototipo-png/` (también `…-png.zip`).

| # | Pantalla | Ruta `client` |
|---|---|---|
| 1 | Inicio | `/` |
| 2 | Chequeo por piso | `/inspecciones/:id` |
| 3 | No cumple y evidencia | `/inspecciones/:id/no-cumple/:itemId` |
| 4 | Plan de acción ACPM | `/no-conformidades/:id` |
| 5 | Inicio de sesión | `/login` |
| 6 | No conformidades | `/no-conformidades` |
| 7 | Reportes | `/reportes` |
| 8 | Detalle de inspección | `/inspecciones/:id/detalle` |
| 9 | Admin · listas | `/admin/listas` |
| 10 | Admin · sedes y pisos | `/admin/sedes` |
| 11 | Admin · usuarios y roles | `/admin/usuarios` |

**Prototipo (PNG):**

![5 · Inicio de sesión](docs/prototipo-png/5%20·%20Inicio%20de%20sesión.png)
![1 · Inicio](docs/prototipo-png/1%20·%20Inicio.png)
![2 · Chequeo por piso](docs/prototipo-png/2%20·%20Chequeo%20por%20piso.png)
![3 · No cumple y evidencia](docs/prototipo-png/3%20·%20No%20cumple%20y%20evidencia.png)
![4 · Plan de acción ACPM](docs/prototipo-png/4%20·%20Plan%20de%20acción%20ACPM.png)
![6 · No conformidades](docs/prototipo-png/6%20·%20No%20conformidades%20(supervisor).png)
![7 · Reportes](docs/prototipo-png/7%20·%20Reportes%20(supervisor).png)
![8 · Detalle de inspección](docs/prototipo-png/8%20·%20Detalle%20de%20inspección.png)
![9 · Admin listas](docs/prototipo-png/9%20·%20Admin%20(escritorio)%20listas%20de%20chequeo.png)
![10 · Admin sedes](docs/prototipo-png/10%20·%20Admin%20(escritorio)%20sedes%20y%20pisos.png)
![11 · Admin usuarios](docs/prototipo-png/11%20·%20Admin%20(escritorio)%20usuarios%20y%20roles.png)

*Las capturas son del **prototipo de diseño**, no del `client/` construido. No se añadieron capturas del producto en este repo.*

## Base de datos y migraciones

- `server/db/schema.sql` es el esquema completo (`utf8mb4`).
- `npm run migrate` crea la base si no existe; si está vacía aplica `schema.sql` y marca las migraciones como baseline; si ya tiene tablas, aplica solo las migraciones pendientes y registra su checksum en `schema_migrations`. Opciones: `--dry-run` y `--baseline`.
- `npm run seed` carga datos iniciales (requiere `ADMIN_EMAIL`/`ADMIN_PASSWORD`).
- `server/db/migrations/20261204_revisiones.sql` sirve para bases creadas antes del esquema actual. `server/scripts/setup-db.mjs` aplica solo `schema.sql` (útil en CI).

## Pruebas

```bash
cd server
npm test               # 21 pruebas unitarias (las 3 de integración se omiten sin DB_INTEGRATION=1)
npm run test:coverage  # cobertura v8 + reporte lcov

cd ../client
npm test               # 3 pruebas unitarias
npm run test:coverage
```

- **Servidor:** cálculo de cumplimiento, validación de ids, listas `IN`, roles y traducción de errores HTTP 400/409/413/422.
- **Integración (MariaDB):** una sola versión vigente por lista, verificador distinto de responsable/ejecutor y dueño único de evidencias. Se ejecutan con `DB_INTEGRATION=1` y el esquema aplicado (CI lo hace).
- **Cliente:** persistencia del token, envío autenticado y cierre global de sesión ante un 401.
- **Smoke e2e** contra MariaDB real (API encendida):

```bash
BASE=http://localhost:3000 ADMIN=admin@discol.com PASS=<clave> node server/scripts/smoke.mjs
```

## Calidad y CI

```bash
# En server/ y client/
npm run format:check && npm run lint && npm run typecheck && npm run build && npm test
```

- **ESLint 10 + Prettier** en ambos paquetes; `npm run format` corrige el estilo y `npm run format:check` lo verifica.
- `server` typechequea también los tests con `tsconfig.test.json`; el build excluye `*.test.ts` de `dist/`.
- `.github/workflows/ci.yml` usa **Node 22** y dos jobs:
  - **`verificar`**: MariaDB 11 + `format:check`, `lint`, `typecheck`, `build`, esquema, seed, `test:coverage` (unitarias + integración con `DB_INTEGRATION=1`), `npm audit --omit=dev`, arranque de la API y **smoke**.
  - **`frontend`**: `format:check`, `lint`, `typecheck`, `test:coverage`, `build` y `npm audit --omit=dev`.
- `.gitignore` excluye `.env`, `.env.docker`, `node_modules`, `dist`, `coverage`, `uploads` y `*.tsbuildinfo`.

## Configuración

### `server/.env` (`.env.example`)

| Var | Req | Default | Notas |
|---|---|---|---|
| `PORT` | – | `3000` | |
| `NODE_ENV` | – | `development` | `production` endurece CORS/secreto |
| `DB_HOST`/`DB_PORT` | – | `localhost`/`3306` | |
| `DB_USER` | ✔ | – | |
| `DB_PASSWORD` | – | `''` | vacío = sin contraseña |
| `DB_NAME` | – | `auditorias` | |
| `DB_TIMEZONE` | – | `-05:00` | Colombia; `CURDATE/NOW` |
| `TZ` | – | – | `America/Bogota` |
| `JWT_SECRET` | ✔ | – | ≥32, **largo y aleatorio** en prod |
| `UPLOAD_DIR` | – | `./uploads` | fotos; en prod nube |
| `CORS_ORIGIN` | – | `http://localhost:5173` | lista separada por comas; **no `*` en prod** |
| `TRUST_PROXY` | – | `false` | `true` detrás de nginx/balanceador |
| `ADMIN_EMAIL`/`ADMIN_PASSWORD` | seed | – | solo `npm run seed` |

### `client/.env`

`VITE_API_URL` (default `/api` + proxy Vite).

## Seguridad

- Contraseñas **bcrypt**; JWT 12 h; **sesión revalidada** (`activo`/rol) por petición; **rate limit** login por IP+cuenta y por IP; **`helmet`**; CORS con allowlist; entrada Zod; mínimo privilegio por rol/sede; evidencia por contenido, re-codificada con `sharp` y sin EXIF, con permisos sobre sede; archivos UUID no expuestos; `auditoria_log`.
- **`.env`/secretos nunca se commitean**; `.gitignore`. No hay lista de revocación JWT server-side (un token copiado vive hasta expirar salvo `activo=0`).
- **Antes de producción:** `JWT_SECRET` aleatorio ≥32; **HTTPS obligatorio**; `CORS_ORIGIN` con allowlist; `TRUST_PROXY` si hay reverso; `DB_*` seguros; `UPLOAD_DIR` nube + `uploads` privado; backups cifrados; revisión de **fotos con personas / Ley 1581** con jurídica; store compartido para rate limit con varias instancias.
- Aplica `db/migrations/…` en bases existentes. `docs/ERS §11` preguntas abiertas.

## Respaldo

`server/db/backup.sh DEST` (`mariadb-dump` + `uploads` tar.gz + rotación 14 d). Ej. cron `0 3 * * * …`. **Prueba restauración** antes de prod (RNF-08).

## Despliegue

- `cd server && npm ci && npm run build && npm start` (+`mariadb schema` + `.env`). `cd client && npm ci && npm run build` servir `client/dist` estático; API `VITE_API_URL`.
- **Docker Compose:** copia `.env.docker.example` a `.env.docker`, ajusta secretos y ejecuta `docker compose --env-file .env.docker up -d --build`. Levanta MariaDB, API y nginx con CSP, `/api` proxy y healthchecks. El `server/Dockerfile` corre como usuario `node` y el `client/Dockerfile` sirve la PWA con nginx.
- **PWA** requiere HTTPS. **Puerto 3000** API y **8080** web por defecto. Node **20.19+** (CI usa 22). Reverso-proxy TLS. `.env` no va en la imagen.

## Buenas prácticas del repositorio

- **Git:** `main` protegida, PR, CI verde, commits **convencionales** (`feat`, `fix`, `docs`, `test`, `chore`, `ci`, `refactor`, `perf`, `style`), `.gitattributes` **LF**, sin `node_modules/dist/.env/uploads`, sin secretos, `LICENSE` MIT, rama por fase/feature, `git pull --rebase`, squash-merge, **migraciones** versionadas, **`.env.example`** actualizado.
- **Código:** TypeScript strict, ESM, kebab/módulos por dominio, sin `any` innecesario, Zod, errores `HttpError`, transacciones, no `console.log` sensible, comentarios en español del dominio, `README` por paquete. **ESLint + Prettier** (`npm run lint`, `npm run format:check`).
- **Tests:** unitarios + **smoke e2e** + CI; no test que se compara consigo mismo; `lint`+`typecheck`+`build`+`test:coverage`. CI audita dependencias de producción con `npm audit --omit=dev`.
- **UX/i18n/a11y:** español, DISCOL, WCAG 2.1 AA, no solo color, táctil ≥44 px, mensajes que dicen qué falta.
- **No cortar caminos:** no saltarse verificaciones, no `|| true`, no `// @ts-ignore`, no tests que pasan por omisión.

## Contribuir

1. `git checkout -b feat/mi-cambio` → `npm ci` → cambios + **migración** si tocas BD.
2. `npm run lint && npm run typecheck && npm run build && npm test` en `server` y `client`.
3. `node server/scripts/smoke.mjs` contra MariaDB local.
4. PR; CI verde. `git pull --rebase`. No commitear secretos.

Guía completa: [`CONTRIBUTING.md`](CONTRIBUTING.md). Vulnerabilidades: [`SECURITY.md`](SECURITY.md).

**Cambios de requisitos:** registrar en ERS §13 con fecha/motivo/efecto; actualizar trazabilidad §9.

## Licencia

[MIT](LICENSE) © 2026 Edison Monsalve. Requisitos/diseño `docs/` propios del proyecto.

## Privacidad y retención (Ley 1581)
- Los datos personales (usuarios, responsables, firmas) y evidencias fotográficas se tratan para la operación de auditoría/cierre de sede.
- Acceso restringido por rol y sede; evidencias servidas solo a usuarios autenticados autorizados.
- Las evidencias se re-codifican (sin EXIF/GPS). El plazo y el procedimiento están en [`docs/POLITICA_RETENCION_DATOS.md`](docs/POLITICA_RETENCION_DATOS.md); deben aprobarse con jurídica antes de producción.
- Purga de evidencias vencidas: `cd server && npm run purgar:evidencias -- --dias=365` (simulación) y `-- --aplicar` para ejecutar. Conserva por defecto las ligadas a NC/acciones abiertas y registra el borrado en auditoría.
- Avisos (RF-42): define `NOTIFICACION_WEBHOOK_URL` (Teams, Slack, n8n…) y programa `npm run avisar:vencidas` en el scheduler. Al finalizar un chequeo con NC crítica se envía un evento `nc_critica`; el script envía `accion_vencida`.
- Configurar backups cifrados y política de acceso antes de producción.
