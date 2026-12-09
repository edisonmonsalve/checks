# Revisión técnica · Seguridad y buenas prácticas

**Proyecto:** CHECKS · Módulo de auditorías e inspecciones (chequeo de cierre de sede)
**Fecha:** 5 de diciembre de 2026
**Alcance revisado:** `README.md`, ERS de `docs/`, `server/`, `client/`, `server/db/schema.sql`, migraciones, configuración, CI y scripts.
**Objetivo:** documentar qué existe, qué está bien, qué riesgos hay y un plan de mejora por bloques, con prioridad en seguridad y buenas prácticas.

> Este documento es una revisión. No sustituye al ERS ni al README; los complementa con hallazgos, prioridades y criterios de aceptación.

---

## 1. Resumen ejecutivo

CHECKS es un monorepo en español con backend Express 5 + TypeScript + Zod + MariaDB y frontend React 19 + Vite + PWA. Funcionalmente cubre el núcleo del ERS: autenticación, roles, sedes y pisos, usuarios, listas versionadas, inspecciones con evidencias, no conformidades, ACPM y reportes. El CI levanta MariaDB real y ejecuta un smoke e2e.

**Valoración general:** el proyecto está por encima de la media de un MVP. La base de seguridad está bien pensada (validación Zod, SQL parametrizado, transacciones, restricciones de BD, alcance por rol/sede, revalidación de sesión, validación de evidencias por contenido y auditoría). Los principales riesgos no están en la lógica de negocio, sino en **endurecimiento para producción, privacidad de imágenes, auditoría de acciones administrativas y pruebas de autorización**.

**Prioridad recomendada:**

1. Endurecer HTTP, CORS, rate limit, JWT y manejo de errores.
2. Re-codificar evidencias y eliminar metadatos (privacidad, Ley 1581).
3. Auditar acciones administrativas y proteger mejor las evidencias ACPM.
4. Corregir validaciones, paginación, fechas de reportes y detalles del cliente.
5. Añadir lint, tests de autorización y completar CI.
6. Alinear documentación/versiones y añadir despliegue reproducible.

### 1.1 Estado de implementación

| Bloque | Estado |
|---|---|
| Bloque 1 · Endurecimiento HTTP y configuración | ✅ Implementado (5 dic 2026) |
| Bloque 2 · Privacidad y evidencias | ✅ Implementado (5 dic 2026); retención Ley 1581: script listo, aprobación legal pendiente |
| Bloque 3 · Auditoría y trazabilidad | ✅ Implementado (5 dic 2026); `requestId` agregado (9 dic 2026) |
| Bloque 4 · Validaciones y reglas de negocio | ✅ Implementado (5 dic 2026) |
| Bloque 5 · Frontend, UX y accesibilidad | ✅ Implementado (5 dic 2026); retención Ley 1581: script listo, aprobación legal pendiente |
| Bloque 6 · Calidad, CI y documentación | ✅ Implementado (5 dic 2026); acciones de CI fijadas por SHA |

### 1.2 Cambios aplicados en esta iteración (5 dic 2026)

**Backend**
- `helmet`, CORS con allowlist, `TRUST_PROXY`, rate limit general y rate limit de login por IP+cuenta.
- Configuración validada de `NODE_ENV`, `CORS_ORIGIN`, `TRUST_PROXY`; `JWT_SECRET` ≥32 y algoritmo HS256 explícito.
- Manejo de 400/413/409 para JSON inválido, payload grande, multer y referencias; apagado ordenado.
- Evidencias re-codificadas con `sharp` (máx. 2048 px), sin EXIF/GPS, permisos restrictivos, `Cache-Control: private, no-store`.
- Auditoría de usuarios, sedes, pisos y listas; protección del último administrador activo.
- Validación de sede/lista activa, paginación de NC, `FOR UPDATE` en versiones, `affectedRows`, fechas en reportes y joins en el detalle de inspección.

**Frontend**
- Manejo global de 401, `ErrorBoundary`, fecha de Colombia, progreso y pisos accesibles, errores en Reportes.
- Edición completa de usuarios (nombre, correo, rol, cargo, sedes, estado y contraseña), paginación visual de NC y miniaturas autenticadas de evidencias.
- Iconos PWA PNG (192, 512 y maskable) además del SVG.

