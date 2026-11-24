#!/bin/sh
# Recupera una copia de seguridad: SUSTITUYE todos los datos actuales.
#
# Uso (en el servidor):
#   docker compose exec copias restaurar                       → lista las copias
#   docker compose exec copias restaurar privatetasks-....dump → la recupera
#
# Se hace en una sola transacción: si algo falla a mitad, la base de datos
# se queda exactamente como estaba.

set -eu

if [ -f /etc/copias.env ]; then
  . /etc/copias.env
fi

CARPETA=/copias

if [ $# -ne 1 ]; then
  echo "Uso: restaurar NOMBRE-DE-LA-COPIA"
  echo
  echo "Copias disponibles (la más reciente, al final):"
  ls -1tr "$CARPETA" | grep '\.dump$' | sed 's/^/    /' || echo "    (ninguna)"
  exit 1
fi

# Vale el nombre solo (privatetasks-....dump) o la ruta completa.
archivo="$1"
if [ ! -f "$archivo" ]; then
  archivo="$CARPETA/$1"
fi
if [ ! -f "$archivo" ]; then
  echo "No existe la copia: $1"
  exit 1
fi

echo "Vas a SUSTITUIR todos los datos actuales por la copia:"
echo "    $(basename "$archivo")"
printf "Escribe SI (en mayúsculas) para continuar: "
read -r respuesta
if [ "$respuesta" != "SI" ]; then
  echo "Cancelado. No se ha cambiado nada."
  exit 1
fi

# --clean --if-exists: borra primero las tablas que haya, para dejarlas
#                      exactamente como en la copia.
# --no-owner:          no intenta cambiar el dueño de las tablas.
# --single-transaction: todo o nada.
pg_restore --clean --if-exists --no-owner --single-transaction \
  --dbname="$PGDATABASE" "$archivo"

echo "Copia recuperada."
echo "Ahora reinicia el backend para que ponga las tablas al día si la copia"
echo "es de una versión anterior:  docker compose restart backend"
