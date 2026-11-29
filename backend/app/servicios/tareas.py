import uuid
from datetime import UTC, date, datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modelos import Lista, Tarea
from app.servicios import DatosNoValidos, NoEncontrada
from app.servicios.listas import obtener_lista
from app.servicios.orden import clave_fecha, clave_manual, ordenar_tareas, recolocar


def listar_tareas(sesion: Session, lista_id: uuid.UUID) -> list[Tarea]:
    """Las tareas no borradas de una lista, subtareas incluidas.

    Es una lista "plana": las subtareas van mezcladas con las tareas, y cada
    una dice de quién cuelga con `tarea_padre_id`. El frontend las agrupa.

    Orden (ver `servicios/orden.py`): primero las pendientes, en orden manual
    o por fecha según la lista, cada tarea seguida de sus subtareas. Después
    las completadas, la completada más recientemente primero.
    """
    lista = obtener_lista(sesion, lista_id)  # 404 si la lista no existe
    consulta = select(Tarea).where(
        Tarea.lista_id == lista_id, Tarea.borrada_en.is_(None)
    )
    return ordenar_tareas(list(sesion.scalars(consulta)), lista.modo_orden)


def obtener_tarea(sesion: Session, tarea_id: uuid.UUID) -> Tarea:
    """Una tarea no borrada, o NoEncontrada."""
    tarea = sesion.get(Tarea, tarea_id)
    if tarea is None or tarea.borrada_en is not None:
        raise NoEncontrada("La tarea no existe")
    return tarea


def listar_subtareas(sesion: Session, tarea: Tarea) -> list[Tarea]:
    """Las subtareas no borradas de una tarea."""
    consulta = select(Tarea).where(
        Tarea.tarea_padre_id == tarea.id, Tarea.borrada_en.is_(None)
    )
    return list(sesion.scalars(consulta))


def _posicion_primera(sesion: Session, lista_id: uuid.UUID) -> int:
    """Una posición menor que la de todas las tareas principales de la lista.

    Con ella, una tarea nueva (o recién movida) sale la primera.
    """
    primera = sesion.scalar(
        select(func.min(Tarea.posicion)).where(
            Tarea.lista_id == lista_id,
            Tarea.tarea_padre_id.is_(None),
            Tarea.borrada_en.is_(None),
        )
    )
    return 0 if primera is None else primera - 1


def crear_tarea(
    sesion: Session,
    lista_id: uuid.UUID,
    titulo: str,
    tarea_padre_id: uuid.UUID | None = None,
    fecha: date | None = None,
) -> Tarea:
    """Crea una tarea o, si trae `tarea_padre_id`, una subtarea.

    - Tarea: aparece la primera de su lista (spec, Orden manual). Para eso
      recibe una posición menor que la de todas las tareas principales.
    - Subtarea: aparece la última dentro de su tarea padre (como en Google
      Tasks). Su posición solo se compara con la de sus hermanas.
    - Con `fecha` (fase 11, crear desde un día del calendario), nace con
      esa fecha y sin hora (todo el día).
    """
    obtener_lista(sesion, lista_id)

    if tarea_padre_id is None:
        posicion = _posicion_primera(sesion, lista_id)
    else:
        padre = obtener_tarea(sesion, tarea_padre_id)  # 404 si no existe
        if padre.tarea_padre_id is not None:
            raise DatosNoValidos("Una subtarea no puede tener subtareas")
        if padre.lista_id != lista_id:
            raise DatosNoValidos("La tarea padre está en otra lista")
        if padre.completada:
            raise DatosNoValidos(
                "No se pueden añadir subtareas a una tarea completada"
            )
        ultima = sesion.scalar(
            select(func.max(Tarea.posicion)).where(
                Tarea.tarea_padre_id == padre.id, Tarea.borrada_en.is_(None)
            )
        )
        posicion = 0 if ultima is None else ultima + 1

    tarea = Tarea(
        lista_id=lista_id,
        tarea_padre_id=tarea_padre_id,
        titulo=titulo,
        fecha=fecha,
        posicion=posicion,
    )
    sesion.add(tarea)
    sesion.commit()
    return tarea


def cambiar_tarea(
    sesion: Session, tarea_id: uuid.UUID, cambios: dict[str, Any]
) -> Tarea:
    """Cambia solo los campos que vienen en `cambios`.

    `cambios` trae únicamente lo que envió el frontend (por ejemplo
    `{"favorita": True}`), así que lo que no viene no se toca.

    Reglas:
    - Al completar o marcar favorita se guarda cuándo; al desmarcar se vacía.
    - Solo puede haber hora si hay fecha. Quitar la fecha quita la hora.
    - Completar o desmarcar puede cambiar también otras tareas (subtareas o
      tarea padre): ver `_completar`.
    """
    tarea = obtener_tarea(sesion, tarea_id)

    # Primero se comprueba todo y después se cambia: si algo no vale,
    # la tarea se queda exactamente como estaba.
    fecha = cambios.get("fecha", tarea.fecha)
    if cambios.get("hora") is not None and fecha is None:
        raise DatosNoValidos("No se puede poner hora a una tarea sin fecha")

    if "titulo" in cambios:
        tarea.titulo = cambios["titulo"]
    if "descripcion" in cambios:
        tarea.descripcion = cambios["descripcion"]

    if "fecha" in cambios:
        tarea.fecha = cambios["fecha"]
        if tarea.fecha is None:
            tarea.hora = None  # sin fecha no hay hora
    if "hora" in cambios:
        tarea.hora = cambios["hora"]

    completada = cambios.get("completada")
    if completada is not None and completada != tarea.completada:
        _completar(sesion, tarea, completada)

    favorita = cambios.get("favorita")
    if favorita is not None and favorita != tarea.favorita:
        tarea.favorita = favorita
        tarea.favorita_en = datetime.now(UTC) if favorita else None

    # Un solo commit para la tarea y todas las que han cambiado con ella:
    # o se guarda todo, o nada (transacción).
    sesion.commit()
    return tarea


