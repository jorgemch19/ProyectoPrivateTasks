"""Pruebas de las subtareas (fase 5).

Una prueba por cada fila de subtareas de la tabla de reglas del spec
(apartado 2), más los errores al crearlas.
"""

import uuid

import pytest


# --- Ayudas ---


def crear(cliente, lista_id: str, titulo: str, tarea_padre_id: str | None = None):
    """POST /api/tasks, con tarea padre o sin ella. Devuelve la respuesta."""
    cuerpo = {"lista_id": lista_id, "titulo": titulo}
    if tarea_padre_id is not None:
        cuerpo["tarea_padre_id"] = tarea_padre_id
    return cliente.post("/api/tasks", json=cuerpo)


def completar(cliente, tarea_id: str, completada: bool = True) -> dict:
    respuesta = cliente.patch(f"/api/tasks/{tarea_id}", json={"completada": completada})
    assert respuesta.status_code == 200
    return respuesta.json()


def estado(cliente, lista_id: str) -> dict[str, dict]:
    """Todas las tareas de la lista, por título, tal como las devuelve la API."""
    tareas = cliente.get(f"/api/lists/{lista_id}/tasks").json()
    return {tarea["titulo"]: tarea for tarea in tareas}


def hechas(cliente, lista_id: str) -> dict[str, bool]:
    """Título → ¿completada? Para comprobar varias tareas de un vistazo."""
    return {titulo: t["completada"] for titulo, t in estado(cliente, lista_id).items()}


@pytest.fixture
def examen(cliente, crear_lista) -> dict:
    """Una lista con la tarea "Examen" y sus subtareas "Tema 1", "Tema 2" y "Tema 3".

    Devuelve los ids: {"lista": ..., "Examen": ..., "Tema 1": ..., ...}
    """
    lista = crear_lista()
    padre = crear(cliente, lista["id"], "Examen").json()
    ids = {"lista": lista["id"], "Examen": padre["id"]}
    for titulo in ("Tema 1", "Tema 2", "Tema 3"):
        ids[titulo] = crear(cliente, lista["id"], titulo, padre["id"]).json()["id"]
    return ids


# --- Crear ---


def test_crear_una_subtarea(cliente, crear_lista):
    lista = crear_lista()
    padre = crear(cliente, lista["id"], "Examen").json()

    respuesta = crear(cliente, lista["id"], "Tema 1", padre["id"])

    assert respuesta.status_code == 201
    subtarea = respuesta.json()
    assert subtarea["tarea_padre_id"] == padre["id"]
    assert subtarea["lista_id"] == lista["id"]
    # Aparece al pedir las tareas de la lista, junto a su tarea padre.
    assert estado(cliente, lista["id"])["Tema 1"]["tarea_padre_id"] == padre["id"]


def test_una_tarea_normal_no_tiene_tarea_padre(cliente, crear_lista):
    lista = crear_lista()
    tarea = crear(cliente, lista["id"], "Comprar pan").json()
    assert tarea["tarea_padre_id"] is None


def test_las_subtareas_nuevas_van_al_final_de_su_tarea(cliente, examen):
    """Decisión de la fase 5: como en Google Tasks, la subtarea nueva va la última."""
    tareas = estado(cliente, examen["lista"])
    posiciones = [tareas[titulo]["posicion"] for titulo in ("Tema 1", "Tema 2", "Tema 3")]
    assert posiciones == sorted(posiciones)


def test_una_subtarea_nueva_no_cambia_la_tarea_principal_primera(
    cliente, crear_lista
):
    """Las tareas principales siguen apareciendo las primeras al crearlas."""
    lista = crear_lista()
    vieja = crear(cliente, lista["id"], "Vieja").json()
    crear(cliente, lista["id"], "Subtarea", vieja["id"])
    nueva = crear(cliente, lista["id"], "Nueva").json()

    assert nueva["posicion"] < vieja["posicion"]


