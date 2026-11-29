"""La forma de los datos de las listas que entran y salen por la API."""

import uuid
from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

# Texto sin espacios al principio ni al final, de 1 a 100 caracteres.
# Un nombre vacío (o solo con espacios) se rechaza con un error 422.
NombreLista = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]

# Cómo se ordenan las tareas de la lista (fase 7). Otro valor → 422.
ModoOrden = Literal["manual", "fecha"]


class ListaCrear(BaseModel):
    """Lo que envía el frontend para crear una lista."""

    nombre: NombreLista


class ListaCambiar(BaseModel):
    """Lo que se puede cambiar de una lista (PATCH): nombre y modo de orden.

    Como en las tareas, solo se cambia lo que se envía. Ninguno de los dos
    puede ser null, y hay que enviar al menos uno.
    """

    nombre: NombreLista | None = None
    modo_orden: ModoOrden | None = None

    @model_validator(mode="after")
    def algo_que_cambiar(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("No hay nada que cambiar")
        for campo in self.model_fields_set:
            if getattr(self, campo) is None:
                raise ValueError(f"'{campo}' no puede ser null")
        return self


class ListaReordenar(BaseModel):
    """Arrastrar una columna: "ponla justo a la derecha de esta lista".

    `despues_de: null` la pone la primera (a la izquierda del todo). Es
    obligatorio enviarlo, también cuando es null: así no hay dudas.
    """

    despues_de: uuid.UUID | None


# --- Deshacer ---
#
# Como en las tareas, un mismo cuerpo con varias formas según `accion`.
# `version` es la `actualizada_en` de la lista que devolvió la acción.


class DeshacerBorrarLista(BaseModel):
    """Deshacer el borrado de una lista (fase 6)."""

    accion: Literal["eliminar"]
    version: datetime


class DeshacerOrdenManual(BaseModel):
    """Deshacer "Cambiado a orden manual" (fase 7).

    `posiciones` es la posición que tenía cada tarea antes de arrastrar,
    `{id de la tarea: posición}`. La envía el frontend, que la conoce.
    """

    accion: Literal["orden_manual"]
    version: datetime
    posiciones: dict[uuid.UUID, int]


ListaDeshacer = Annotated[
    DeshacerBorrarLista | DeshacerOrdenManual,
    Field(discriminator="accion"),
]


class ListaLeer(BaseModel):
    """Lo que devuelve el backend de cada lista."""

    # Permite construirla directamente desde el modelo de SQLAlchemy.
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    nombre: str
    posicion: int
    modo_orden: ModoOrden
    # La "versión" de la lista: cambia cada vez que se guarda un cambio.
    # Sirve para deshacer solo si nadie la ha cambiado después.
    actualizada_en: datetime
