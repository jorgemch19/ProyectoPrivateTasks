"""Reglas de orden (spec, apartado 2, "Orden"). Fase 7.

Aquí solo hay funciones "puras": reciben filas y deciden su orden, sin hablar
con la base de datos. Las usan `servicios/tareas.py` (para listar y reordenar
tareas) y `servicios/listas.py` (para reordenar listas).

**Orden manual:** el que dejas arrastrando, guardado en `posicion` (el número
más pequeño va primero).

**Orden por fecha:** primero las tareas con fecha, por día y hora; dentro de un
mismo día, las de todo el día después de las que tienen hora. Las tareas sin
fecha, al final. Si dos tareas empatan, decide el orden manual.

**Subtareas:** siempre en orden manual dentro de su tarea, también en una lista
por fecha (decisión de la fase 7: suelen ser pasos con un orden).
"""

import uuid
from datetime import date, time
from typing import Literal, Protocol

from app.modelos import Tarea
from app.servicios import DatosNoValidos

ModoOrden = Literal["manual", "fecha"]


def clave_manual(tarea: Tarea) -> tuple:
    """Por posición. Si dos empatan (puede pasar al deshacer), la más antigua."""
    return (tarea.posicion, tarea.creada_en)


def clave_fecha(tarea: Tarea) -> tuple:
    """Por fecha y hora, con las reglas del spec.

    `False` va antes que `True`. Por eso "fecha is None" manda al final las
    tareas sin fecha, y "hora is None" pone las de todo el día después de las
    que tienen hora. `date.min` y `time.min` solo rellenan el hueco cuando no
    hay valor, para que Python pueda comparar.
    """
    return (
        tarea.fecha is None,
        tarea.fecha or date.min,
        tarea.hora is None,
        tarea.hora or time.min,
        *clave_manual(tarea),
    )


def ordenar_tareas(tareas: list[Tarea], modo: ModoOrden) -> list[Tarea]:
    """Pone en orden la lista plana de tareas y subtareas de una lista.

    1. Las tareas principales pendientes, según el modo. Cada una seguida de
       sus subtareas pendientes, en orden manual.
    2. Las completadas, la completada más recientemente primero.
    """
    pendientes = [t for t in tareas if not t.completada]
    completadas = [t for t in tareas if t.completada]

    clave = clave_fecha if modo == "fecha" else clave_manual
    principales = sorted((t for t in pendientes if t.tarea_padre_id is None), key=clave)
    subtareas = sorted(
        (t for t in pendientes if t.tarea_padre_id is not None), key=clave_manual
    )

    resultado: list[Tarea] = []
    colocadas: set[uuid.UUID] = set()
    for tarea in principales:
        resultado.append(tarea)
        for subtarea in subtareas:
            if subtarea.tarea_padre_id == tarea.id:
                resultado.append(subtarea)
                colocadas.add(subtarea.id)
    # No debería pasar (una tarea completada tiene sus subtareas completadas),
    # pero si una subtarea pendiente no encuentra a su tarea, no se pierde.
    resultado += [s for s in subtareas if s.id not in colocadas]

    # Dos pasadas: primero por posición y después por momento de completarse.
    # `sorted` es "estable": si dos tienen el mismo momento, conservan el orden
    # de la primera pasada.
    completadas = sorted(completadas, key=clave_manual)
    completadas = sorted(completadas, key=lambda t: t.completada_en, reverse=True)
    return resultado + completadas


class ConPosicion(Protocol):
    """Cualquier fila con `id` y `posicion`: sirve para tareas y para listas."""

    id: uuid.UUID
    posicion: int


def recolocar(
    filas: list[ConPosicion], fila: ConPosicion, despues_de: uuid.UUID | None
) -> None:
    """Pone `fila` justo detrás de `despues_de` (o la primera si es None).

    `filas` son las hermanas en el orden que se está viendo, con `fila`
    incluida. Después se numeran 0, 1, 2... pero solo se cambian las filas
    cuyo número cambia. Así, las demás conservan su versión (`actualizada_en`)
    y su aviso de Deshacer sigue funcionando.
    """
    resto = [otra for otra in filas if otra.id != fila.id]
    if despues_de is None:
        indice = 0
    else:
        ids = [otra.id for otra in resto]
        if despues_de not in ids:
            raise DatosNoValidos("'despues_de' tiene que ser una hermana de la fila")
        indice = ids.index(despues_de) + 1
    resto.insert(indice, fila)

    for numero, otra in enumerate(resto):
        if otra.posicion != numero:
            otra.posicion = numero
