"""La forma de los datos de las tareas que entran y salen por la API."""

import uuid
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

# Texto sin espacios al principio ni al final, de 1 a 500 caracteres.
# Un título vacío (o solo con espacios) se rechaza con un error 422.
TituloTarea = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)
]


class TareaCrear(BaseModel):
    """Lo que envía el frontend para crear una tarea."""

    lista_id: uuid.UUID
    titulo: TituloTarea


class TareaCambiar(BaseModel):
    """Lo que se puede cambiar de una tarea. Cada campo es opcional:
    solo se cambia lo que se envía. En otras fases se añadirán más."""

    completada: bool | None = None


class TareaLeer(BaseModel):
    """Lo que devuelve el backend de cada tarea."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    lista_id: uuid.UUID
    titulo: str
    completada: bool
    completada_en: datetime | None
    posicion: int
