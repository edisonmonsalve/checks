-- Esquema completo del servidor de auditorÃ­as (MariaDB 10.5+)
-- Crea la base antes:  CREATE DATABASE auditorias CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
SET NAMES utf8mb4;

CREATE TABLE users (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre         VARCHAR(120) NOT NULL,
  email          VARCHAR(160) NOT NULL UNIQUE,
  password_hash  VARCHAR(100) NOT NULL,
  rol            ENUM('admin','supervisor','operador') NOT NULL DEFAULT 'operador',
  cargo          ENUM('aseo','porteria') NULL,          -- solo informativo para operadores
  activo         TINYINT(1) NOT NULL DEFAULT 1,
  token_version  INT UNSIGNED NOT NULL DEFAULT 0        -- revoca sesiones al incrementarse
) ENGINE=InnoDB;

CREATE TABLE sedes (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre      VARCHAR(120) NOT NULL UNIQUE,
  direccion   VARCHAR(200) NULL,
  activa      TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE sede_pisos (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sede_id   INT UNSIGNED NOT NULL,
  nombre    VARCHAR(60) NOT NULL,            -- 'Piso 1', 'SÃ³tano', 'Entrada de vehÃ­culos'
  orden     SMALLINT NOT NULL DEFAULT 0,
  UNIQUE (sede_id, nombre),
  FOREIGN KEY (sede_id) REFERENCES sedes(id)
) ENGINE=InnoDB;

-- QuÃ© sedes puede ver o llenar cada usuario
CREATE TABLE usuario_sedes (
  user_id  INT UNSIGNED NOT NULL,
  sede_id  INT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, sede_id),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (sede_id) REFERENCES sedes(id)
) ENGINE=InnoDB;

