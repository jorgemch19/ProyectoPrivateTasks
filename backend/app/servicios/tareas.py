import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modelos import Tarea
from app.servicios import NoEncontrada
from app.servicios.listas import obtener_lista


def listar_tareas(sesion: Session, lista_id: uuid.UUID) -> list[Tarea]:
    """Las tareas no borradas de una lista.

    Orden: primero las pendientes, por posición (orden manual).
    Después las completadas, la completada más recientemente primero.
    """
    obtener_lista(sesion, lista_id)  # 404 si la lista no existe
    consulta = (
        select(Tarea)
        .where(Tarea.lista_id == lista_id, Tarea.borrada_en.is_(None))
        .order_by(
            Tarea.completada,  # False (pendientes) antes que True
            Tarea.completada_en.desc(),
            Tarea.posicion,
        )
    )
    return list(sesion.scalars(consulta))


def obtener_tarea(sesion: Session, tarea_id: uuid.UUID) -> Tarea:
    """Una tarea no borrada, o NoEncontrada."""
    tarea = sesion.get(Tarea, tarea_id)
    if tarea is None or tarea.borrada_en is not None:
        raise NoEncontrada("La tarea no existe")
    return tarea


def crear_tarea(sesion: Session, lista_id: uuid.UUID, titulo: str) -> Tarea:
    """Crea una tarea. Regla del spec: una tarea nueva aparece la primera.

    Para eso recibe una posición menor que la de todas las demás de su lista.
    """
    obtener_lista(sesion, lista_id)
    primera = sesion.scalar(
        select(func.min(Tarea.posicion)).where(
            Tarea.lista_id == lista_id, Tarea.borrada_en.is_(None)
        )
    )
    tarea = Tarea(
        lista_id=lista_id,
        titulo=titulo,
        posicion=0 if primera is None else primera - 1,
    )
    sesion.add(tarea)
    sesion.commit()
    return tarea


def cambiar_tarea(
    sesion: Session, tarea_id: uuid.UUID, completada: bool | None
) -> Tarea:
    """Cambia lo que se haya enviado. Al completar se guarda cuándo."""
    tarea = obtener_tarea(sesion, tarea_id)
    if completada is not None and completada != tarea.completada:
        tarea.completada = completada
        tarea.completada_en = datetime.now(UTC) if completada else None
    sesion.commit()
    return tarea


def borrar_tarea(sesion: Session, tarea_id: uuid.UUID) -> None:
    """Borrado suave: la tarea se marca como borrada, la fila no se elimina."""
    tarea = obtener_tarea(sesion, tarea_id)
    tarea.borrada_en = datetime.now(UTC)
    sesion.commit()
