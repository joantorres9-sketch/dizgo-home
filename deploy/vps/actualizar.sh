#!/usr/bin/env bash
# Trae la última versión de main del sitio. Lo ejecuta cron cada 10 min.
set -euo pipefail
WEBROOT="/var/www/dizgo-home"
cd "$WEBROOT"
ANTES="$(git rev-parse HEAD)"
git fetch -q --depth 1 origin main
git reset -q --hard origin/main
chown -R www-data:www-data "$WEBROOT"
[ "$ANTES" != "$(git rev-parse HEAD)" ] && echo "$(date -Is) actualizado a $(git log --oneline -1)" >> /var/log/dizgo-home.log
exit 0
