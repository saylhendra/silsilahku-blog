#!/usr/bin/env sh
# Daily database + photo backup. Cron example (root):
#   15 2 * * * /opt/silsilahku/deploy/backup.sh >> /var/log/silsilahku-backup.log 2>&1
# Copy /var/backups/silsilahku off the VPS too (e.g. rclone to cloud storage).
set -eu
cd /opt/silsilahku
DEST=/var/backups/silsilahku
STAMP=$(date +%Y%m%d-%H%M)
mkdir -p "$DEST"
docker compose -f docker-compose.prod.yml exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$DEST/db-$STAMP.dump"
docker compose -f docker-compose.prod.yml exec -T app tar -C /data -czf - uploads > "$DEST/uploads-$STAMP.tgz"
find "$DEST" -type f -mtime +14 -delete
echo "backup ok $STAMP"
