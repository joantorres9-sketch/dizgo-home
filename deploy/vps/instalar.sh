#!/usr/bin/env bash
# Instala el sitio público de DIZGO (www.dizgo.app) en un VPS Ubuntu/Debian con nginx.
# Uso:  sudo bash instalar.sh            -> instala/actualiza el sitio en HTTP
#       sudo bash instalar.sh --ssl      -> además pide el certificado HTTPS (DNS ya apuntando al VPS)
# Es seguro repetirlo. No modifica otros sitios de nginx ni detiene otros servicios.
set -euo pipefail

REPO="https://github.com/joantorres9-sketch/dizgo-home.git"
RAMA="main"
WEBROOT="/var/www/dizgo-home"
SITIO="dizgo-home"
EMAIL_SSL="${EMAIL_SSL:-}"   # opcional: EMAIL_SSL=tu@correo sudo -E bash instalar.sh --ssl

[ "$(id -u)" -eq 0 ] || { echo "Ejecuta con sudo."; exit 1; }
command -v apt-get >/dev/null || { echo "Este script es para Ubuntu/Debian (apt)."; exit 1; }

echo "==> 1/6 Revisando quién usa los puertos 80/443"
OCUPA="$(ss -ltnpH '( sport = :80 or sport = :443 )' 2>/dev/null || true)"
if [ -n "$OCUPA" ] && ! echo "$OCUPA" | grep -q nginx; then
  echo "!! Los puertos 80/443 están ocupados por otro programa (no nginx):"
  echo "$OCUPA"
  echo "!! Puede ser Docker, Caddy o Traefik de otro proyecto. No continúo para no romperlo."
  echo "!! Revisa con: docker ps   y   ss -ltnp | grep -E ':80|:443'"
  exit 2
fi

echo "==> 2/6 Instalando nginx y git (si faltan)"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq nginx git >/dev/null

echo "==> 3/6 Descargando el sitio en $WEBROOT"
if [ -d "$WEBROOT/.git" ]; then
  git -C "$WEBROOT" fetch -q origin "$RAMA"
  git -C "$WEBROOT" reset -q --hard "origin/$RAMA"
else
  rm -rf "$WEBROOT"
  git clone -q --depth 1 -b "$RAMA" "$REPO" "$WEBROOT"
fi
chown -R www-data:www-data "$WEBROOT"
echo "    versión: $(git -C "$WEBROOT" log --oneline -1)"

echo "==> 4/6 Configurando nginx (solo dizgo.app / www.dizgo.app)"
DIR="$(cd "$(dirname "$0")" && pwd)"
CONF_SRC="$DIR/nginx-dizgo-home.conf"
[ -f "$CONF_SRC" ] || CONF_SRC="$WEBROOT/deploy/vps/nginx-dizgo-home.conf"
CONF_DST="/etc/nginx/sites-available/$SITIO"
if [ -f "$CONF_DST" ] && grep -q "managed by Certbot" "$CONF_DST"; then
  echo "    Ya tiene HTTPS de Certbot: conservo la configuración actual."
else
  sed "s#__WEBROOT__#$WEBROOT#g" "$CONF_SRC" > "$CONF_DST"
fi
ln -sf "$CONF_DST" "/etc/nginx/sites-enabled/$SITIO"

echo "==> 5/6 Validando y recargando nginx"
nginx -t
systemctl enable --now nginx >/dev/null 2>&1 || true
systemctl reload nginx

echo "==> 6/6 Prueba local"
curl -s -o /dev/null -w "    www.dizgo.app -> HTTP %{http_code}\n" -H "Host: www.dizgo.app" http://127.0.0.1/
curl -s -o /dev/null -w "    /blog/        -> HTTP %{http_code}\n" -H "Host: www.dizgo.app" http://127.0.0.1/blog/

if [ "${1:-}" = "--ssl" ]; then
  IP="$(curl -s https://api.ipify.org || true)"
  for d in dizgo.app www.dizgo.app; do
    R="$(getent ahostsv4 "$d" | awk 'NR==1{print $1}')"
    if [ "$R" != "$IP" ]; then
      echo "!! $d apunta a '$R' y este VPS es '$IP'. Cambia el DNS primero y espera a que propague."
      exit 3
    fi
  done
  apt-get install -y -qq certbot python3-certbot-nginx >/dev/null
  if [ -n "$EMAIL_SSL" ]; then M=(-m "$EMAIL_SSL"); else M=(--register-unsafely-without-email); fi
  certbot --nginx -n --agree-tos "${M[@]}" --redirect -d www.dizgo.app -d dizgo.app
  systemctl reload nginx
  echo "==> HTTPS listo: https://www.dizgo.app"
fi

# Actualización automática cada 10 minutos (trae lo último de main)
install -m 755 "$WEBROOT/deploy/vps/actualizar.sh" /usr/local/bin/dizgo-home-actualizar 2>/dev/null \
  || install -m 755 "$DIR/actualizar.sh" /usr/local/bin/dizgo-home-actualizar
echo "*/10 * * * * root /usr/local/bin/dizgo-home-actualizar >/dev/null 2>&1" > /etc/cron.d/dizgo-home
echo "Listo. El sitio se actualiza solo cada 10 min desde GitHub (main)."
