"""Deshacer (spec, apartado 2: "devuelve todo exactamente a como estaba antes
de esa acción"; apartado 5: "si la tarea ya ha cambiado, no se deshace nada").

**La versión.** Cada respuesta de la API trae `actualizada_en`, que cambia cada
vez que se guarda algo en esa fila. El frontend la guarda tras completar,
borrar o mover, y la envía al deshacer como `version`: "deshazlo, si sigue
siendo la versión que yo conozco". Si no coincide, alguien la ha cambiado
después (por ejemplo, desde el móvil) y se responde 409 sin tocar nada.

**Qué filas cambió la acción.** PostgreSQL usa como "ahora" el inicio de la
transacción, así que todas las filas que cambian juntas reciben la misma
`actualizada_en`. Además, completar y borrar guardan el mismo `completada_en`
o `borrada_en` en la tarea y en las subtareas que cambiaron con ella: así se
distinguen de las que ya estaban completadas (o borradas) antes.

Primero se comprueba todo y después se cambia, con un solo commit: o se
deshace todo, o nada.
"""

import uuid
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modelos import Lista, Tarea
from app.servicios import Conflicto, NoEncontrada
from app.servicios.tareas import listar_subtareas

HA_CAMBIADO = "Ha cambiado desde entonces"


def _comprobar_version(filas: list, version: datetime) -> None:
    """409 si alguna fila ha cambiado después de la acción que se deshace."""
    for fila in filas:
        if fila.actualizada_en != version:
            raise Conflicto(HA_CAMBIADO)


def _tarea(sesion: Session, tarea_id: uuid.UUID) -> Tarea:
    """Una tarea, también si está borrada (para poder recuperarla)."""
    tarea = sesion.get(Tarea, tarea_id)
    if tarea is None:
        raise NoEncontrada("La tarea no existe")
    return tarea


def _comprobar_lista(sesion: Session, lista_id: uuid.UUID) -> None:
    """La lista a la que vuelve la tarea tiene que seguir existiendo."""
    lista = sesion.get(Lista, lista_id)
    if lista is None or lista.borrada_en is not None:
        raise Conflicto("La lista ya no existe")


def _comprobar_padre(
    sesion: Session, padre_id: uuid.UUID, lista_id: uuid.UUID, completada: bool
) -> None:
    """Una subtarea solo puede volver bajo su tarea padre si esta sigue donde
    estaba: sin borrar, en la misma lista y sin ser a su vez una subtarea.

    Tampoco puede volver pendiente bajo una tarea padre completada: se rompería
    la regla "una tarea completada tiene todas sus subtareas completadas".
    """
    padre = sesion.get(Tarea, padre_id)
    if (
        padre is None
        or padre.borrada_en is not None
        or padre.tarea_padre_id is not None
        or padre.lista_id != lista_id
    ):
        raise Conflicto("La tarea padre ya no está donde estaba")
    if padre.completada and not completada:
        raise Conflicto("La tarea padre se ha completado")


def deshacer_completar(
    sesion: Session, tarea_id: uuid.UUID, version: datetime
) -> Tarea:
    """Vuelve a pendientes la tarea y las subtareas que se completaron con ella.

    Las subtareas que ya estaban completadas antes tienen otro `completada_en`
    y se quedan como estaban.
    """
    tarea = _tarea(sesion, tarea_id)
    if tarea.borrada_en is not None or not tarea.completada:
        raise Conflicto(HA_CAMBIADO)

    filas = [tarea]
    if tarea.tarea_padre_id is None:
        filas += [
            subtarea
            for subtarea in listar_subtareas(sesion, tarea)
            if subtarea.completada and subtarea.completada_en == tarea.completada_en
        ]
    else:
        # Una subtarea completada sola: si después se completó su tarea padre,
        # ya no puede volver a pendientes.
        _comprobar_padre(sesion, tarea.tarea_padre_id, tarea.lista_id, False)
    _comprobar_version(filas, version)

    for fila in filas:
        fila.completada = False
        fila.completada_en = None
    sesion.commit()
    return tarea


