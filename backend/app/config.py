"""Configuración del backend, leída de las variables de entorno.

Docker Compose pasa estas variables al contenedor (ver compose.yml).
Pydantic comprueba que existen: si falta DATABASE_URL, el backend no arranca
y dice claramente qué falta.
"""

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings


class Configuracion(BaseSettings):
    # Dirección de la base de datos, por ejemplo:
    # postgresql+psycopg://usuario:contraseña@db:5432/privatetasks
    database_url: str

    # Base de datos solo para las pruebas automáticas.
    test_database_url: str | None = None

    # Inicio de sesión (spec: no hay registro; el usuario y el hash de la
    # contraseña van en el .env). El hash se genera con:
    #   docker compose run --rm backend python -m app.comandos.crear_hash
    app_usuario: str = Field(min_length=1)
    app_hash_contrasena: str = Field(min_length=1)

    # Marca "Secure" de la cookie de sesión: solo viaja por HTTPS.
    # En el VPS, siempre true. En tu ordenador (http://localhost), false.
    cookie_segura: bool = True

    # De quién se fía el backend cuando dice "la IP real del navegador es X"
    # (cabecera X-Forwarded-For). Es lo mismo que la opción
    # --forwarded-allow-ips de Uvicorn: IP o redes separadas por comas.
    # "*" = de todos: vale cuando al backend solo llega Caddy (o Vite).
    # En docker-compose.vps.yml, solo la red interna de la app.
    ips_proxy_confianza: str = "*"

    @field_validator("app_hash_contrasena")
    @classmethod
    def comprobar_hash(cls, valor: str) -> str:
        # Un hash de Argon2 empieza por "$argon2". Si no, casi seguro que se
        # pegó sin las comillas simples y Docker Compose se comió los "$".
        if not valor.startswith("$argon2"):
            raise ValueError(
                "APP_HASH_CONTRASENA no parece un hash de Argon2. Genéralo con "
                "'python -m app.comandos.crear_hash' y pégalo en el .env "
                "entre comillas simples."
            )
        return valor


config = Configuracion()