def _completar(sesion: Session, tarea: Tarea, completada: bool) -> None:
    """Marca o desmarca una tarea, con las reglas de subtareas del spec.

    | Situación                                  | Qué pasa                         |
    | Completar una tarea con subtareas          | Se completan también sus         |
    |                                            | subtareas pendientes             |
    | Desmarcar una tarea completada             | Vuelven a pendientes todas sus   |
    |                                            | subtareas                        |
    | Completar una subtarea sola                | Solo ella (la tarea padre nunca  |
    |                                            | se completa sola)                |
    | Desmarcar una subtarea de una tarea        | Vuelve a pendientes también la   |
    | completada                                 | tarea padre (las demás subtareas |
    |                                            | siguen completadas)              |
    """
    momento = datetime.now(UTC) if completada else None
    tarea.completada = completada
    tarea.completada_en = momento

    if tarea.tarea_padre_id is None:
        # Es una tarea principal: sus subtareas la siguen.
        for subtarea in listar_subtareas(sesion, tarea):
            if completada and subtarea.completada:
                continue  # ya estaba completada: conserva su momento
            subtarea.completada = completada
            subtarea.completada_en = momento
    elif not completada:
        # Es una subtarea que vuelve a pendientes: su tarea padre también.
        padre = sesion.get(Tarea, tarea.tarea_padre_id)
        if padre is not None and padre.completada:
            padre.completada = False
            padre.completada_en = None


def borrar_tarea(sesion: Session, tarea_id: uuid.UUID) -> Tarea:
    """Borrado suave: la tarea se marca como borrada, la fila no se elimina.

    Spec: borrar una tarea con subtareas borra también sus subtareas. Todas
    reciben el mismo momento, para poder deshacerlo junto.
    Devuelve la tarea borrada: su `actualizada_en` hace falta para deshacer.
    """
    tarea = obtener_tarea(sesion, tarea_id)
    momento = datetime.now(UTC)
    tarea.borrada_en = momento
    for subtarea in listar_subtareas(sesion, tarea):
        subtarea.borrada_en = momento
    sesion.commit()
    return tarea


def mover_tarea(sesion: Session, tarea_id: uuid.UUID, lista_id: uuid.UUID) -> Tarea:
    """Mueve una tarea a otra lista (spec, apartado 2).

    - Una tarea se mueve con sus subtareas.
    - Una subtarea movida pasa a ser una tarea normal en la otra lista.
    - En la lista de destino aparece la primera, como una tarea nueva.
    - Lo demás (completada, favorita, fecha...) no cambia.
    """
    tarea = obtener_tarea(sesion, tarea_id)
    obtener_lista(sesion, lista_id)  # 404 si la lista de destino no existe
    if lista_id == tarea.lista_id:
        raise DatosNoValidos("La tarea ya está en esa lista")

    # Las subtareas se buscan antes de cambiar nada. Si es una subtarea,
    # no tiene: la lista sale vacía.
    subtareas = listar_subtareas(sesion, tarea)

    tarea.posicion = _posicion_primera(sesion, lista_id)
    tarea.lista_id = lista_id
    tarea.tarea_padre_id = None
    for subtarea in subtareas:
        subtarea.lista_id = lista_id
    sesion.commit()
    return tarea


def reordenar_tarea(
    sesion: Session, tarea_id: uuid.UUID, despues_de: uuid.UUID | None
) -> Lista:
    """Coloca una tarea pendiente justo detrás de otra (o la primera).

    - Solo entre hermanas: tareas pendientes de la misma lista y con la misma
      tarea padre. Una tarea no sale de su lista y una subtarea no sale de su
      tarea (para eso está Mover a otra lista).
    - Spec: si se arrastra una tarea en una lista ordenada por fecha, la lista
      pasa a orden manual partiendo del orden que se estaba viendo, y solo se
      mueve la tarea arrastrada.
    - Las subtareas siempre están en orden manual: arrastrarlas no cambia el
      modo de la lista.

    Devuelve la lista: el frontend necesita su modo y su versión para el
    aviso "Cambiado a orden manual" con Deshacer.
    """
    tarea = obtener_tarea(sesion, tarea_id)
    if tarea.completada:
        raise DatosNoValidos("Las tareas completadas no se reordenan")
    lista = obtener_lista(sesion, tarea.lista_id)

    hermanas = list(
        sesion.scalars(
            select(Tarea).where(
                Tarea.lista_id == tarea.lista_id,
                Tarea.borrada_en.is_(None),
                Tarea.completada.is_(False),
                # "is_not_distinct_from" es "==" que también vale para NULL:
                # las tareas principales tienen tarea_padre_id vacío.
                Tarea.tarea_padre_id.is_not_distinct_from(tarea.tarea_padre_id),
            )
        )
    )

    if tarea.tarea_padre_id is None and lista.modo_orden == "fecha":
        # Se parte del orden por fecha que se estaba viendo...
        hermanas.sort(key=clave_fecha)
        lista.modo_orden = "manual"
    else:
        hermanas.sort(key=clave_manual)
    # ...y solo se mueve la tarea arrastrada.
    recolocar(hermanas, tarea, despues_de)

    # Un solo commit: el cambio de modo y las posiciones, o nada.
    sesion.commit()
    return lista
