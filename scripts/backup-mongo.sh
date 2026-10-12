#!/usr/bin/env bash
# Backs up the MongoDB database and the uploaded reference files, keeping 14 days.
# Run from cron on the host, e.g.:  0 3 * * * /opt/artes/scripts/backup-mongo.sh
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/artes}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
DB_CONTAINER="${DB_CONTAINER:-database}"
BACKEND_CONTAINER="${BACKEND_CONTAINER:-backend}"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"
umask 077

# Credentials are read inside the container, so they never appear in the host's process list.
docker exec "$DB_CONTAINER" sh -c '
  if [ -n "${MONGO_INITDB_ROOT_USERNAME:-}" ]; then
    exec mongodump --quiet --archive --gzip \
      --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" \
      --authenticationDatabase admin
  fi
  exec mongodump --quiet --archive --gzip
' > "$BACKUP_DIR/mongo-$STAMP.archive.gz"

docker exec "$BACKEND_CONTAINER" tar -czf - -C /data uploads > "$BACKUP_DIR/uploads-$STAMP.tar.gz"

find "$BACKUP_DIR" -type f \( -name 'mongo-*.archive.gz' -o -name 'uploads-*.tar.gz' \) \
  -mtime +"$RETENTION_DAYS" -delete

echo "Backup written to $BACKUP_DIR (mongo-$STAMP.archive.gz, uploads-$STAMP.tar.gz)"