**Calidad y documentación**
- ESLint 10 + Prettier + `typescript-eslint` en ambos paquetes; reglas adaptadas a Express/React.
- `tsconfig.test.json` para tipar también los tests; 21 pruebas unitarias de servidor, 3 de integración con MariaDB y 3 de cliente.
- CI con `lint`, `typecheck`, `test:coverage` (incluye integración), `build`, `npm audit --omit=dev` y smoke contra MariaDB.
- `SECURITY.md`, `CONTRIBUTING.md`, README raíz y `server/README.md`, `docs/openapi.yaml`, runner de migraciones con `schema_migrations`.
- Despliegue reproducible: `Dockerfile` en server y client, `docker-compose.yml` con MariaDB, `.env.docker.example` y CSP en nginx.
- TypeScript del server alineado a 5.9, Node CI a 22 y `.nvmrc`.

**Verificación**
- `server`: `format:check`, `lint`, `typecheck`, `build` y `test` en verde (integración omitida sin `DB_INTEGRATION=1`).
- `client`: `format:check`, `lint`, `typecheck`, `test` y `build` en verde.
- Docker no se pudo probar en esta máquina (no está instalado); CI valida la API y MariaDB de forma nativa.

---

## 2. Inventario técnico

| Componente | Tecnología | Observación |
|---|---|---|
| `server/` | Express 5, TypeScript estricto, Zod 4, mysql2, MariaDB, JWT, bcryptjs, multer | API REST por dominios; `src/modules/*` |
| `client/` | React 19, Vite 6, React Router 7, PWA, TypeScript | 11 pantallas; móvil primero |
| `docs/` | ERS IEEE 29148/830, prototipo HTML/PNG, OpenAPI e informe de revisión | Base actualizada con la matriz de trazabilidad y el contrato de API |
| `server/db/` | `schema.sql`, migración `20261204_revisiones.sql`, `backup.sh` | Esquema completo y runner `scripts/migrate.mjs` con `schema_migrations` |
| `.github/workflows/ci.yml` | MariaDB service + typecheck + build + test + smoke | Falta lint, tests de cliente, auditoría de dependencias |
| Configuración | `.env.example` en `server/` y `client/` | Falta `NODE_ENV`, `CORS_ORIGIN`, `TRUST_PROXY` validados |

**Estructura de carpetas**

```text
checks/
├── server/
│   ├── db/                 schema.sql, migrations/, backup.sh
│   ├── scripts/            setup-db.mjs, smoke.mjs
│   └── src/
│       ├── config.ts       env validado con Zod
│       ├── db.ts           pool, q/run, tx, auditoría
│       ├── http.ts         JWT, roles, alcance por sede, errores
│       ├── app.ts          Express, CORS, rutas
│       ├── index.ts        arranque
│       ├── seed.ts         datos iniciales
│       └── modules/        auth, usuarios, sedes, listas,
│                           inspecciones, evidencias,
│                           noconformidades, reportes
├── client/
│   └── src/
│       ├── api.ts          fetch, token, errores
│       ├── auth.tsx        contexto de sesión
│       ├── pages/          11 pantallas
│       ├── components/     Layout
│       └── types.ts
├── docs/                   ERS, prototipo, este informe
├── .github/workflows/      CI
└── README.md
```

---

## 3. Fortalezas

- **Validación de entrada con Zod** en todos los módulos del backend.
- **SQL parametrizado**; sin concatenación de input de usuario. Listas blancas para `GROUP BY`.
- **Transacciones** en finalizar, anular, crear versión, crear ACPM, verificar y guardar evidencia.
- **Integridad en BD**: `UNIQUE` de RN-01, `CHECK` de verificador distinto, única versión vigente por lista, dueño único de evidencia.
- **Revalidación de sesión contra BD** por request: permite revocar con `activo=0` y refleja cambios de rol.
- **Alcance por rol y sede** en la mayoría de endpoints, no solo en el cliente.
- **Evidencias**: validación por bytes mágicos, nombre UUID, hash SHA-256 y descarga autenticada.
- **Auditoría** de crear/finalizar/anular/verificar/subir/eliminar.
- **Cálculo de cumplimiento** correcto y con test unitario.
- **PWA** con manifest y service worker; `lang="es"`, foco, `aria-*`, botones grandes.
- **CI** con MariaDB real y smoke e2e.
- **Documentación honesta** de lo pendiente: offline, compresión en dispositivo, exportación, revocación JWT, Ley 1581 y restauración de backups.

