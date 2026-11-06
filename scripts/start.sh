#!/bin/sh
set -e
mkdir -p /data/uploads /data/backups
if [ -z "$LITESTREAM_BUCKET" ]; then
  exec node server/index.js
fi
for db in content users; do
  litestream restore -if-db-not-exists -if-replica-exists -config /etc/litestream.yml "/data/$db.db"
done
exec litestream replicate -config /etc/litestream.yml -exec "node server/index.js"
