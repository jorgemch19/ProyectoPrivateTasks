"""Favoritas (fase 9): tareas de TODAS las listas a la vez.

Reúne tareas de varias listas, también de las ocultas (spec, apartado 2:
"sus favoritas siguen en Favoritas"). Lo borrado nunca sale: ni las tareas
borradas ni las de una lista borrada.

(Hasta la fase 9D, aquí estaba también la búsqueda. Ahora el buscador
filtra en el navegador las tareas que ya se ven, sin preguntar al servidor.)

Cada tarea va acompañada del título de su tarea padre (o None si no es una
subtarea), para que el frontend pueda escribir "de: Preparar examen".
"""

from sqlalchemy import Select, select
from sqlalchemy.orm import Session, aliased

from app.modelos import Lista, Tarea

# Una tarea y el título de su tarea padre (None si es una tarea principal).
TareaConPadre = tuple[Tarea, str | None]

# La tarea padre es otra fila de la misma tabla `tareas`. Para unir la tabla
# consigo misma, SQL necesita dos nombres: "Tarea" (la que buscamos) y
# "Padre" (su tarea padre). `aliased` crea ese segundo nombre.
Padre = aliased(Tarea, name="padre")


def _tareas_no_borradas() -> Select:
    """La consulta de base: tarea + título de su padre, sin nada borrado.

    - `join` con Lista: para dejar fuera las tareas de una lista borrada.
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
