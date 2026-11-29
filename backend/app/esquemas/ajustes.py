"""La forma de los ajustes que entran y salen por la API (fase 12)."""

from datetime import datetime
from typing import Annotated, Literal, Self

from pydantic import AfterValidator, BaseModel, ConfigDict, model_validator

from app.servicios.ajustes import comprobar_zona

# Solo estos valores; cualquier otro → 422.
Tema = Literal["claro", "oscuro", "automatico"]
Idioma = Literal["es", "en"]

# Una zona del catálogo de zonas horarias ("Europe/Madrid"). AfterValidator:
# Pydantic primero comprueba que es texto y después llama a comprobar_zona;
# si esta lanza ValueError, la API responde 422 con su mensaje.
ZonaHoraria = Annotated[str, AfterValidator(comprobar_zona)]


class AjustesCambiar(BaseModel):
    """Lo que se puede cambiar de los ajustes (PATCH).

    Como en las listas, solo se cambia lo que se envía. Ninguno puede ser
    null (una vez elegidos, no se vuelve a «sin elegir»), y hay que enviar
    al menos uno.
    """

    tema: Tema | None = None
    idioma: Idioma | None = None
    zona_horaria: ZonaHoraria | None = None

    @model_validator(mode="after")
    def algo_que_cambiar(self) -> Self:
        if not self.model_fields_set:
            raise ValueError("No hay nada que cambiar")
        for campo in self.model_fields_set:
            if getattr(self, campo) is None:
                raise ValueError(f"'{campo}' no puede ser null")
        return self


class AjustesLeer(BaseModel):
    """Lo que devuelve el backend de los ajustes."""

    model_config = ConfigDict(from_attributes=True)

    tema: Tema
    # None = todavía sin elegir: el frontend usa (y guarda) los del navegador.
    idioma: Idioma | None
    zona_horaria: str | None
    actualizada_en: datetime
