-- Campos reales del formulario Cierre de sede (gestion.datadiscol.com/cierre-de-sede)
SET NAMES utf8mb4;

ALTER TABLE respuestas
  ADD COLUMN accion_tomada VARCHAR(30) NULL AFTER observacion,
  ADD COLUMN responsable_area VARCHAR(120) NULL AFTER accion_tomada,
  ADD COLUMN area_oficina VARCHAR(120) NULL AFTER responsable_area;

ALTER TABLE inspecciones
  ADD COLUMN confirmacion TINYINT(1) NOT NULL DEFAULT 0 AFTER cumplimiento_pct,
  ADD COLUMN firma_nombre VARCHAR(120) NULL AFTER confirmacion;