def test_subtarea_de_una_tarea_que_no_existe(cliente, crear_lista):
    lista = crear_lista()
    respuesta = crear(cliente, lista["id"], "Huérfana", str(uuid.uuid4()))
    assert respuesta.status_code == 404


def test_subtarea_de_una_tarea_borrada(cliente, crear_lista):
    lista = crear_lista()
    padre = crear(cliente, lista["id"], "Examen").json()
    cliente.delete(f"/api/tasks/{padre['id']}")

    respuesta = crear(cliente, lista["id"], "Tema 1", padre["id"])

    assert respuesta.status_code == 404


def test_una_subtarea_no_puede_tener_subtareas(cliente, examen):
    """Spec: solo un nivel."""
    respuesta = crear(cliente, examen["lista"], "Apartado 1.1", examen["Tema 1"])

    assert respuesta.status_code == 422
    assert "Apartado 1.1" not in estado(cliente, examen["lista"])


def test_la_tarea_padre_tiene_que_estar_en_la_misma_lista(cliente, crear_lista):
    trabajo = crear_lista("Trabajo")
    casa = crear_lista("Casa")
    padre = crear(cliente, trabajo["id"], "Informe").json()

    respuesta = crear(cliente, casa["id"], "Gráficos", padre["id"])

    assert respuesta.status_code == 422
    assert estado(cliente, casa["id"]) == {}


def test_no_se_anaden_subtareas_a_una_tarea_completada(cliente, crear_lista):
    """Decisión de la fase 5: una tarea completada tiene siempre todas sus
    subtareas completadas, así que no se le pueden añadir pendientes."""
    lista = crear_lista()
    padre = crear(cliente, lista["id"], "Examen").json()
    completar(cliente, padre["id"])

    respuesta = crear(cliente, lista["id"], "Tema 1", padre["id"])

    assert respuesta.status_code == 422
    assert "Tema 1" not in estado(cliente, lista["id"])


# --- Completar y desmarcar (spec, apartado 2) ---


def test_completar_la_tarea_padre_completa_sus_subtareas(cliente, examen):
    """Spec: completar una tarea con subtareas → se completan la tarea y
    todas sus subtareas."""
    completar(cliente, examen["Examen"])

    assert hechas(cliente, examen["lista"]) == {
        "Examen": True,
        "Tema 1": True,
        "Tema 2": True,
        "Tema 3": True,
    }
    # Todas en el mismo momento: se completaron juntas.
    tareas = estado(cliente, examen["lista"])
    momentos = {tareas[t]["completada_en"] for t in ("Examen", "Tema 1", "Tema 2")}
    assert len(momentos) == 1


def test_una_subtarea_completada_antes_conserva_su_momento(cliente, examen):
    """Al completar después la tarea padre, las subtareas ya completadas no
    cambian: se agrupan dentro de ella tal como estaban."""
    antes = completar(cliente, examen["Tema 2"])

    completar(cliente, examen["Examen"])

    tareas = estado(cliente, examen["lista"])
    assert tareas["Tema 2"]["completada_en"] == antes["completada_en"]
    assert tareas["Tema 1"]["completada_en"] == tareas["Examen"]["completada_en"]


def test_desmarcar_la_tarea_padre_desmarca_todas_sus_subtareas(cliente, examen):
    """Spec: desmarcar una tarea completada → vuelven a pendientes la tarea
    y todas sus subtareas (también las que se completaron antes, solas)."""
    completar(cliente, examen["Tema 2"])
    completar(cliente, examen["Examen"])

    completar(cliente, examen["Examen"], False)

    assert hechas(cliente, examen["lista"]) == {
        "Examen": False,
        "Tema 1": False,
        "Tema 2": False,
        "Tema 3": False,
    }
    tareas = estado(cliente, examen["lista"])
    assert all(t["completada_en"] is None for t in tareas.values())


