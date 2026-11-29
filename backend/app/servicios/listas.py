import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modelos import Lista, Tarea
from app.servicios import NoEncontrada
from app.servicios.orden import recolocar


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


def cambiar_lista(
    sesion: Session, lista_id: uuid.UUID, cambios: dict[str, Any]
) -> Lista:
    """Cambia solo lo que viene en `cambios`: el nombre y/o el modo de orden.

    (El nombre vacío o un modo desconocido ya los rechaza el esquema.)
    Pasar a "fecha" no toca las posiciones: al volver a "manual", las tareas
    siguen en el orden en que las dejaste.
    """
    lista = obtener_lista(sesion, lista_id)
    if "nombre" in cambios:
        lista.nombre = cambios["nombre"]
    if "modo_orden" in cambios:
        lista.modo_orden = cambios["modo_orden"]
    sesion.commit()
    return lista


def reordenar_lista(
    sesion: Session, lista_id: uuid.UUID, despues_de: uuid.UUID | None
) -> Lista:
    """Coloca una columna justo a la derecha de otra (o la primera)."""
    lista = obtener_lista(sesion, lista_id)
    recolocar(listar_listas(sesion), lista, despues_de)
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
