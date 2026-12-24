# Publicar www.dizgo.app en el VPS (solo la web)

La app (`app.dizgo.app`) **sigue en Vercel**. Esto mueve únicamente el sitio estático.
El agendamiento sigue funcionando porque la API (`app.dizgo.app`) ya acepta peticiones desde `https://www.dizgo.app`.

## ¿Tu VPS ya tiene un Caddy en Docker (n8n, chatbot)?
Si `instalar.sh` se detiene diciendo que los puertos 80/443 están ocupados por `docker-proxy`, usa en su lugar:

```bash
rm -rf /tmp/dizgo-kit && git clone -q https://github.com/joantorres9-sketch/dizgo-home.git /tmp/dizgo-kit && bash /tmp/dizgo-kit/deploy/vps/instalar-caddy.sh
```

Levanta un contenedor `dizgo-web` con el sitio, lo conecta a la red del Caddy existente y **añade** al final de su Caddyfile los bloques de `www.dizgo.app` y `dizgo.app` (con copia de respaldo). Valida antes de recargar; si falla, restaura el respaldo. No reinicia n8n ni el chatbot. HTTPS lo saca Caddy solo cuando el DNS apunte al VPS (no hace falta `--ssl`).

Para quitarlo: borra el bloque entre `# >>> DIZGO web` y `# <<< DIZGO web` del Caddyfile, recarga Caddy y `docker rm -f dizgo-web`.

## Qué hace `instalar.sh`
1. Revisa quién ocupa los puertos 80/443. Si es otro programa distinto de nginx (Docker, Caddy, Traefik), **se detiene sin tocar nada**.
2. Instala nginx y git si faltan.
3. Descarga el sitio (rama `main`) en `/var/www/dizgo-home`.
4. Crea un sitio nginx propio (`/etc/nginx/sites-available/dizgo-home`) solo para `dizgo.app` y `www.dizgo.app`, con las mismas cabeceras que en Vercel. No toca otros sitios.
5. Valida (`nginx -t`) y recarga nginx.
6. Programa una actualización automática cada 10 minutos desde GitHub. Lo que se publique en `main` aparece solo.
7. Con `--ssl`, saca el certificado HTTPS con Let's Encrypt, pero solo si el DNS ya apunta al VPS.

## Pasos

**1. Entra al VPS por SSH** (los datos están en Namecheap → Hosting/VPS → Manage):

```bash
ssh root@IP_DEL_VPS
```

**2. Descarga el kit y ejecútalo** (todavía en HTTP; el sitio real sigue en Vercel):

```bash
git clone -q https://github.com/joantorres9-sketch/dizgo-home.git /tmp/dizgo-kit && sudo bash /tmp/dizgo-kit/deploy/vps/instalar.sh
```

Debe terminar con `HTTP 200` en las dos pruebas.

**3. Prueba antes de cambiar el DNS** (desde tu PC, cambiando IP_DEL_VPS):

```bash
curl -s -o /dev/null -w "%{http_code}\n" -H "Host: www.dizgo.app" http://IP_DEL_VPS/
```

**4. Cambia el DNS en Namecheap** → Domain List → dizgo.app → Advanced DNS:

| Tipo | Host | Valor | TTL |
|---|---|---|---|
| A | `@` | IP_DEL_VPS | 5 min |
| A | `www` | IP_DEL_VPS | 5 min |

- Borra los registros de Vercel para `@` y `www` (A `76.76.21.21` / CNAME `cname.vercel-dns.com`).
- **No toques** el registro de `app` (la app sigue en Vercel) ni los de correo (MX/TXT).
- Si el dominio usa los nameservers de Vercel, el cambio se hace en Vercel → Domains, no en Namecheap.

**5. Cuando `www.dizgo.app` ya resuelva a la IP del VPS** (5–30 min), activa HTTPS:

```bash
sudo bash /tmp/dizgo-kit/deploy/vps/instalar.sh --ssl
```

## Volver atrás
Vuelve a poner los registros DNS de Vercel. El proyecto `dizgo-home` en Vercel queda intacto.

## Comandos útiles

```bash
sudo dizgo-home-actualizar
```

```bash
tail /var/log/dizgo-home.log
```