def test_completar_una_subtarea_sola(cliente, examen):
    """Spec: completar una subtarea sola → va a Completadas indicando a qué
    tarea pertenece. En el backend: solo cambia ella, y sigue apuntando a su
    tarea padre (con eso el frontend muestra "de: Examen")."""
    subtarea = completar(cliente, examen["Tema 1"])

    assert subtarea["tarea_padre_id"] == examen["Examen"]
    assert hechas(cliente, examen["lista"]) == {
        "Examen": False,
        "Tema 1": True,
        "Tema 2": False,
        "Tema 3": False,
    }


def test_completar_todas_las_subtareas_no_completa_la_tarea_padre(cliente, examen):
    """Spec: completar todas las subtareas → la tarea padre no se completa sola."""
    for titulo in ("Tema 1", "Tema 2", "Tema 3"):
        completar(cliente, examen[titulo])

    assert hechas(cliente, examen["lista"])["Examen"] is False


def test_desmarcar_una_subtarea_de_una_tarea_completada(cliente, examen):
    """Spec: vuelven a pendientes la subtarea y la tarea padre; las demás
    subtareas siguen completadas."""
    completar(cliente, examen["Examen"])

    completar(cliente, examen["Tema 1"], False)

    assert hechas(cliente, examen["lista"]) == {
        "Examen": False,
        "Tema 1": False,
        "Tema 2": True,
        "Tema 3": True,
    }
    assert estado(cliente, examen["lista"])["Examen"]["completada_en"] is None


def test_desmarcar_una_subtarea_de_una_tarea_pendiente(cliente, examen):
    """Si la tarea padre ya estaba pendiente, no cambia nada más."""
    completar(cliente, examen["Tema 1"])
    completar(cliente, examen["Tema 2"])

    completar(cliente, examen["Tema 1"], False)

    assert hechas(cliente, examen["lista"]) == {
        "Examen": False,
        "Tema 1": False,
        "Tema 2": True,
        "Tema 3": False,
    }


def test_completar_dos_veces_no_cambia_el_momento(cliente, examen):
    """Repetir la misma petición da el mismo resultado (idempotencia)."""
    primera = completar(cliente, examen["Examen"])

    segunda = completar(cliente, examen["Examen"])

    assert segunda["completada_en"] == primera["completada_en"]
    tareas = estado(cliente, examen["lista"])
    assert tareas["Tema 1"]["completada_en"] == primera["completada_en"]


def test_otros_cambios_no_tocan_las_subtareas(cliente, examen):
    """Marcar la tarea padre como favorita no cambia nada de sus subtareas."""
    cliente.patch(f"/api/tasks/{examen['Examen']}", json={"favorita": True})

    tareas = estado(cliente, examen["lista"])
    assert tareas["Examen"]["favorita"] is True
    assert tareas["Tema 1"]["favorita"] is False


# --- Borrar ---


def test_borrar_la_tarea_padre_borra_sus_subtareas(cliente, examen):
    """Spec: borrar una tarea con subtareas → se borran también sus subtareas."""
    respuesta = cliente.delete(f"/api/tasks/{examen['Examen']}")

    assert respuesta.status_code == 200
    assert estado(cliente, examen["lista"]) == {}
    # Ya no existen: no se pueden cambiar.
    respuesta = cliente.patch(f"/api/tasks/{examen['Tema 1']}", json={"completada": True})
    assert respuesta.status_code == 404


def test_borrar_una_subtarea_no_toca_las_demas(cliente, examen):
    cliente.delete(f"/api/tasks/{examen['Tema 2']}")

    assert set(estado(cliente, examen["lista"])) == {"Examen", "Tema 1", "Tema 3"}


def test_las_subtareas_de_otra_tarea_no_se_tocan(cliente, examen):
    """Completar o borrar una tarea solo afecta a SUS subtareas."""
    otra = crear(cliente, examen["lista"], "Mudanza").json()
    crear(cliente, examen["lista"], "Cajas", otra["id"])

    completar(cliente, examen["Examen"])
    cliente.delete(f"/api/tasks/{examen['Examen']}")

    assert hechas(cliente, examen["lista"]) == {"Mudanza": False, "Cajas": False}
