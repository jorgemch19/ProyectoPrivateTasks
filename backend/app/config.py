"""Configuración del backend, leída de las variables de entorno.

Docker Compose pasa estas variables al contenedor (ver compose.yml).
Pydantic comprueba que existen: si falta DATABASE_URL, el backend no arranca
y dice claramente qué falta.
"""

from pydantic_settings import BaseSettings


class Configuracion(BaseSettings):
    # Dirección de la base de datos, por ejemplo:
    # postgresql+psycopg://usuario:contraseña@db:5432/privatetasks
    database_url: str

    # Base de datos solo para las pruebas automáticas.
    test_database_url: str | None = None


config = Configuracion()
