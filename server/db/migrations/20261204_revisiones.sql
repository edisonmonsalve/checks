-- Migración para bases ya creadas con el esquema previo (aplicar una sola vez).
SET NAMES utf8mb4;

-- Finding 4 / RF-35: registrar quién marcó ejecutada; verificador distinto de responsable y de ejecutada_por.
ALTER TABLE acpm
  ADD COLUMN ejecutada_por INT UNSIGNED NULL AFTER ejecutada_at,
  ADD FOREIGN KEY (ejecutada_por) REFERENCES users(id);

-- El CHECK anterior se llamaba chk_verificador; recrearlo con la condición ampliada.
ALTER TABLE acpm DROP CONSTRAINT chk_verificador;
ALTER TABLE acpm
  ADD CONSTRAINT chk_verificador
    CHECK (verificada_por IS NULL OR (verificada_por <> responsable_id AND (ejecutada_por IS NULL OR verificada_por <> ejecutada_por)));

-- Finding 12 / RNF-10: una sola versión vigente por lista a nivel de BD.
ALTER TABLE lista_versiones
  ADD COLUMN vigente_key INT GENERATED ALWAYS AS (CASE WHEN vigente = 1 THEN lista_id ELSE NULL END) STORED,
  ADD UNIQUE KEY uq_vigente_key (vigente_key);