-- Listas de chequeo configurables y versionadas
CREATE TABLE listas (
  id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre       VARCHAR(120) NOT NULL UNIQUE,   -- 'Aseo por piso', 'PorterÃ­a y cierre'
  descripcion  VARCHAR(255) NULL,
  activa       TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE lista_versiones (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  lista_id       INT UNSIGNED NOT NULL,
  version        INT UNSIGNED NOT NULL,
  vigente        TINYINT(1) NOT NULL DEFAULT 0,  -- solo una vigente por lista
  publicada_por  INT UNSIGNED NOT NULL,
  publicada_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (lista_id, version),
  -- columna generada: una sola vigente por lista a nivel de BD (RNF-10); NULL no colisiona
  vigente_key INT GENERATED ALWAYS AS (CASE WHEN vigente = 1 THEN lista_id ELSE NULL END) STORED,
  UNIQUE (vigente_key),
  FOREIGN KEY (lista_id) REFERENCES listas(id),
  FOREIGN KEY (publicada_por) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE lista_items (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  version_id    INT UNSIGNED NOT NULL,
  area          VARCHAR(80) NOT NULL,           -- 'Piso 2', 'Cierre final'
  texto         VARCHAR(255) NOT NULL,
  descripcion   TEXT NULL,                       -- instrucción / cómo se hace
  horario       VARCHAR(80) NULL,                -- franja horaria de la actividad
  critico       TINYINT(1) NOT NULL DEFAULT 0,
  foto_requerida TINYINT(1) NOT NULL DEFAULT 0, -- las NC siempre exigen foto
  orden         SMALLINT NOT NULL DEFAULT 0,
  FOREIGN KEY (version_id) REFERENCES lista_versiones(id)
) ENGINE=InnoDB;

-- Inspecciones (un chequeo por sede, lista, fecha y responsable)
CREATE TABLE inspecciones (
  id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  sede_id          INT UNSIGNED NOT NULL,
  lista_id         INT UNSIGNED NOT NULL,
  version_id       INT UNSIGNED NOT NULL,        -- versiÃ³n con la que se hizo
  responsable_id   INT UNSIGNED NOT NULL,
  fecha            DATE NOT NULL,
  inicio_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fin_at           DATETIME NULL,
  estado           ENUM('borrador','finalizada','anulada') NOT NULL DEFAULT 'borrador',
  cumplimiento_pct DECIMAL(5,2) NULL,
  confirmacion     TINYINT(1) NOT NULL DEFAULT 0, -- confirma recorrido completo
  firma_nombre     VARCHAR(120) NULL,              -- nombre/firma del responsable
  anulada_por      INT UNSIGNED NULL,
  anulada_motivo   VARCHAR(255) NULL,
  UNIQUE (sede_id, lista_id, fecha, responsable_id),
  INDEX (sede_id, fecha),
  FOREIGN KEY (sede_id) REFERENCES sedes(id),
  FOREIGN KEY (lista_id) REFERENCES listas(id),
  FOREIGN KEY (version_id) REFERENCES lista_versiones(id),
  FOREIGN KEY (responsable_id) REFERENCES users(id),
  FOREIGN KEY (anulada_por) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE respuestas (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  inspeccion_id  INT UNSIGNED NOT NULL,
  item_id        INT UNSIGNED NOT NULL,
  resultado      ENUM('C','NC','NA') NOT NULL,
  observacion    VARCHAR(1000) NULL,
  accion_tomada  VARCHAR(30) NULL,               -- Apagué/Desconecté/Cerré/Reporté (formulario real)
  responsable_area VARCHAR(120) NULL,            -- responsable del área cuando hay novedad
  area_oficina   VARCHAR(120) NULL,              -- área/oficina específica de la novedad
  actualizada_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE (inspeccion_id, item_id),
  FOREIGN KEY (inspeccion_id) REFERENCES inspecciones(id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES lista_items(id)
) ENGINE=InnoDB;

-- No conformidades (se crean al finalizar, una por respuesta NC)
CREATE TABLE no_conformidades (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  respuesta_id  INT UNSIGNED NOT NULL UNIQUE,
  sede_id       INT UNSIGNED NOT NULL,
  critica       TINYINT(1) NOT NULL DEFAULT 0,
  estado        ENUM('abierta','en_ejecucion','cerrada') NOT NULL DEFAULT 'abierta',
  creada_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  cerrada_at    DATETIME NULL,
  INDEX (sede_id, estado),
  FOREIGN KEY (respuesta_id) REFERENCES respuestas(id),
  FOREIGN KEY (sede_id) REFERENCES sedes(id)
) ENGINE=InnoDB;

-- ACPM: una NC puede tener varias acciones (correctiva y preventiva)
CREATE TABLE acpm (
  id                   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nc_id                INT UNSIGNED NOT NULL,
  tipo                 ENUM('correctiva','preventiva') NOT NULL,
  causa_raiz           VARCHAR(1000) NOT NULL,
  accion               VARCHAR(1000) NOT NULL,
  responsable_id       INT UNSIGNED NOT NULL,
  fecha_limite         DATE NOT NULL,
  estado               ENUM('abierta','en_ejecucion','ejecutada','verificada') NOT NULL DEFAULT 'abierta',
  ejecutada_at         DATETIME NULL,
  ejecutada_por        INT UNSIGNED NULL,           -- quiÃ©n marcÃ³ ejecutada (RF-35)
  verificada_por       INT UNSIGNED NULL,
  verificacion_eficacia VARCHAR(1000) NULL,
  verificada_at        DATETIME NULL,
  INDEX (estado, fecha_limite),
  -- quien verifica no puede ser el responsable ni quien marcÃ³ ejecutada (RN-06 / RF-35)
  CONSTRAINT chk_verificador CHECK (verificada_por IS NULL OR (verificada_por <> responsable_id AND (ejecutada_por IS NULL OR verificada_por <> ejecutada_por))),
  FOREIGN KEY (nc_id) REFERENCES no_conformidades(id),
  FOREIGN KEY (responsable_id) REFERENCES users(id),
  FOREIGN KEY (ejecutada_por) REFERENCES users(id),
  FOREIGN KEY (verificada_por) REFERENCES users(id)
) ENGINE=InnoDB;

-- Evidencias: el archivo vive en disco o nube; aquÃ­ solo la ruta y los metadatos
CREATE TABLE evidencias (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  respuesta_id  INT UNSIGNED NULL,
  acpm_id       INT UNSIGNED NULL,             -- evidencia de cierre de la acciÃ³n
  ruta          VARCHAR(255) NOT NULL,
  mime          VARCHAR(60) NOT NULL,
  tamano_bytes  INT UNSIGNED NOT NULL,
  sha256        CHAR(64) NOT NULL,
  subida_por    INT UNSIGNED NOT NULL,
  subida_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_dueno CHECK ((respuesta_id IS NULL) <> (acpm_id IS NULL)),
  FOREIGN KEY (respuesta_id) REFERENCES respuestas(id) ON DELETE CASCADE,
  FOREIGN KEY (acpm_id) REFERENCES acpm(id) ON DELETE CASCADE,
  FOREIGN KEY (subida_por) REFERENCES users(id)
) ENGINE=InnoDB;

-- Control de migraciones aplicadas (scripts/migrate.mjs)
CREATE TABLE schema_migrations (
  nombre      VARCHAR(255) NOT NULL PRIMARY KEY,
  sha256      CHAR(64) NOT NULL,
  aplicada_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Trazabilidad: nada se borra en silencio
CREATE TABLE auditoria_log (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NOT NULL,
  entidad     VARCHAR(40) NOT NULL,
  entidad_id  INT UNSIGNED NOT NULL,
  accion      VARCHAR(40) NOT NULL,             -- crear, finalizar, anular, verificar...
  detalle     JSON NULL,
  at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX (entidad, entidad_id)
) ENGINE=InnoDB;