---

## 4. Hallazgos de seguridad

### 4.1 Alta prioridad

| ID | Hallazgo | Ubicación | Impacto | Recomendación | Estado |
|---|---|---|---|---|---|
| S1 | Rate limit de login en memoria, sin limpieza y por `email+IP` | `server/src/modules/auth.ts:10-25` | Crecimiento ilimitado del `Map` (DoS), bypass rotando correos, no sirve con varias instancias | Store compartido y cubo por IP; limpieza de expirados | Hecho parcial (Bloque 1) |
| S2 | JWT en `localStorage` y sin revocación real | `client/src/api.ts:25-30`, `server/src/http.ts:31` | XSS puede robar el token; el token copiado vive 12 h aunque se cierre sesión o se cambie la contraseña | CSP estricta + expiración corta; a medio plazo `token_version` o cookies `httpOnly` + CSRF | Mitigado (`token_version`, 9 dic 2026); CSP pendiente |
| S3 | Sin `helmet`, CORS por defecto `*`, sin HTTPS forzado | `server/src/app.ts:16-23`, `server/src/index.ts` | Faltan cabeceras de seguridad; CORS permisivo en producción | `helmet`, `nosniff`, HSTS, allowlist de orígenes, `trust proxy` | Hecho parcial (Bloque 1) |
| S4 | Evidencias solo validan bytes mágicos; no re-codifican ni quitan EXIF | `server/src/modules/evidencias.ts:13-37` | Metadatos (GPS, rostros) y posibles archivos polyglot; riesgo de privacidad | Re-codificar con `sharp`, eliminar metadatos, limitar dimensiones y cache | Hecho parcial (Bloque 2) |
| S5 | Subida de evidencia ACPM no exige ser responsable de la acción | `server/src/modules/noconformidades.ts:157-162` | Un supervisor/admin puede adjuntar evidencia a una acción ajena | Exigir `a.responsable_id === u.id` o documentar excepción | Hecho (Bloque 2) |
| S6 | `JWT_SECRET` mínimo 16 y secreto de ejemplo débil | `server/src/config.ts:12`, `server/.env.example:10` | Secreto corto para HMAC; el ejemplo invita a copiarlo | Mínimo 32–64 bytes aleatorios; validar en producción | Hecho (Bloque 1) |
| S7 | Enumeración de usuarios por timing en login | `server/src/modules/auth.ts:31-35` | Si el usuario no existe no se ejecuta `bcrypt.compare` | Comparar contra hash dummy; mensaje genérico | Hecho (Bloque 1) |
| S8 | `GET /usuarios` expone todos los correos a supervisores | `server/src/modules/usuarios.ts:14-25` | Exceso de datos personales entre sedes | Limitar a sedes del supervisor o campos mínimos | Hecho (9 dic 2026): supervisor recibe solo id, nombre, rol y cargo de sus sedes |
| S9 | El error handler registra el error completo | `server/src/http.ts:89` | Un error de mysql2 puede incluir SQL o datos | Logging estructurado con redacción y `requestId` | Hecho (9 dic 2026): log acotado + `x-request-id` |
| S10 | Backup con contraseña en CLI y sin cifrado | `server/db/backup.sh:14-18` | Contraseña visible en `ps`; dump con fotos sin cifrar | `--defaults-extra-file`, cifrado y prueba de restauración | Pendiente |

### 4.2 Prioridad media