def deshacer_eliminar(
    sesion: Session, tarea_id: uuid.UUID, version: datetime
) -> Tarea:
    """Recupera la tarea y las subtareas que se borraron con ella."""
    tarea = _tarea(sesion, tarea_id)
    if tarea.borrada_en is None:
        raise Conflicto(HA_CAMBIADO)

    # Las subtareas borradas en el mismo momento (no las borradas antes).
    subtareas = sesion.scalars(
        select(Tarea).where(
            Tarea.tarea_padre_id == tarea.id, Tarea.borrada_en == tarea.borrada_en
        )
    )
    filas = [tarea, *subtareas]
    _comprobar_version(filas, version)
    _comprobar_lista(sesion, tarea.lista_id)
    if tarea.tarea_padre_id is not None:
        _comprobar_padre(sesion, tarea.tarea_padre_id, tarea.lista_id, tarea.completada)

    for fila in filas:
        fila.borrada_en = None
    sesion.commit()
    return tarea


def deshacer_mover(
    sesion: Session,
    tarea_id: uuid.UUID,
    version: datetime,
    lista_id: uuid.UUID,
    tarea_padre_id: uuid.UUID | None,
    posicion: int,
) -> Tarea:
    """Devuelve la tarea (y sus subtareas) a la lista y la posición de antes.

    Si era una subtarea, vuelve a colgar de su tarea padre.
    """
    tarea = _tarea(sesion, tarea_id)
    if tarea.borrada_en is not None:
        raise Conflicto(HA_CAMBIADO)

    # Todas sus subtareas de ahora se movieron con ella. Si alguna se añadió
    # después, tiene otra versión y la comprobación lo detecta.
    subtareas = listar_subtareas(sesion, tarea)
    _comprobar_version([tarea, *subtareas], version)
    _comprobar_lista(sesion, lista_id)
    if tarea_padre_id is not None:
        if subtareas:
            raise Conflicto("Una subtarea no puede tener subtareas")
        _comprobar_padre(sesion, tarea_padre_id, lista_id, tarea.completada)

    tarea.lista_id = lista_id
    tarea.tarea_padre_id = tarea_padre_id
    tarea.posicion = posicion
    for subtarea in subtareas:
        subtarea.lista_id = lista_id
    sesion.commit()
    return tarea


def deshacer_borrar_lista(
    sesion: Session, lista_id: uuid.UUID, version: datetime
) -> Lista:
    """Recupera la lista y las tareas que se borraron con ella.

    Las tareas que ya estaban borradas antes tienen otro `borrada_en` y siguen
    borradas.
    """
    lista = sesion.get(Lista, lista_id)
    if lista is None:
        raise NoEncontrada("La lista no existe")
    if lista.borrada_en is None:
        raise Conflicto(HA_CAMBIADO)
    _comprobar_version([lista], version)

    tareas = sesion.scalars(
        select(Tarea).where(
            Tarea.lista_id == lista.id, Tarea.borrada_en == lista.borrada_en
        )
    )
    for tarea in tareas:
        tarea.borrada_en = None
    lista.borrada_en = None
    sesion.commit()
    return lista


def deshacer_orden_manual(
    sesion: Session,
    lista_id: uuid.UUID,
    version: datetime,
    posiciones: dict[uuid.UUID, int],
) -> Lista:
    """Deshace "Cambiado a orden manual" (fase 7).

    La lista vuelve a "por fecha" y sus tareas recuperan las posiciones de
    antes, que envía el frontend (como al deshacer Mover: el backend no guarda
    un historial). Así, si después eliges "Mi orden", vuelve tu orden manual
    de siempre, no el que se creó al arrastrar.

    `version` es la `actualizada_en` de la lista que devolvió el reordenar. Las
    tareas que se renumeraron cambiaron en el mismo commit y tienen esa misma
    versión. Si la lista o CUALQUIERA de sus tareas (también una borrada o una
    nueva) tiene una versión posterior, algo ha cambiado: 409, sin tocar nada.
    """
    lista = sesion.get(Lista, lista_id)
    if lista is None:
        raise NoEncontrada("La lista no existe")
    if lista.borrada_en is not None or lista.modo_orden != "manual":
        raise Conflicto(HA_CAMBIADO)
    _comprobar_version([lista], version)

    tareas = {
        tarea.id: tarea
        for tarea in sesion.scalars(select(Tarea).where(Tarea.lista_id == lista.id))
    }
    if any(tarea.actualizada_en > version for tarea in tareas.values()):
        raise Conflicto(HA_CAMBIADO)
    # Una tarea que ya no está en la lista (por ejemplo, movida a otra).
    if any(tarea_id not in tareas for tarea_id in posiciones):
        raise Conflicto(HA_CAMBIADO)

    lista.modo_orden = "fecha"
    for tarea_id, posicion in posiciones.items():
        tareas[tarea_id].posicion = posicion
    sesion.commit()
    return lista
