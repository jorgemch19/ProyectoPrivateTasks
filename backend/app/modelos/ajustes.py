from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.basedatos import Base

# La única fila de la tabla siempre tiene este id.
ID_AJUSTES = 1


class Ajustes(Base):
    """Tabla `ajustes` (fase 12): tema, idioma y zona horaria.

    Tiene UNA SOLA FILA, porque la app es de un solo usuario. Se guardan en el
    servidor para que sean iguales en todos los dispositivos (spec, «Ajustes»).

    - `tema`: "claro", "oscuro" o "automatico" (según el sistema; por defecto).
    - `idioma` y `zona_horaria`: vacíos (None) = todavía sin elegir. La primera
      vez, el frontend guarda los del navegador (decisión 33).
    """

    __tablename__ = "ajustes"
    __table_args__ = (
        # Fila única: PostgreSQL no deja guardar otra con un id distinto.
        CheckConstraint(f"id = {ID_AJUSTES}", name="ck_ajustes_fila_unica"),
        # Segunda red de seguridad, como en el modo de orden de las listas.
        CheckConstraint(
            "tema IN ('claro', 'oscuro', 'automatico')", name="ck_ajustes_tema"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True, default=ID_AJUSTES)
    tema: Mapped[str] = mapped_column(String(10), server_default="automatico")
    # "es" o "en". Lo comprueba el esquema (422), igual que los colores.
    idioma: Mapped[str | None] = mapped_column(String(2))
    # Un nombre del catálogo de zonas horarias (IANA): "Europe/Madrid".
    zona_horaria: Mapped[str | None] = mapped_column(String(64))

    actualizada_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
