# Contenedor de COPIAS DE SEGURIDAD (solo en producción, ver compose.prod.yml).
#
# Parte de la misma imagen que la base de datos (postgres:17-alpine) para que
# pg_dump y pg_restore sean de la misma versión que el servidor PostgreSQL.
# No arranca ninguna base de datos: solo crond, el "reloj" que lanza la copia
# automática cada día. También trae los comandos "copia" y "restaurar".

FROM postgres:17-alpine

COPY copia.sh /usr/local/bin/copia
COPY restaurar.sh /usr/local/bin/restaurar
COPY arrancar.sh /usr/local/bin/arrancar
# Horario de crond (formato cron): a qué hora se hace la copia automática.
COPY horario /etc/crontabs/root

RUN chmod +x /usr/local/bin/copia /usr/local/bin/restaurar /usr/local/bin/arrancar

# Sustituye el arranque normal de la imagen (que pondría en marcha PostgreSQL).
ENTRYPOINT ["arrancar"]
