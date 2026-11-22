import uuid
from datetime import datetime

from sqlalchemy import DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.basedatos import Base


class Lista(Base):
    """Tabla `listas`. En esta fase solo tiene nombre y posición.

    Icono, color, visibilidad y modo de orden se añadirán en otras fases
    con nuevas migraciones.
    """

    __tablename__ = "listas"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    nombre: Mapped[str] = mapped_column(String(100))
    # Orden de las columnas, de izquierda a derecha (0, 1, 2...).
    posicion: Mapped[int]

    creada_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    actualizada_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    # Borrado suave: si tiene fecha, la lista está borrada (pero la fila sigue).
    borrada_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
