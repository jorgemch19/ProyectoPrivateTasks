"""Favoritas y búsqueda (fase 9): tareas de TODAS las listas a la vez.

Las dos vistas reúnen tareas de varias listas, también de las ocultas (spec,
apartado 2: "sus favoritas siguen en Favoritas"; Búsqueda: "también en las
ocultas y en las completadas"). Lo borrado nunca sale: ni las tareas borradas
ni las de una lista borrada.

Cada tarea va acompañada del título de su tarea padre (o None si no es una
subtarea), para que el frontend pueda escribir "de: Preparar examen".
"""

import uuid

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session, aliased

from app.modelos import Lista, Tarea
from app.servicios import DatosNoValidos
from app.servicios.orden import ordenar_tareas

# Una tarea y el título de su tarea padre (None si es una tarea principal).
TareaConPadre = tuple[Tarea, str | None]

# Como mucho, cuántos resultados devuelve la búsqueda.
MAXIMO_RESULTADOS = 100

# La tarea padre es otra fila de la misma tabla `tareas`. Para unir la tabla
# consigo misma, SQL necesita dos nombres: "Tarea" (la que buscamos) y
# "Padre" (su tarea padre). `aliased` crea ese segundo nombre.
Padre = aliased(Tarea, name="padre")


def _tareas_no_borradas() -> Select:
    """La consulta de base: tarea + título de su padre, sin nada borrado.

    - `join` con Lista: para dejar fuera las tareas de una lista borrada (y
      para poder ordenar por el orden de las listas).
    - `outerjoin` con Padre: "si tiene tarea padre, tráeme su título; si no,
      vacío". Un `join` normal dejaría fuera las tareas principales.
    """
    return (
        select(Tarea, Padre.titulo)
        .join(Lista, Lista.id == Tarea.lista_id)
        .outerjoin(Padre, Padre.id == Tarea.tarea_padre_id)
        .where(Tarea.borrada_en.is_(None), Lista.borrada_en.is_(None))
    )


def listar_favoritas(sesion: Session) -> list[TareaConPadre]:
    """Las tareas con estrella de todas las listas (spec: vista Favoritas).

    Orden: primero las pendientes y después las completadas (en la pantalla
    van en "Completadas (n)"). Dentro de cada grupo, la marcada como favorita
    más recientemente, primero (spec, apartado 2, "Orden: Favoritas").
    """
    consulta = (
        _tareas_no_borradas()
        .where(Tarea.favorita.is_(True))
        .order_by(
            Tarea.completada,  # False (pendiente) va antes que True
            Tarea.favorita_en.desc().nulls_last(),
            Tarea.creada_en,
        )
    )
    return [(tarea, padre) for tarea, padre in sesion.execute(consulta)]


def escapar_like(texto: str) -> str:
    """Hace que % y _ se busquen como letras normales.

    En un patrón de LIKE, "%" significa "cualquier texto" y "_" "cualquier
    letra". Sin escaparlos, buscar "100%" encontraría también "1000 euros".
    Delante de cada uno se pone "\\", que significa "esto va tal cual"
    (y la propia "\\" también se escapa, por si la escribes).
    """
    return texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def buscar_tareas(sesion: Session, texto: str) -> list[TareaConPadre]:
    """Las tareas cuyo título contiene `texto` (spec: Búsqueda).

    - Sin distinguir mayúsculas (ILIKE) ni tildes (unaccent, migración 0007):
      "etica" encuentra "Ética".
    - En todas las listas, también las ocultas, y también las completadas.
    - Orden: primero las pendientes, en el orden de las listas (como en el
      panel) y, dentro de cada lista, como se ven en su columna (manual o por
      fecha, cada tarea seguida de sus subtareas). Después las completadas,
      la completada más recientemente primero.
    - Como mucho MAXIMO_RESULTADOS. Si hay más, sobran antes las completadas.
    """
    limpio = texto.strip()
    if not limpio:
        raise DatosNoValidos("Escribe algo para buscar")

    patron = f"%{escapar_like(limpio)}%"
    consulta = (
        _tareas_no_borradas()
        .add_columns(Lista.modo_orden)
        .where(
            func.unaccent(Tarea.titulo).ilike(func.unaccent(patron), escape="\\")
        )
        # Este orden decide qué se queda dentro del máximo y en qué orden
        # aparecen las listas. El orden fino de cada lista se hace después.
        # Las pendientes no tienen `completada_en` (todas empatan), así que
        # pasan directamente al orden de las listas; las completadas, en
        # cambio, van de la más reciente a la más antigua.
        .order_by(
            Tarea.completada,
            Tarea.completada_en.desc(),
            Lista.posicion,
            Lista.creada_en,
        )
        .limit(MAXIMO_RESULTADOS)
    )
    filas = sesion.execute(consulta).all()

    padres: dict[uuid.UUID, str | None] = {}
    # Las tareas de cada lista, en el orden en que aparecen las listas.
    # (Un dict de Python recuerda el orden en que se añadieron las claves.)
    por_lista: dict[uuid.UUID, tuple[str, list[Tarea]]] = {}
    for tarea, padre, modo_orden in filas:
        padres[tarea.id] = padre
        por_lista.setdefault(tarea.lista_id, (modo_orden, []))[1].append(tarea)

    pendientes: list[Tarea] = []
    completadas: list[Tarea] = []
    for modo_orden, tareas in por_lista.values():
        # Las mismas reglas que la columna de esa lista (servicios/orden.py).
        for tarea in ordenar_tareas(tareas, modo_orden):
            (completadas if tarea.completada else pendientes).append(tarea)
    completadas.sort(key=lambda tarea: tarea.completada_en, reverse=True)

    return [(tarea, padres[tarea.id]) for tarea in pendientes + completadas]
