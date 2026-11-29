import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, undefer

from app.modelos import Lista, Tarea
from app.servicios import NoEncontrada
from app.servicios.orden import recolocar
from app.servicios.paleta import ICONO_POR_DEFECTO, siguiente_color


def listar_listas(sesion: Session) -> list[Lista]:
    """Las listas no borradas (visibles y ocultas), de izquierda a derecha.

    Si dos listas tienen la misma posición (por ejemplo, al recuperar con
    Deshacer una lista borrada), va primero la más antigua.

    `undefer(Lista.pendientes)`: el contador de pendientes viene en la misma
    consulta, y no una consulta más por cada lista.
    """
    consulta = (
        select(Lista)
        .where(Lista.borrada_en.is_(None))
        .order_by(Lista.posicion, Lista.creada_en)
        .options(undefer(Lista.pendientes))
    )
    return list(sesion.scalars(consulta))


def obtener_lista(sesion: Session, lista_id: uuid.UUID) -> Lista:
    """Una lista no borrada, o NoEncontrada."""
    lista = sesion.get(Lista, lista_id)
    if lista is None or lista.borrada_en is not None:
        raise NoEncontrada("La lista no existe")
    return lista


def crear_lista(sesion: Session, nombre: str) -> Lista:
    """Crea una lista a la derecha de las demás.

    Lleva el icono por defecto y un color que no tenga otra lista (si se
    puede; ver `siguiente_color`). Las borradas no cuentan.
    """
    ultima = sesion.scalar(
        select(func.max(Lista.posicion)).where(Lista.borrada_en.is_(None))
    )
    usados = sesion.scalars(select(Lista.color).where(Lista.borrada_en.is_(None)))
    lista = Lista(
        nombre=nombre,
        posicion=0 if ultima is None else ultima + 1,
        icono=ICONO_POR_DEFECTO,
        color=siguiente_color(usados),
    )
    sesion.add(lista)
    sesion.commit()
    return lista


def cambiar_lista(
    sesion: Session, lista_id: uuid.UUID, cambios: dict[str, Any]
) -> Lista:
    """Cambia solo lo que viene en `cambios`.

    Puede traer nombre, modo_orden, icono, color y visible: lo que deja pasar
    el esquema `ListaCambiar`, que ya ha rechazado los valores no válidos
    (nombre vacío, color fuera de la paleta...).

    Pasar a "fecha" no toca las posiciones: al volver a "manual", las tareas
    siguen en el orden en que las dejaste. Ocultar una lista no toca sus
    tareas: solo deja de verse como columna.
    """
    lista = obtener_lista(sesion, lista_id)
    for campo, valor in cambios.items():
        setattr(lista, campo, valor)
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
