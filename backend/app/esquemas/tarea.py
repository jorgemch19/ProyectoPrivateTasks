"""La forma de los datos de las tareas que entran y salen por la API."""

import uuid
from datetime import date, datetime, time
from typing import Annotated, Self

from pydantic import (
    BaseModel,
    ConfigDict,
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
