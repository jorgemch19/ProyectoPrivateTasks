"""Alembic ejecuta este archivo cada vez que aplica o revierte migraciones."""

from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine

from app import modelos  # noqa: F401  (registra todas las tablas en Base)
from app.basedatos import Base
from app.config import config

alembic_config = context.config

if alembic_config.config_file_name is not None:
    fileConfig(alembic_config.config_file_name)

# Las tablas tal como están definidas en app/modelos.
# `alembic check` y `--autogenerate` las comparan con la base de datos real.
target_metadata = Base.metadata

# Las pruebas automáticas pasan su propia dirección (la base de datos de pruebas).
# Si no, se usa la de DATABASE_URL.
url = alembic_config.attributes.get("url") or config.database_url


def ejecutar_migraciones() -> None:
    motor = create_engine(url)
    with motor.connect() as conexion:
        context.configure(connection=conexion, target_metadata=target_metadata)
        # Cada migración se aplica dentro de una transacción: todo o nada.
        with context.begin_transaction():
            context.run_migrations()
    motor.dispose()


ejecutar_migraciones()
