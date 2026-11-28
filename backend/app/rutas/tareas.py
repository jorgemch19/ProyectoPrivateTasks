"""Direcciones de la API para las tareas: /api/tasks/..."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.basedatos import obtener_sesion
from app.esquemas.tarea import TareaCambiar, TareaCrear, TareaLeer
from app.servicios import tareas

router = APIRouter(prefix="/tasks", tags=["tareas"])

SesionBD = Annotated[Session, Depends(obtener_sesion)]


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


@router.delete("/{tarea_id}", status_code=status.HTTP_204_NO_CONTENT)
def borrar_tarea(tarea_id: uuid.UUID, sesion: SesionBD):
    tareas.borrar_tarea(sesion, tarea_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
