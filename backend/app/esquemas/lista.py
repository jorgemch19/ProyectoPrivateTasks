"""La forma de los datos de las listas que entran y salen por la API."""

import uuid
from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, StringConstraints

# Texto sin espacios al principio ni al final, de 1 a 100 caracteres.
# Un nombre vacío (o solo con espacios) se rechaza con un error 422.
NombreLista = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]


class ListaCrear(BaseModel):
    """Lo que envía el frontend para crear una lista."""

    nombre: NombreLista


class ListaCambiar(BaseModel):
    """Lo que envía el frontend para cambiar el nombre de una lista (PATCH)."""

    nombre: NombreLista


class ListaDeshacer(BaseModel):
    """Deshacer el borrado de una lista.

    `version` es la `actualizada_en` que devolvió el DELETE. Si la lista ha
    cambiado desde entonces, no se deshace nada (409).
    """

    version: datetime


class ListaLeer(BaseModel):
    """Lo que devuelve el backend de cada lista."""

    # Permite construirla directamente desde el modelo de SQLAlchemy.
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    nombre: str
    posicion: int
    # La "versión" de la lista: cambia cada vez que se guarda un cambio.
    # Sirve para deshacer solo si nadie la ha cambiado después.
    actualizada_en: datetime
