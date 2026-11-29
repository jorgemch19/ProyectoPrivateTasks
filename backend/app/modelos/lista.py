import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.basedatos import Base


class Lista(Base):
    """Tabla `listas`.

    Fase 1: nombre y posición.
    Fase 7: modo de orden.
    Icono, color y visibilidad se añadirán en otras fases con nuevas migraciones.
    """

    __tablename__ = "listas"
    # Segunda red de seguridad: PostgreSQL no deja guardar otro modo de orden.
    __table_args__ = (
        CheckConstraint(
            "modo_orden IN ('manual', 'fecha')", name="ck_listas_modo_orden"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    nombre: Mapped[str] = mapped_column(String(100))
    # Orden de las columnas, de izquierda a derecha (0, 1, 2...).
    posicion: Mapped[int]
    # Cómo se ordenan sus tareas: "manual" (arrastrando) o "fecha".
    # Cambiar a "fecha" no borra el orden manual: las posiciones se conservan.
    modo_orden: Mapped[str] = mapped_column(
        String(10), default="manual", server_default="manual"
    )

    creada_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    actualizada_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    # Borrado suave: si tiene fecha, la lista está borrada (pero la fila sigue).
    borrada_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