| ID | Hallazgo | Ubicación | Recomendación | Estado |
|---|---|---|---|---|
| S11 | No se auditan cambios de usuarios, sedes ni listas; tampoco resets de contraseña | `usuarios.ts`, `sedes.ts`, `listas.ts` | Registrar crear/editar/desactivar/resetear sin guardar contraseña | Hecho (Bloque 3) |
| S12 | `POST /inspecciones` no valida sede/lista existentes y activas | `inspecciones.ts:21-49` | Validar antes de insertar; evitar 500 por FK | Hecho (Bloque 4) |
| S13 | Listado de NC sin paginación | `noconformidades.ts:38-64` | Añadir `limit`/`page` con máximo | Hecho (Bloque 4) |
| S14 | Posible carrera al crear versión de lista | `listas.ts:18-32` | Bloquear fila de `listas` con `FOR UPDATE` | Hecho (Bloque 4) |
| S15 | PATCH/DELETE de sedes y pisos no comprueban `affectedRows` | `sedes.ts:30-43`, `58-70` | Devolver 404 si no existe | Hecho (Bloque 4) |
| S16 | JSON inválido o payload grande terminan en 500 | `app.ts:13`, `http.ts:79-92` | Manejar `entity.parse.failed` (400), `entity.too.large` (413) y errores de multer | Hecho (Bloque 1) |
| S17 | Sin apagado ordenado ni manejo de errores de proceso | `index.ts` | `SIGTERM`/`SIGINT`, cerrar servidor y pool | Hecho (Bloque 1) |
| S18 | `SET time_zone` ignora errores | `db.ts:20-22` | Validar `DB_TIMEZONE` y registrar fallo | Pendiente |
| S19 | 403 vs 404 en inspecciones ajenas | `inspecciones.ts:13` | Devolver 404 uniforme fuera de alcance | Hecho (Bloque 4) |
| S20 | Sin límite global de peticiones | `app.ts` | Rate limit general por IP | Hecho (Bloque 1) |

### 4.3 Prioridad baja

- `window.prompt` para resetear contraseña (`AdminUsuarios.tsx:23`).
- Fuentes de Google externas (`client/index.html:8-10`).
- Faltan iconos PNG 192/512 en el manifest PWA.
- ~~`jwt.verify` sin `algorithms`, `issuer` ni `audience`.~~ `algorithms` corregido; `issuer`/`audience` siguen pendientes.
- ~~Descarga de evidencias sin `Cache-Control: private, no-store`.~~ Corregido en el Bloque 2.

---

## 5. Buenas prácticas y mantenibilidad

> Los hallazgos de esta sección describen el estado **inicial** de la revisión. El estado actualizado se refleja en la tabla 1.1 y en las casillas de cada bloque del plan.

### 5.1 Calidad de código

- **Sin ESLint ni Prettier** en ningún paquete.
- **Los tests no se typechequean**: `server/tsconfig.json:13` excluye `src/**/*.test.ts`, y `npm run typecheck` usa ese tsconfig.
- **Solo hay un test unitario** (`server/src/util.test.ts`) más el smoke.
- **El cliente no tiene tests** ni script `test`.
- **Versiones inconsistentes**: servidor TypeScript `^7.0.2` y `@types/node ^26`; CI usa Node 20; cliente TypeScript `^5.7`.
- **`--env-file-if-exists` no existe en Node 20.12**: el README pide 20.12+, pero la bandera requiere Node 20.19/22.9.
- **Dependencias de build del cliente en `dependencies`**: `vite`, `@vitejs/plugin-react`, `vite-plugin-pwa`.
- **Falta `server/README.md`**, aunque el README raíz dice “README por paquete”.
- **No hay Dockerfile ni `docker-compose`**, aunque RNF-12 habla de contenedores.
- **No hay runner de migraciones** ni tabla `schema_migrations`.
- **No hay OpenAPI/Swagger**.
- **Sin `SECURITY.md`, `CONTRIBUTING.md` ni plantillas de PR/issue**.

### 5.2 CI

- No ejecuta `lint`, ni tests de cliente, ni `npm audit`, ni cobertura.
- `npm start &` + bucle `curl` funciona, pero conviene `wait-on` con fallo explícito y logs.
- Acciones en `@v4`; para supply chain se pueden fijar por SHA.

---

## 6. Frontend, UX y accesibilidad

- **Token en `localStorage`**: hay reacción global a 401 y cierre de sesión revocado en servidor (`POST /auth/logout` + `token_version`). Queda pendiente CSP estricta y evaluar cookies `httpOnly`.
- **`GET /inspecciones/:id` no devuelve `sede`, `lista` ni `responsable`**, pero el cliente los usa (`Chequeo.tsx:59`, `DetalleInspeccion.tsx:30-32`).
- **`Reportes.tsx` envía `desde`/`hasta` a endpoints que los ignoran** (`reportes.ts:45-70`).
- **`hoy()` usa UTC** (`DetalleNC.tsx:7`); en Colombia puede adelantar un día.
- **`AdminUsuarios` no permite editar nombre, correo ni sedes** aunque la API sí.
- **Varios handlers no capturan errores** (`AdminSedes`, `AdminListas`, `Reportes`).
- **Accesibilidad**:
  - Tabs de pisos con `role="tablist"`/`role="tab"` sin `tabpanel` ni navegación con flechas.
  - Barra de progreso sin `role="progressbar"`/`aria-valuenow`.
  - Evidencias listadas como “Evidencia #123”.
  - `capture="environment"` puede forzar cámara y limitar galería.
  - Sin vista previa de la foto subida.
