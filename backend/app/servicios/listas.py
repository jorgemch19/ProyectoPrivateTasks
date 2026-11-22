import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modelos import Lista
from app.servicios import NoEncontrada


def listar_listas(sesion: Session) -> list[Lista]:
    """Las listas no borradas, de izquierda a derecha."""
    consulta = (
        select(Lista).where(Lista.borrada_en.is_(None)).order_by(Lista.posicion)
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
