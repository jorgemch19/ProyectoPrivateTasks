"""Conexión con PostgreSQL.

- `motor`: mantiene las conexiones abiertas con la base de datos.
- `SesionLocal`: fabrica "sesiones". Una sesión es una conversación con la base
  de datos: se leen y cambian objetos y al final se guarda todo junto (commit).
- `Base`: la clase de la que heredan todos los modelos (las tablas).
- `obtener_sesion`: da una sesión nueva a cada petición y la cierra al acabar.
"""

from collections.abc import Iterator

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import config

motor = create_engine(config.database_url)

SesionLocal = sessionmaker(bind=motor, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def obtener_sesion() -> Iterator[Session]:
    with SesionLocal() as sesion:
        yield sesion
