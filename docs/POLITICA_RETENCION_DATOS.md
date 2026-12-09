# Política de retención y supresión de datos

> **Borrador técnico.** Los plazos y el procedimiento legal deben validarse con
> el área jurídica de DISCOL antes de operar en producción. Este documento no
> sustituye una política de tratamiento de datos aprobada.

## 1. Marco

El sistema trata datos personales (nombre, correo, rol, sede) y evidencias
fotográficas que pueden incluir personas o espacios de oficina. Aplica la Ley
1581 de 2012 y el Decreto 1377 de 2013 de Colombia. El aviso de privacidad
visible en el login y en el README cubre la finalidad, pero **falta definir el
plazo de conservación y el procedimiento de supresión**.

## 2. Datos y plazos propuestos

| Dato | Ubicación | Plazo propuesto | Acción al vencer |
| --- | --- | --- | --- |
| Evidencias fotográficas | `UPLOAD_DIR` + tabla `evidencias` | 365 días (configurable con `RETENCION_DIAS`) | Borrar archivo y fila, conservando el registro de auditoría |
| Inspecciones, respuestas y NC | Base de datos | 5 años | Conservar por trazabilidad; anonimizar datos personales si aplica |
| Usuarios | Base de datos | Mientras exista vínculo laboral + 1 año | Desactivar; luego anonimizar nombre y correo |
| Registro de auditoría (`auditoria_log`) | Base de datos | 5 años | Conservar; no contiene imágenes |
| Backups | Almacenamiento externo | 30–90 días | Rotación automática; cifrado y prueba de restauración |

Los plazos son una propuesta de partida. Deben ajustarse a la finalidad
declarada, a las obligaciones laborales/contables y a lo que defina jurídica.

## 3. Procedimiento técnico (evidencias)

```bash
cd server
# 1. Simulación: muestra cuántas evidencias y MB se borrarían.
npm run purgar:evidencias -- --dias=365

# 2. Borrado real.
npm run purgar:evidencias -- --dias=365 --aplicar

# Las evidencias ligadas a NC o acciones abiertas se conservan por defecto.
# Para incluirlas (no recomendado): --incluir-abiertas
```

- El script recorre `evidencias.subida_at`, elimina el archivo dentro de
  `UPLOAD_DIR` y luego la fila. Nunca borra fuera de ese directorio.
- Deja un registro `purgar` en `auditoria_log` con el conteo y los bytes.
- Programarlo en el cron/scheduler del servidor (por ejemplo, mensual) y
  revisar primero la salida de la simulación.
- La ejecución debe hacerse con un usuario de base de datos con permisos solo
  sobre las tablas necesarias y con `UPLOAD_DIR` respaldado.

## 4. Supresión por solicitud del titular

1. Recibir la solicitud por el canal definido por DISCOL y verificar identidad.
2. Localizar evidencias donde aparezca la persona (revisión manual; hoy no hay
   reconocimiento facial ni etiquetado de personas).
3. Borrar la evidencia con `DELETE /api/evidencias/:id` (solo el responsable
   mientras el chequeo es borrador) o mediante el script de purga si ya venció
   el plazo.
4. Registrar la solicitud y la acción en `auditoria_log`, sin conservar copia
   de la imagen.
5. Responder al titular dentro de los términos legales.

## 5. Pendientes antes de producción

- Aprobar los plazos de la tabla con jurídica y publicarlos en el aviso de
  privacidad.
- Definir el canal y el responsable de atender solicitudes de titulares.
- Automatizar la rotación y el cifrado de backups y probar una restauración.
- Evaluar si las inspecciones deben anonimizarse al vencer (hoy conservan el
  nombre del responsable y la firma).
- Revisar si el contrato con el proveedor de hosting incluye encargado de
  tratamiento y transferencia internacional.
