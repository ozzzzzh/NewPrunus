#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/skilltrail}"
DB="${SKILLTRAIL_DB:-$APP_DIR/data/skilltrail.sqlite}"
BACKUP_DIR="${BACKUP_DIR:-$APP_DIR/backups}"

mkdir -p "$BACKUP_DIR"
sqlite3 "$DB" ".backup '$BACKUP_DIR/skilltrail-$(date +%F-%H%M%S).sqlite'"
find "$BACKUP_DIR" -maxdepth 1 -name 'skilltrail-*.sqlite' -mtime +14 -delete
