"""Direcciones de la API para las listas: /api/lists/..."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.basedatos import obtener_sesion
from app.esquemas.lista import (
    DeshacerBorrarLista,
    DeshacerOrdenManual,
    ListaCambiar,
    ListaCrear,
    ListaDeshacer,
    ListaLeer,
    ListaReordenar,
)
from app.esquemas.tarea import TareaLeer
from app.servicios import deshacer, listas, tareas

router = APIRouter(prefix="/lists", tags=["listas"])

# "Depends": FastAPI llama a obtener_sesion y nos pasa la sesión ya abierta.
SesionBD = Annotated[Session, Depends(obtener_sesion)]


@router.get("", response_model=list[ListaLeer])
def ver_listas(sesion: SesionBD):
    return listas.listar_listas(sesion)


@router.post("", response_model=ListaLeer, status_code=status.HTTP_201_CREATED)
def crear_lista(datos: ListaCrear, sesion: SesionBD):
    return listas.crear_lista(sesion, datos.nombre)


@router.patch("/{lista_id}", response_model=ListaLeer)
def cambiar_lista(lista_id: uuid.UUID, datos: ListaCambiar, sesion: SesionBD):
    """Cambia el nombre y/o el modo de orden. Solo se cambia lo que se envía."""
    cambios = datos.model_dump(exclude_unset=True)
    return listas.cambiar_lista(sesion, lista_id, cambios)


@router.post("/{lista_id}/reorder", response_model=ListaLeer)
def reordenar_lista(lista_id: uuid.UUID, datos: ListaReordenar, sesion: SesionBD):
    """Coloca la columna a la derecha de `despues_de` (null = la primera)."""
    return listas.reordenar_lista(sesion, lista_id, datos.despues_de)


@router.delete("/{lista_id}", response_model=ListaLeer)
def borrar_lista(lista_id: uuid.UUID, sesion: SesionBD):
    """Borra la lista y sus tareas. Devuelve la lista borrada (con su versión)."""
    return listas.borrar_lista(sesion, lista_id)


@router.post("/{lista_id}/undo", response_model=ListaLeer)
def deshacer_lista(lista_id: uuid.UUID, datos: ListaDeshacer, sesion: SesionBD):
    """Deshace borrar la lista o "Cambiado a orden manual". 409 si ha cambiado."""
    match datos:
        case DeshacerBorrarLista():
            return deshacer.deshacer_borrar_lista(sesion, lista_id, datos.version)
        case DeshacerOrdenManual():
            return deshacer.deshacer_orden_manual(
                sesion, lista_id, datos.version, datos.posiciones
            )


@router.get("/{lista_id}/tasks", response_model=list[TareaLeer])
def ver_tareas_de_lista(lista_id: uuid.UUID, sesion: SesionBD):
    return tareas.listar_tareas(sesion, lista_id)
