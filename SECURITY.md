# Política de seguridad

## Versiones soportadas

La rama `main` es la única versión mantenida. Las versiones etiquetadas anteriores reciben correcciones de seguridad solo si se solicita y se acuerda un parche.

## Reportar una vulnerabilidad

No abras un issue público para vulnerabilidades. Envía un correo al mantenedor indicado en el `package.json`/perfil de GitHub con:

- Versión o commit afectado.
- Pasos de reproducción y alcance del impacto.
- Si es posible, una prueba de concepto mínima.

Se acusará recibo en un plazo orientativo de 72 horas. No compartas datos personales reales, credenciales ni evidencias de producción en el reporte.

## Buenas prácticas ya aplicadas

- Contraseñas con **bcrypt**, JWT de 12 h con algoritmo `HS256` explícito y revalidación de `activo`/rol contra la base por petición.
- **Rate limiting** general y doble cubo en login (IP+correo y por IP), mensajes genéricos y comparación contra hash dummy para no filtrar usuarios por tiempo.
- **`helmet`**, CORS con allowlist, `TRUST_PROXY` configurable y límite de cuerpo JSON.
- Entrada validada con **Zod**; SQL parametrizado; transacciones en operaciones críticas.
- Evidencias validadas por contenido, re-codificadas con **`sharp`**, sin metadatos EXIF/GPS y con permisos restrictivos de archivo.
- Registro de auditoría para acciones administrativas y de negocio.

## Checklist antes de producción

- [ ] `NODE_ENV=production`, `JWT_SECRET` aleatorio de al menos 32 caracteres y distinto del ejemplo.
- [ ] HTTPS terminado en un reverso de confianza y `TRUST_PROXY=true` solo en ese caso.
- [ ] `CORS_ORIGIN` con la lista exacta de dominios del frontend; nunca `*`.
- [ ] Contraseña de base de datos dedicada, sin permisos globales y con backups cifrados.
- [ ] `UPLOAD_DIR` en almacenamiento privado o nube; nunca servido como estático público.
- [ ] Rate limit con store compartido (Redis/Memcached) si hay más de una instancia.
- [ ] Revisión legal de fotografías con personas y retención de datos (Ley 1581 de Colombia).
- [ ] `npm audit --omit=dev` sin vulnerabilidades altas/críticas y CI en verde.

## Dependencias

Las dependencias de producción se auditan en CI con `npm audit --omit=dev`. Las vulnerabilidades de herramientas de build se revisan por separado y no se consideran explotables en el artefacto desplegado si no llegan al bundle de producción.
