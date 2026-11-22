import uuid
from datetime import datetime

from sqlalchemy import DateTime, Index, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.basedatos import Base


class SesionAcceso(Base):
    """Tabla `sesiones`: cada fila es un dispositivo con la sesión iniciada.

    Se llama SesionAcceso (y no Sesion) para no confundirla con la "sesión" de
    SQLAlchemy (SesionBD), que es la conversación con la base de datos.
    """

    __tablename__ = "sesiones"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # Huella (SHA-256) del código que lleva la cookie. El código en sí NO se
    # guarda: si alguien copiara la base de datos, no podría usar las sesiones.
    # "unique" + "index": no puede haber dos iguales y se encuentra rápido.
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    # Navegador y sistema (User-Agent), para "Dispositivos conectados" (fase 12).
    dispositivo: Mapped[str] = mapped_column(String(500))

    creada_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    ultimo_uso: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    # Se alarga 30 días cada vez que se usa la app (spec: "se renueva con el uso").
    caduca_en: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class IntentoFallido(Base):
    """Tabla `intentos_fallidos`: un inicio de sesión que ha fallado.

    Sirve para el bloqueo: demasiados fallos desde la misma IP en un minuto.
    """

    __tablename__ = "intentos_fallidos"
    # Índice para contar rápido "fallos de esta IP desde tal momento".
    __table_args__ = (Index("ix_intentos_fallidos_ip_momento", "ip", "momento"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # 45 caracteres: lo que ocupa la IPv6 más larga escrita como texto.
    ip: Mapped[str] = mapped_column(String(45))
    momento: Mapped[datetime] = mapped_column(DateTime(timezone=True))
