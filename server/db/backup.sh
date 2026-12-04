#!/usr/bin/env bash
# Respaldo diario de base de datos + fotos (RNF-08). Ejemplo con cron:
#   0 3 * * * /ruta/al/repo/server/db/backup.sh /var/backups/auditorias
set -euo pipefail

DEST="${1:-./backups}"
TS="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$DEST"

DB_NAME="${DB_NAME:-auditorias}"
UPLOAD_DIR="${UPLOAD_DIR:-./uploads}"

# Base de datos
mariadb-dump \
  --host="${DB_HOST:-localhost}" --port="${DB_PORT:-3306}" \
  --user="${DB_USER:-auditorias}" --password="${DB_PASSWORD:-}" \
  --single-transaction --routines --triggers \
  "$DB_NAME" | gzip > "$DEST/db-$TS.sql.gz"

# Fotos (evidencias)
if [ -d "$UPLOAD_DIR" ]; then
  tar -czf "$DEST/uploads-$TS.tar.gz" -C "$UPLOAD_DIR" .
fi

# Rotación: conservar últimos 14 días
find "$DEST" -type f -name 'db-*.sql.gz' -mtime +14 -delete
find "$DEST" -type f -name 'uploads-*.tar.gz' -mtime +14 -delete

echo "Respaldo en $DEST con marca $TS"
