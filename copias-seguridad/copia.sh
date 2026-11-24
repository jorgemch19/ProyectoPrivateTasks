#!/bin/sh
# Hace una copia de seguridad de toda la base de datos.
#
# Uso (en el servidor):  docker compose exec copias copia
#
# Crea /copias/privatetasks-AAAA-MM-DD-HHMM.dump y después borra las copias
# de más de 14 días. Si la copia falla, no se borra ninguna antigua.

set -eu

# Las variables de conexión (PGHOST, PGUSER...) cuando lo lanza crond.
if [ -f /etc/copias.env ]; then
  . /etc/copias.env
fi

CARPETA=/copias
DIAS=14

archivo="$CARPETA/privatetasks-$(date +%Y-%m-%d-%H%M).dump"

# Se escribe primero con otro nombre y se renombra al terminar: así nunca
# queda a medias un archivo que parezca una copia buena.
# --format=custom: comprimido, y permite recuperar con pg_restore.
pg_dump --format=custom --file="$archivo.parcial"
mv "$archivo.parcial" "$archivo"

echo "$(date '+%Y-%m-%d %H:%M') Copia hecha: $(basename "$archivo") ($(du -h "$archivo" | cut -f1))"

# Borra las de más de 14 días (-mtime +13: con 14 días cumplidos o más).
find "$CARPETA" -name 'privatetasks-*.dump' -mtime +$((DIAS - 1)) -print -delete |
  sed 's|^.*/|    Borrada por antigua: |'
