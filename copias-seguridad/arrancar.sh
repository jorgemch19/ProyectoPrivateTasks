#!/bin/sh
# Arranque del contenedor de copias.
#
# crond lanza las tareas programadas SIN las variables de entorno del
# contenedor (PGHOST, PGPASSWORD...). Por eso se guardan aquí en un archivo
# que solo puede leer root, y el comando "copia" lo carga al empezar.

set -eu

umask 077
export -p | grep -E "^export (PG[A-Z]+|TZ)=" > /etc/copias.env

echo "Copias automáticas: cada día a las 4:00 (hora del contenedor: $(date '+%H:%M %Z'))."

# exec: crond sustituye a este script y queda como proceso principal.
# -f: en primer plano (si no, el contenedor terminaría). -l 8: solo avisos.
exec crond -f -l 8
