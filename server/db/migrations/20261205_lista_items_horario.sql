-- Horarios/descripciones de actividades (formulario real Servicios generales / Cierre de sede)
SET NAMES utf8mb4;

ALTER TABLE lista_items
  ADD COLUMN descripcion TEXT NULL AFTER texto,
  ADD COLUMN horario VARCHAR(80) NULL AFTER descripcion;
