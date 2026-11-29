"""Reglas de los ajustes (fase 12): leerlos, cambiarlos y comprobar la zona.

Los ajustes son una sola fila (ver modelos/ajustes.py). La crea la migración
0008, pero `obtener_ajustes` la crea también si faltara (por ejemplo, en las
pruebas, que vacían las tablas antes de cada una).
"""

from functools import cache
from typing import Any
from zoneinfo import available_timezones

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.modelos import Ajustes
from app.modelos.ajustes import ID_AJUSTES


@cache
def zonas_horarias() -> frozenset[str]:
    """Todas las zonas horarias que conoce Python ("Europe/Madrid", "UTC"...).

    Salen del catálogo de zonas horarias (la base de datos IANA), que trae
    el sistema o, si no, la librería `tzdata`. Leerlo cuesta un poco, así que
    `@cache` lo guarda la primera vez y las siguientes lo devuelve al momento.
    """
    return frozenset(available_timezones())


def comprobar_zona(zona: str) -> str:
    """Devuelve la zona si existe; si no, ValueError (la API responde 422)."""
    if zona not in zonas_horarias():
        raise ValueError(f"'{zona}' no es una zona horaria conocida")
    return zona


def obtener_ajustes(sesion: Session) -> Ajustes:
    """La fila de los ajustes. Si no existe, la crea con los valores por defecto.

    `ON CONFLICT DO NOTHING`: si dos peticiones llegan a la vez y las dos ven
    que falta, solo una la crea; la otra no da error.
    """
    ajustes = sesion.get(Ajustes, ID_AJUSTES)
    if ajustes is None:
        sesion.execute(insert(Ajustes).values(id=ID_AJUSTES).on_conflict_do_nothing())
        sesion.commit()
        ajustes = sesion.get_one(Ajustes, ID_AJUSTES)
    return ajustes


def cambiar_ajustes(sesion: Session, cambios: dict[str, Any]) -> Ajustes:
    """Cambia solo lo que viene en `cambios` (tema, idioma, zona_horaria).

    El esquema `AjustesCambiar` ya ha rechazado los valores no válidos.
    """
    ajustes = obtener_ajustes(sesion)
    for campo, valor in cambios.items():
        setattr(ajustes, campo, valor)
    sesion.commit()
    return ajustes
