"""Direcciones de la API para las tareas: /api/tasks/..."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.basedatos import obtener_sesion
from app.esquemas.tarea import (
    DeshacerCompletar,
    DeshacerEliminar,
    DeshacerMover,
    TareaCambiar,
    TareaCrear,
    TareaDeshacer,
    TareaEncontrada,
    TareaLeer,
    TareaMover,
    TareaReordenar,
)
from app.esquemas.lista import ListaLeer
from app.servicios import deshacer, tareas, vistas

router = APIRouter(prefix="/tasks", tags=["tareas"])

SesionBD = Annotated[Session, Depends(obtener_sesion)]


def _con_padre(filas: list[vistas.TareaConPadre]) -> list[TareaEncontrada]:
    """Junta cada tarea con el título de su tarea padre en una sola respuesta."""
    return [
        TareaEncontrada.model_validate(tarea).model_copy(
            update={"padre_titulo": padre}
        )
        for tarea, padre in filas
    ]


# --- Fase 9: tareas de todas las listas ---


@router.get("/favorites", response_model=list[TareaEncontrada])
def ver_favoritas(sesion: SesionBD):
    """Las favoritas de todas las listas (también de las ocultas).

    Primero las pendientes y después las completadas; en cada grupo, la
    marcada como favorita más recientemente, primero.
    """
    return _con_padre(vistas.listar_favoritas(sesion))


@router.get("/search", response_model=list[TareaEncontrada])
def buscar(
    sesion: SesionBD,
    # "?q=examen" en la dirección. Query(...) dice que viene de ahí, no del
    # cuerpo. Es obligatorio; vacío o solo con espacios → 422.
    q: Annotated[str, Query(max_length=500)],
):
    """Las tareas cuyo título contiene `q`, sin mayúsculas ni tildes.

    En todas las listas (también las ocultas) y también las completadas.
    Como mucho 100.
    """
    return _con_padre(vistas.buscar_tareas(sesion, q))


# --- Una tarea ---


@router.post("", response_model=TareaLeer, status_code=status.HTTP_201_CREATED)
def crear_tarea(datos: TareaCrear, sesion: SesionBD):
    return tareas.crear_tarea(
        sesion, datos.lista_id, datos.titulo, tarea_padre_id=datos.tarea_padre_id
    )


@router.patch("/{tarea_id}", response_model=TareaLeer)
def cambiar_tarea(tarea_id: uuid.UUID, datos: TareaCambiar, sesion: SesionBD):
    # exclude_unset=True: solo los campos que el frontend ha enviado de verdad.
    # Así {"favorita": true} no se confunde con "y además quita la fecha".
    cambios = datos.model_dump(exclude_unset=True)
    return tareas.cambiar_tarea(sesion, tarea_id, cambios)


@router.delete("/{tarea_id}", response_model=TareaLeer)
def borrar_tarea(tarea_id: uuid.UUID, sesion: SesionBD):
    """Devuelve la tarea borrada: el frontend necesita su versión para deshacer."""
    return tareas.borrar_tarea(sesion, tarea_id)


@router.post("/{tarea_id}/move", response_model=TareaLeer)
def mover_tarea(tarea_id: uuid.UUID, datos: TareaMover, sesion: SesionBD):
    return tareas.mover_tarea(sesion, tarea_id, datos.lista_id)


@router.post("/{tarea_id}/reorder", response_model=ListaLeer)
def reordenar_tarea(tarea_id: uuid.UUID, datos: TareaReordenar, sesion: SesionBD):
    """Coloca la tarea debajo de `despues_de` (null = la primera).

    Responde con la LISTA: si estaba por fecha, ha pasado a orden manual, y el
    frontend necesita su versión para el aviso con Deshacer.
    """
    return tareas.reordenar_tarea(sesion, tarea_id, datos.despues_de)


@router.post("/{tarea_id}/undo", response_model=TareaLeer)
def deshacer_tarea(
    tarea_id: uuid.UUID,
    datos: TareaDeshacer,
    sesion: SesionBD,
):
    """Deshace completar, eliminar o mover. 409 si la tarea ha cambiado después."""
    # "match" elige el caso según la forma que ha reconocido Pydantic.
    match datos:
        case DeshacerCompletar():
            return deshacer.deshacer_completar(sesion, tarea_id, datos.version)
        case DeshacerEliminar():
            return deshacer.deshacer_eliminar(sesion, tarea_id, datos.version)
        case DeshacerMover():
            return deshacer.deshacer_mover(
                sesion,
                tarea_id,
                datos.version,
                datos.lista_id,
                datos.tarea_padre_id,
                datos.posicion,
            )