- **Compresión en cliente** implementada (RF-24): reduce a 1600 px y recomprime en JPEG antes de subir.
- **Sin Error Boundary** en React.
- **CSP**: estilos inline y Google Fonts complican una CSP estricta.

---

## 7. Documentación: README y ERS

El README es muy completo, pero hay desajustes:

- Dice “unitarios + smoke” pero solo existe un test unitario.
- Dice “README por paquete” pero falta `server/README.md`.
- Dice Node 20.12+ pero usa `--env-file-if-exists` (20.19+).
- Habla de contenedores pero no hay Docker.
- `JWT_SECRET` mínimo 16; recomendar 32+.
- El **ERS está desactualizado**: define “Hecho” como “falta construir el frontend” (`ERS:29`), pero el frontend ya existe. Muchos “Backend”/“Pendiente” ya están implementados en cliente: RF-03, RF-15, RF-18, RF-25/26, RF-29/30, RF-32/34, RF-38/39/40. §10 pone “cierre de sesión” en v1.1 aunque RF-03 ya está hecho.

---

## 8. Plan de mejora por bloques

### Bloque 1 · Endurecimiento HTTP y configuración (P0) · ✅ Implementado

**Objetivo:** reducir superficie de ataque y evitar errores 500 por entradas inválidas.

- [x] `helmet` + `app.disable('x-powered-by')`.
- [x] CORS con allowlist configurable y `Vary: Origin`.
- [x] `NODE_ENV`, `CORS_ORIGIN`, `TRUST_PROXY` validados con Zod.
- [x] `JWT_SECRET` mínimo 32; verificar con `algorithms: ['HS256']`.
- [x] Rate limit de login robusto + cubo por IP; comparación dummy contra timing.
- [x] Manejo de 400/413 para JSON inválido/payload grande y errores de multer.
- [x] Apagado ordenado y manejo de errores de arranque.
- [x] Actualizar `.env.example` y README.

**Criterio de aceptación:** `npm run typecheck`, `npm run build` y `npm test` pasan; el smoke sigue funcionando; un JSON inválido devuelve 400 y no 500.

### Bloque 2 · Privacidad y evidencias (P0) · ✅ Implementado

- [x] Re-codificar JPG/PNG con `sharp`, limitar dimensiones y quitar EXIF.
- [x] Escribir archivos con permisos restrictivos.
- [x] `Cache-Control: private, no-store` y `Content-Disposition` en descarga.
- [x] Evitar archivos huérfanos si falla la transacción.
- [x] Exigir responsable en evidencia ACPM.
- [ ] Documentar retención y aviso para Ley 1581.

**Criterio de aceptación:** una foto con EXIF GPS se guarda sin metadatos; un archivo inválido se rechaza; la evidencia ACPM solo la sube su responsable.

### Bloque 3 · Auditoría y trazabilidad (P1) · ✅ Implementado parcialmente

- [x] Auditar crear/editar/desactivar usuarios, sedes y pisos.
- [x] Auditar resets de contraseña sin guardar la contraseña.
- [x] Auditar cambios de rol y asignación de sedes.
- [ ] Añadir `requestId` y datos de contexto al log.

**Criterio de aceptación:** cada cambio administrativo deja registro con usuario, entidad, acción y fecha.

### Bloque 4 · Validaciones y reglas de negocio (P1) · ✅ Implementado

- [x] Validar sede/lista existentes y activas al iniciar inspección.
- [x] Paginación en no conformidades.
- [x] `FOR UPDATE` al crear versión de lista.
- [x] `affectedRows` en sedes/pisos.
- [ ] Fechas reales en filtros de reportes e inspecciones (hoy solo regex `YYYY-MM-DD`).
- [x] Implementar `desde`/`hasta` en reportes de NC y reincidencias.
- [x] Unir `sede`/`lista`/`responsable` en `GET /inspecciones/:id`.

