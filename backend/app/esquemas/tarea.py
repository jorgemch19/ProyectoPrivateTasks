"""La forma de los datos de las tareas que entran y salen por la API."""

import uuid
from datetime import date, datetime, time
from typing import Annotated, Literal, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

# Texto sin espacios al principio ni al final, de 1 a 500 caracteres.
# Un título vacío (o solo con espacios) se rechaza con un error 422.
TituloTarea = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)
]

# La descripción puede estar vacía. No se quitan los espacios: se guarda
# mientras escribes, y quitarlos a mitad de una frase sería molesto.
DescripcionTarea = Annotated[str, StringConstraints(max_length=5000)]


class TareaCrear(BaseModel):
    """Lo que envía el frontend para crear una tarea (o una subtarea)."""

    lista_id: uuid.UUID
    titulo: TituloTarea
    # Solo para crear una subtarea: la tarea de la que cuelga.
    tarea_padre_id: uuid.UUID | None = None
    # Fase 11: al crear una tarea desde un día del calendario, nace con esa
    # fecha ("2026-11-13"), en un solo paso. Sin hora: la hora se pone
    # después, al editar la tarea. (Si se envía "hora", se ignora, como
    # cualquier campo que el esquema no conoce.)
    fecha: date | None = None


class TareaCambiar(BaseModel):
    """Lo que se puede cambiar de una tarea (PATCH).

    Cada campo es opcional: solo se cambia lo que se envía. Por eso importa
    la diferencia entre "no lo envío" y "lo envío como null":
    - `{"favorita": true}` no toca la fecha.
    - `{"fecha": null}` quita la fecha (y con ella la hora).
    """

    titulo: TituloTarea | None = None
    descripcion: DescripcionTarea | None = None
    fecha: date | None = None
    hora: time | None = None
    completada: bool | None = None
    favorita: bool | None = None

    @field_validator("hora")
    @classmethod
    def hora_sin_segundos(cls, hora: time | None) -> time | None:
        # Una hora "de reloj": horas y minutos, sin segundos ni zona horaria.
        if hora is None:
            return None
        return hora.replace(second=0, microsecond=0, tzinfo=None)

    @model_validator(mode="after")
    def sin_null_en_campos_obligatorios(self) -> Self:
        # Solo la fecha y la hora se pueden "vaciar" con null. Una tarea siempre
        # tiene título, descripción (aunque sea "") y está completada o no.
        for campo in ("titulo", "descripcion", "completada", "favorita"):
            if campo in self.model_fields_set and getattr(self, campo) is None:
                raise ValueError(f"'{campo}' no puede ser null")
        return self


class TareaMover(BaseModel):
    """Mover una tarea (o una subtarea) a otra lista."""

    lista_id: uuid.UUID


class TareaReordenar(BaseModel):
    """Arrastrar una tarea: "ponla justo debajo de esta otra".

    `despues_de: null` la pone la primera. Tiene que ser una hermana: otra
    tarea pendiente de la misma lista (o, para una subtarea, de la misma
    tarea padre). Es obligatorio enviarlo, también cuando es null.
    """

    despues_de: uuid.UUID | None


# --- Deshacer ---
#
# Un mismo cuerpo de petición con tres formas, según `accion`. Pydantic mira
# `accion` (el "discriminador") y sabe qué forma esperar y qué campos exigir.
# `version` es la `actualizada_en` que devolvió la acción que se deshace.


class DeshacerCompletar(BaseModel):
    accion: Literal["completar"]
    version: datetime


class DeshacerEliminar(BaseModel):
    accion: Literal["eliminar"]
    version: datetime


class DeshacerMover(BaseModel):
    """Para volver atrás hay que saber dónde estaba: lo envía el frontend."""

    accion: Literal["mover"]
    version: datetime
    lista_id: uuid.UUID
    tarea_padre_id: uuid.UUID | None
    posicion: int


TareaDeshacer = Annotated[
    DeshacerCompletar | DeshacerEliminar | DeshacerMover,
    Field(discriminator="accion"),
]


class TareaLeer(BaseModel):
    """Lo que devuelve el backend de cada tarea."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    lista_id: uuid.UUID
    tarea_padre_id: uuid.UUID | None
    titulo: str
    descripcion: str
    fecha: date | None
    hora: time | None
    completada: bool
    completada_en: datetime | None
    favorita: bool
    favorita_en: datetime | None
    posicion: int
    # La "versión" de la tarea: cambia cada vez que se guarda un cambio.
    # Sirve para deshacer solo si nadie la ha cambiado después.
    actualizada_en: datetime


class TareaEncontrada(TareaLeer):
    """Una tarea de Favoritas o de la búsqueda (fase 9).

    Lo mismo que TareaLeer ("hereda" todos sus campos) y, además, el título
    de su tarea padre. Así una subtarea puede mostrar "de: Preparar examen"
    sin que el frontend tenga que pedir las tareas de su lista.
    """

    padre_titulo: str | None = None
