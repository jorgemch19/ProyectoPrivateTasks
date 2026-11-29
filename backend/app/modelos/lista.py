import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, String, func, select
from sqlalchemy.orm import Mapped, column_property, mapped_column

from app.basedatos import Base
from app.modelos.tarea import Tarea


class Lista(Base):
    """Tabla `listas`.

    Fase 1: nombre y posición.
    Fase 7: modo de orden.
    Fase 8: icono, color, visible y el contador de pendientes.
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

    # Fase 8. El icono es un nombre de Lucide ("graduation-cap") y el color,
    # un nombre de la paleta ("azul"; ver servicios/paleta.py). No hay CHECK
    # en la base de datos: los valores los comprueba el esquema (422), y el
    # frontend pinta el icono y el color por defecto si no conoce alguno.
    icono: Mapped[str] = mapped_column(String(50), server_default="list-checks")
    color: Mapped[str] = mapped_column(String(20), server_default="azul")
    # Una lista oculta no se ve como columna, pero sigue en el panel izquierdo.
    visible: Mapped[bool] = mapped_column(default=True, server_default="true")

    creada_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    actualizada_en: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    # Borrado suave: si tiene fecha, la lista está borrada (pero la fila sigue).
    borrada_en: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Cuántas tareas principales pendientes tiene (spec: sin contar subtareas).
    # No es una columna de la tabla: es una "columna calculada". SQLAlchemy la
    # convierte en una subconsulta, SELECT count(*) FROM tareas WHERE ..., que
    # va dentro del mismo SELECT de las listas: una sola consulta para todas.
    # "deferred": no se calcula siempre que se carga una lista (las tareas
    # cargan su lista a menudo), solo cuando se pide (ver listar_listas).
    pendientes: Mapped[int] = column_property(
        select(func.count(Tarea.id))
        .where(
            Tarea.lista_id == id,
            Tarea.tarea_padre_id.is_(None),
            Tarea.completada.is_(False),
            Tarea.borrada_en.is_(None),
        )
        .correlate_except(Tarea)
        .scalar_subquery(),
        deferred=True,
    )
