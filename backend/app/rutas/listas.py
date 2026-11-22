"""Direcciones de la API para las listas: /api/lists/..."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.basedatos import obtener_sesion
from app.esquemas.lista import ListaCrear, ListaLeer
from app.esquemas.tarea import TareaLeer
from app.servicios import listas, tareas

router = APIRouter(prefix="/lists", tags=["listas"])

# "Depends": FastAPI llama a obtener_sesion y nos pasa la sesión ya abierta.
SesionBD = Annotated[Session, Depends(obtener_sesion)]


@router.get("", response_model=list[ListaLeer])
def ver_listas(sesion: SesionBD):
    return listas.listar_listas(sesion)


@router.post("", response_model=ListaLeer, status_code=status.HTTP_201_CREATED)
def crear_lista(datos: ListaCrear, sesion: SesionBD):
    return listas.crear_lista(sesion, datos.nombre)


@router.get("/{lista_id}/tasks", response_model=list[TareaLeer])
def ver_tareas_de_lista(lista_id: uuid.UUID, sesion: SesionBD):
    return tareas.listar_tareas(sesion, lista_id)
