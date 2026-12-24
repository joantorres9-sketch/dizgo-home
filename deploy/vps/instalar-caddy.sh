#!/usr/bin/env bash
# Publica www.dizgo.app en un VPS donde YA hay un Caddy en Docker ocupando 80/443
# (por ejemplo el de n8n). No instala otro servidor web en el host ni toca n8n/chatbot:
#  - levanta un contenedor pequeño "dizgo-web" (nginx:alpine) con el sitio
#  - lo conecta a la red del Caddy existente
#  - AÑADE al final del Caddyfile los bloques de dizgo.app / www.dizgo.app (con copia de respaldo)
#  - valida y recarga Caddy sin reiniciarlo (si la validación falla, restaura el respaldo)
# Uso (como root):  bash instalar-caddy.sh
set -euo pipefail

REPO="https://github.com/joantorres9-sketch/dizgo-home.git"
WEBROOT="/var/www/dizgo-home"
WEB="dizgo-web"
MARCA="# >>> DIZGO web (www.dizgo.app)"

[ "$(id -u)" -eq 0 ] || { echo "Ejecuta como root."; exit 1; }
command -v docker >/dev/null || { echo "No encuentro Docker."; exit 1; }

echo "==> 1/6 Buscando el Caddy que atiende el puerto 443"
CADDY="$(docker ps --format '{{.Names}} {{.Image}} {{.Ports}}' | awk '/caddy/ && /:443->/ {print $1; exit}')"
[ -n "$CADDY" ] || { echo "!! No encontré un contenedor Caddy publicando el 443."; exit 2; }
# Ruta del Caddyfile DENTRO del contenedor (por defecto /etc/caddy/Caddyfile, o la que diga --config)
CMD="$(docker inspect -f '{{join .Config.Cmd " "}} {{join .Config.Entrypoint " "}}' "$CADDY")"
CFG_IN="$(echo "$CMD" | grep -oE -- '--config[ =][^ ]+' | head -1 | sed -E 's/--config[ =]//')"
CFG_IN="${CFG_IN:-/etc/caddy/Caddyfile}"
# Buscar qué carpeta/archivo del host está montado ahí (archivo directo o carpeta que lo contiene)
CFG=""
while IFS='|' read -r SRC DST; do
  [ -z "$DST" ] && continue
  if [ "$DST" = "$CFG_IN" ]; then CFG="$SRC"; break; fi
  case "$CFG_IN" in "$DST"/*) CFG="$SRC${CFG_IN#"$DST"}"; break;; esac
done < <(docker inspect -f '{{range .Mounts}}{{.Source}}|{{.Destination}}{{"\n"}}{{end}}' "$CADDY")
if [ -z "$CFG" ] || [ ! -f "$CFG" ]; then
  echo "!! No encontré en el host el Caddyfile que usa $CADDY (dentro: $CFG_IN)."
  echo "   Montajes del contenedor:"
  docker inspect -f '{{range .Mounts}}   {{.Type}}  {{.Source}} -> {{.Destination}}{{"\n"}}{{end}}' "$CADDY"
  echo "   Comando: $CMD"
  exit 2
fi
RED="$(docker inspect -f '{{range $k,$v := .NetworkSettings.Networks}}{{$k}} {{end}}' "$CADDY" | awk '{print $1}')"
echo "    Caddy: $CADDY | Caddyfile: $CFG | red: $RED"

echo "==> 2/6 Descargando el sitio en $WEBROOT"
if [ -d "$WEBROOT/.git" ]; then
  git -C "$WEBROOT" fetch -q --depth 1 origin main && git -C "$WEBROOT" reset -q --hard origin/main
else
  rm -rf "$WEBROOT"; git clone -q --depth 1 "$REPO" "$WEBROOT"
fi
chmod -R a+rX "$WEBROOT"
echo "    versión: $(git -C "$WEBROOT" log --oneline -1)"

echo "==> 3/6 Levantando el contenedor $WEB"
mkdir -p /etc/dizgo-web
cat > /etc/dizgo-web/default.conf <<'NGX'
server {
    listen 80 default_server;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;
    charset utf-8;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Cache-Control "public, max-age=3600" always;
    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml text/plain;
    location ~ /\. { return 404; }
    location ~ ^/(deploy|README\.md|vercel\.json) { return 404; }
    location ~ ^/tools/.*(?<!\.html)$ { return 404; }
    location / { try_files $uri $uri/ $uri.html =404; }
}
NGX
docker rm -f "$WEB" >/dev/null 2>&1 || true
docker run -d --name "$WEB" --restart unless-stopped --network "$RED" \
  -v "$WEBROOT":/usr/share/nginx/html:ro \
  -v /etc/dizgo-web/default.conf:/etc/nginx/conf.d/default.conf:ro \
  --log-opt max-size=10m --log-opt max-file=3 \
  nginx:alpine >/dev/null
sleep 2
docker exec "$CADDY" wget -q -O /dev/null "http://$WEB/" && echo "    Caddy ya ve la web por dentro: OK"

echo "==> 4/6 Añadiendo www.dizgo.app al Caddyfile (respaldo incluido)"
if grep -qF "$MARCA" "$CFG"; then
  echo "    Ya estaba añadido: no lo repito."
else
  cp -p "$CFG" "$CFG.respaldo-$(date +%Y%m%d-%H%M%S)"
  cat >> "$CFG" <<CAD

$MARCA
www.dizgo.app {
	encode gzip
	reverse_proxy $WEB:80
}

dizgo.app {
	redir https://www.dizgo.app{uri} permanent
}
# <<< DIZGO web
CAD
fi

echo "==> 5/6 Validando y recargando Caddy (sin reiniciar n8n ni el chatbot)"
if ! docker exec "$CADDY" caddy validate --config "$CFG_IN" --adapter caddyfile >/dev/null 2>&1; then
  echo "!! El Caddyfile no validó. Restauro el respaldo y no cambio nada."
  ULT="$(ls -t "$CFG".respaldo-* | head -1)"; cat "$ULT" > "$CFG"
  docker exec "$CADDY" caddy validate --config "$CFG_IN" --adapter caddyfile || true
  exit 3
fi
docker exec "$CADDY" caddy reload --config "$CFG_IN" --adapter caddyfile
echo "    Caddy recargado."

echo "==> 6/6 Actualización automática cada 10 min desde GitHub"
cat > /usr/local/bin/dizgo-home-actualizar <<'UPD'
#!/usr/bin/env bash
set -e
cd /var/www/dizgo-home
A="$(git rev-parse HEAD)"
git fetch -q --depth 1 origin main && git reset -q --hard origin/main && chmod -R a+rX .
[ "$A" != "$(git rev-parse HEAD)" ] && echo "$(date -Is) $(git log --oneline -1)" >> /var/log/dizgo-home.log
exit 0
UPD
chmod 755 /usr/local/bin/dizgo-home-actualizar
echo "*/10 * * * * root /usr/local/bin/dizgo-home-actualizar >/dev/null 2>&1" > /etc/cron.d/dizgo-home

echo
echo "LISTO. IP de este VPS: $(curl -s https://api.ipify.org || echo '?')"
echo "Siguiente paso: en Namecheap apunta los registros A de @ y www a esa IP."
echo "Caddy sacará el certificado HTTPS solo, unos minutos después de que el DNS cambie."
