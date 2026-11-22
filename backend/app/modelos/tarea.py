import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.basedatos import Base


class Tarea(Base):
    """Tabla `tareas`. En esta fase: título, completada y posición.

    Descripción, fecha, favorita y tarea padre llegarán en otras fases.
    """

    __tablename__ = "tareas"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # A qué lista pertenece. "index" acelera buscar las tareas de una lista.
    lista_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("listas.id"), index=True)
    titulo: Mapped[str] = mapped_column(String(500))

    completada: Mapped[bool] = mapped_column(default=False, server_default="false")
    completada_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Orden dentro de la lista: el número más pequeño va primero.
    posicion: Mapped[int]

    creada_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    actualizada_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    # Borrado suave: si tiene fecha, la tarea está borrada (pero la fila sigue).
    borrada_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
