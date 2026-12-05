# Frontend · Auditorías y cierre de sede

React 19 + Vite + TypeScript, **PWA instalable**, interfaz en **español**, móvil primero, identidad DISCOL
(azul `#1565A0`, gris `#F4F4F4`, azul oscuro `#080E1E`; títulos **Archivo**, texto **Inter**).
Habla con la API REST de `../server` bajo `/api`. Ver README raíz `../README.md`.

## Puesta en marcha

```bash
# 1) levantar la API (otra terminal, ver ../README.md y ../server)
cd ../server && npm run dev            # http://localhost:3000/api

# 2) frontend
cd client
npm install
cp .env.example .env                   # opcional
npm run dev                            # http://localhost:5173
```

En desarrollo, `/api` hace proxy a `http://localhost:3000`. Para apuntar a otra API: `VITE_API_URL=https://api.midominio/api`.
CORS en el server: `CORS_ORIGIN=http://localhost:5173`.

## Build / PWA

```bash
npm run typecheck
npm run build        # tsc + vite build → dist/ (service worker + manifest, instalable)
npm run preview
```

## Pantallas (11 del prototipo, ver `../docs/`)

| #   | Pantalla                      | Ruta                                  |
| --- | ----------------------------- | ------------------------------------- |
| 1   | Inicio                        | `/`                                   |
| 2   | Chequeo por piso              | `/inspecciones/:id`                   |
| 3   | No cumple y evidencia         | `/inspecciones/:id/no-cumple/:itemId` |
| 4   | Plan de acción ACPM           | `/no-conformidades/:id`               |
| 5   | Inicio de sesión              | `/login`                              |
| 6   | No conformidades (supervisor) | `/no-conformidades`                   |
| 7   | Reportes (supervisor)         | `/reportes`                           |
| 8   | Detalle de inspección         | `/inspecciones/:id/detalle`           |
| 9   | Admin · listas de chequeo     | `/admin/listas`                       |
| 10  | Admin · sedes y pisos         | `/admin/sedes`                        |
| 11  | Admin · usuarios y roles      | `/admin/usuarios`                     |

- Roles: `operador`, `supervisor`, `admin`. Rutas admin protegidas; acceso según rol (RF-02).
- **Cierre de sesión** (RF-03): botón "Salir" descarta el token.
- Accesibilidad (meta WCAG 2.1 AA, RNF-05/06): objetivos táctiles ≥44 px, contraste, **nunca solo color** (texto+símbolo), foco visible, `lang="es"`, `aria-*`.
- Responder un ítem ≤2 toques; guardado al instante por ítem (RF-15); avance y navegación por piso (RF-14); evidencia desde cámara o galería (RF-22).

## Nota

Prototipo de 11 pantallas en `docs/`, capturas en `docs/prototipo-png/`. No implementa offline (RF-21, v1.1)
ni compresión de imagen en dispositivo (RF-24, v1.1); la validación de JPG/PNG ≤5 MB ocurre en el server.
