import uuid
from datetime import date, datetime, time

from sqlalchemy import DateTime, ForeignKey, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.basedatos import Base


class Tarea(Base):
    """Tabla `tareas`.

    Fase 1: título, completada y posición.
    Fase 3: descripción, fecha, hora y favorita.
    Fase 5: tarea padre (subtareas).
    """

    __tablename__ = "tareas"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # A qué lista pertenece. "index" acelera buscar las tareas de una lista.
    lista_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("listas.id"), index=True)
    # Si es una subtarea, su tarea padre (otra fila de esta misma tabla).
    # Vacío (None) = tarea principal. Solo hay un nivel: la tarea padre nunca
    # es a su vez una subtarea (lo comprueba el servicio al crear).
    tarea_padre_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("tareas.id"), index=True
    )
    titulo: Mapped[str] = mapped_column(String(500))
    # Texto libre. Sin descripción = texto vacío (nunca NULL).
    descripcion: Mapped[str] = mapped_column(Text, default="", server_default="")

    # Fecha y hora "de reloj", tal como se escriben, sin zona horaria.
    # La hora es opcional, pero solo puede haber hora si hay fecha.
    fecha: Mapped[date | None]
    hora: Mapped[time | None]

    completada: Mapped[bool] = mapped_column(default=False, server_default="false")
    completada_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Cuándo se marcó como favorita: la vista Favoritas (fase 9) ordena por esto.
    favorita: Mapped[bool] = mapped_column(default=False, server_default="false")
    favorita_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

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
