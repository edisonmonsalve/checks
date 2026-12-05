# Contribuir

Gracias por ayudar con CHECKS. Este documento resume el flujo esperado; los requisitos funcionales viven en `docs/ERS …`.

## Preparación

```bash
git clone https://github.com/edisonmonsalve/checks.git
cd checks
cd server && npm ci && cp .env.example .env   # edita DB_*, JWT_SECRET y ADMIN_*
cd ../client && npm ci
```

Necesitas **Node.js 20.19+** (recomendado 22/24) y **MariaDB 10.5+**. Aplica `server/db/schema.sql` y ejecuta `npm run seed` antes de probar el flujo completo.

## Comprobaciones obligatorias

Antes de abrir un PR, ejecuta en `server/` y `client/`:

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

En `server/`, si tocas el esquema o los permisos, añade además la prueba de humo:

```bash
node scripts/smoke.mjs
```

## Estilo y convenciones

- TypeScript estricto, ESM y módulos por dominio.
- **ESLint + Prettier** ya configurados: `npm run format` para formatear y `npm run format:check` para verificar.
- Comentarios y mensajes de usuario en español; nombres de código claros.
- SQL siempre parametrizado. Las operaciones que cambian varias tablas van dentro de `tx`.
- Toda entrada externa se valida con **Zod**; los errores de negocio se lanzan con `HttpError`.
- No añadas `any` nuevos si se puede tipar; no uses `// @ts-ignore` ni desactives reglas sin justificar.
- Las evidencias se guardan solo a través de `guardarArchivo` para conservar la re-codificación y el hash.

## Base de datos

- Cambios de esquema: crea una migración nueva en `server/db/migrations/` y actualiza `schema.sql` si corresponde.
- Nunca edites una migración ya aplicada; añade otra.
- Mantén las restricciones `UNIQUE`, `CHECK` y claves foráneas que protegen las reglas de negocio.

## Commits y PR

- Commits convencionales: `feat`, `fix`, `docs`, `test`, `chore`, `ci`, `refactor`, `perf`, `style`.
- Una rama por cambio (`feat/mi-cambio`).
- El PR debe explicar el problema, la solución, cómo se probó y cualquier migración o variable de entorno nueva.
- CI debe quedar en verde (`lint`, `typecheck`, `test`, `build`, smoke y auditoría de dependencias de producción).
- No commitees `.env`, `node_modules`, `dist`, `uploads` ni secretos.

## Cambios de requisitos

Registra el cambio en `docs/ERS … §13` con fecha, motivo y efecto, y actualiza la matriz de trazabilidad. Si afecta seguridad o privacidad, revisa también [`SECURITY.md`](SECURITY.md).
