import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modelos import Lista, Tarea
from app.servicios import NoEncontrada


def listar_listas(sesion: Session) -> list[Lista]:
    """Las listas no borradas, de izquierda a derecha.

    Si dos listas tienen la misma posición (por ejemplo, al recuperar con
    Deshacer una lista borrada), va primero la más antigua.
    """
    consulta = (
        select(Lista)
        .where(Lista.borrada_en.is_(None))
        .order_by(Lista.posicion, Lista.creada_en)
    )
    return list(sesion.scalars(consulta))


def obtener_lista(sesion: Session, lista_id: uuid.UUID) -> Lista:
    """Una lista no borrada, o NoEncontrada."""
    lista = sesion.get(Lista, lista_id)
    if lista is None or lista.borrada_en is not None:
        raise NoEncontrada("La lista no existe")
    return lista


def crear_lista(sesion: Session, nombre: str) -> Lista:
    """Crea una lista a la derecha de las demás."""
    ultima = sesion.scalar(
        select(func.max(Lista.posicion)).where(Lista.borrada_en.is_(None))
    )
    lista = Lista(nombre=nombre, posicion=0 if ultima is None else ultima + 1)
    sesion.add(lista)
    sesion.commit()
    return lista


def cambiar_nombre(sesion: Session, lista_id: uuid.UUID, nombre: str) -> Lista:
    """Cambia el nombre de una lista. (El nombre vacío ya lo rechaza el esquema.)"""
    lista = obtener_lista(sesion, lista_id)
    lista.nombre = nombre
    sesion.commit()
    return lista


def borrar_lista(sesion: Session, lista_id: uuid.UUID) -> Lista:
    """Borrado suave de una lista y de todas sus tareas (spec, apartado 2).

    La lista y sus tareas reciben el mismo `borrada_en`: así Deshacer sabe
    qué tareas se borraron con ella. Las que ya estaban borradas antes
    conservan su momento y siguen borradas al deshacer.
    """
    lista = obtener_lista(sesion, lista_id)
    momento = datetime.now(UTC)
    lista.borrada_en = momento
    tareas = sesion.scalars(
        select(Tarea).where(Tarea.lista_id == lista.id, Tarea.borrada_en.is_(None))
    )
    for tarea in tareas:
        tarea.borrada_en = momento
    sesion.commit()
    return lista