**Criterio de aceptación:** entradas inexistentes devuelven 4xx; los reportes respetan el periodo; el detalle muestra nombres.

### Bloque 5 · Frontend, UX y accesibilidad (P1/P2) · ✅ Implementado

- [x] Manejo global de 401 y cierre de sesión.
- [x] Corregir `hoy()` a zona horaria Colombia.
- [x] Completar edición de usuarios (nombre, correo, sedes) y paginación visual de NC.
- [x] Tabs y progreso accesibles.
- [x] Miniaturas de evidencias autenticadas con descarga por blob.
- [x] Error Boundary (CSP del cliente cubierta en `client/nginx.conf`).
- [x] Iconos PWA PNG (192, 512 y maskable).

**Criterio de aceptación:** sesión vencida redirige a login; fechas correctas en Colombia; navegación accesible por teclado.

### Bloque 6 · Calidad, CI y documentación (P1/P2) · ✅ Implementado

- [x] ESLint + Prettier + scripts `lint`/`format`/`format:check` en server y client.
- [x] Typecheck de tests (`tsconfig.test.json`); tests de `id`, `inList`, `requireRole` y `errorHandler`.
- [x] Tests de cliente (`tokens`, `api`, 401) con Vitest + jsdom.
- [x] CI con `format:check`, `lint`, `typecheck`, `test:coverage` (unitarias + integración), `build` y `npm audit --omit=dev`.
- [x] Alinear TypeScript del servidor a 5.9 y Node de CI a 22.
- [x] Dockerfile + compose; migraciones con tabla de control `schema_migrations`.
- [x] `server/README.md` y OpenAPI; pruebas de integración de RN con MariaDB (`DB_INTEGRATION=1`).
- [x] `SECURITY.md` y `CONTRIBUTING.md`; README con nuevos scripts.
- [x] Actualizar ERS y matriz de trazabilidad.

**Criterio de aceptación:** CI verde con lint y tests; documentación alineada con el código. ✅ verificado en local para lint, tipos, tests unitarios y build; el CI y el smoke requieren la ejecución en GitHub/MariaDB.

---

## 9. Verificación

```bash
# Backend
cd server
npm run format:check
npm run lint
npm run typecheck   # incluye tests (tsconfig.test.json)
npm run build
npm run test:coverage
npm audit --omit=dev

# Integración de reglas RN contra MariaDB (esquema aplicado)
DB_INTEGRATION=1 npm run test:coverage

# Frontend
cd ../client
npm run format:check
npm run lint
npm run typecheck
npm run test:coverage
npm run build
npm audit --omit=dev

# Smoke contra MariaDB real
BASE=http://localhost:3000 ADMIN=admin@discol.com PASS=<clave> node server/scripts/smoke.mjs
```

Para el Bloque 1, además:

```bash
# JSON inválido debe devolver 400
curl -s -o /dev/null -w "%{http_code}\n" \
  -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  --data '{'

# Cabeceras de seguridad
curl -sI http://localhost:3000/api/health
```

---

## 10. Conclusión

La lógica de negocio y la base de seguridad están bien construidas. Los bloques 1–6 aplican **endurecimiento HTTP, privacidad de imágenes, auditoría administrativa, validaciones, mejoras de UX, lint/tests/CI y despliegue reproducible**. Quedan como trabajo siguiente los tests de integración de todas las reglas RN, la ejecución del smoke en un entorno con credenciales reales, la política de retención y aviso de la Ley 1581, y fijar las acciones de GitHub por SHA para la cadena de suministro.

---

## 11. Control del documento

| Versión | Fecha | Cambio |
|---|---|---|
| 0.1 | 5 de diciembre de 2026 | Revisión inicial y plan por bloques |
| 0.2 | 5 de diciembre de 2026 | Bloques 1–5 implementados; Bloque 6 parcial (lint, tests, CI y documentos) |
| 0.3 | 5 de diciembre de 2026 | Bloques 5 y 6 completados: edición de usuarios, miniaturas, iconos PWA, Docker, migraciones, OpenAPI, README del server, pruebas de integración y ERS actualizado |
