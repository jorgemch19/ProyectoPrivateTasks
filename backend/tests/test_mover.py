"""Pruebas de mover tareas a otra lista (fase 6).

Spec, apartado 2:
- Mover una tarea a otra lista → sus subtareas se mueven con ella.
- Mover una subtarea a otra lista → pasa a ser una tarea normal en esa lista.
"""

import uuid

import pytest


# --- Ayudas ---


def crear(cliente, lista_id: str, titulo: str, tarea_padre_id: str | None = None) -> dict:
    cuerpo = {"lista_id": lista_id, "titulo": titulo}
    if tarea_padre_id is not None:
        cuerpo["tarea_padre_id"] = tarea_padre_id
    respuesta = cliente.post("/api/tasks", json=cuerpo)
    assert respuesta.status_code == 201
    return respuesta.json()


def mover(cliente, tarea_id: str, lista_id: str):
    return cliente.post(f"/api/tasks/{tarea_id}/move", json={"lista_id": lista_id})


def tareas(cliente, lista_id: str) -> dict[str, dict]:
    """Las tareas de la lista por título, tal como las devuelve la API."""
    respuesta = cliente.get(f"/api/lists/{lista_id}/tasks").json()
    return {tarea["titulo"]: tarea for tarea in respuesta}


def titulos(cliente, lista_id: str) -> list[str]:
    """Los títulos de las tareas principales, en el orden de la API."""
    respuesta = cliente.get(f"/api/lists/{lista_id}/tasks").json()
    return [t["titulo"] for t in respuesta if t["tarea_padre_id"] is None]


@pytest.fixture
def dos_listas(cliente, crear_lista) -> dict:
    """"Universidad" con "Examen" (y sus subtareas "Tema 1" y "Tema 2") y
    "Casa" con "Barrer". Devuelve los ids por nombre o título."""
    uni = crear_lista("Universidad")
    casa = crear_lista("Casa")
    examen = crear(cliente, uni["id"], "Examen")
    ids = {"Universidad": uni["id"], "Casa": casa["id"], "Examen": examen["id"]}
    for titulo in ("Tema 1", "Tema 2"):
        ids[titulo] = crear(cliente, uni["id"], titulo, examen["id"])["id"]
    ids["Barrer"] = crear(cliente, casa["id"], "Barrer")["id"]
    return ids


# --- Reglas ---


def test_mover_una_tarea_a_otra_lista(cliente, dos_listas):
    respuesta = mover(cliente, dos_listas["Barrer"], dos_listas["Universidad"])

    assert respuesta.status_code == 200
    assert respuesta.json()["lista_id"] == dos_listas["Universidad"]
    assert "Barrer" in tareas(cliente, dos_listas["Universidad"])
    assert tareas(cliente, dos_listas["Casa"]) == {}


def test_la_tarea_movida_aparece_la_primera(cliente, dos_listas):
    """Decisión de la fase 6: como una tarea nueva, sale la primera."""
    mover(cliente, dos_listas["Barrer"], dos_listas["Universidad"])
    assert titulos(cliente, dos_listas["Universidad"]) == ["Barrer", "Examen"]


def test_las_subtareas_se_mueven_con_su_tarea(cliente, dos_listas):
    """Spec: mover una tarea a otra lista → sus subtareas se mueven con ella."""
    mover(cliente, dos_listas["Examen"], dos_listas["Casa"])

    en_casa = tareas(cliente, dos_listas["Casa"])
    assert set(en_casa) == {"Barrer", "Examen", "Tema 1", "Tema 2"}
    # Siguen siendo subtareas de "Examen".
    assert en_casa["Tema 1"]["tarea_padre_id"] == dos_listas["Examen"]
    assert en_casa["Tema 2"]["tarea_padre_id"] == dos_listas["Examen"]
    assert tareas(cliente, dos_listas["Universidad"]) == {}


def test_una_subtarea_movida_pasa_a_ser_tarea_normal(cliente, dos_listas):
    """Spec: mover una subtarea a otra lista → pasa a ser una tarea normal."""
    respuesta = mover(cliente, dos_listas["Tema 1"], dos_listas["Casa"])

    assert respuesta.json()["tarea_padre_id"] is None
    assert titulos(cliente, dos_listas["Casa"]) == ["Tema 1", "Barrer"]
    # Su antigua tarea padre se queda con las demás subtareas.
    assert set(tareas(cliente, dos_listas["Universidad"])) == {"Examen", "Tema 2"}


def test_mover_no_cambia_nada_mas(cliente, dos_listas):
    """Completada, favorita, fecha... se quedan como estaban."""
    cambios = {"completada": True, "favorita": True, "fecha": "2026-12-01", "hora": "18:00"}
    cliente.patch(f"/api/tasks/{dos_listas['Barrer']}", json=cambios)

    movida = mover(cliente, dos_listas["Barrer"], dos_listas["Universidad"]).json()

    assert movida["completada"] is True
    assert movida["favorita"] is True
    assert movida["fecha"] == "2026-12-01"
    assert movida["hora"] == "18:00:00"


# --- Errores ---


def test_mover_a_la_misma_lista_no_hace_nada(cliente, dos_listas):
    respuesta = mover(cliente, dos_listas["Barrer"], dos_listas["Casa"])
    assert respuesta.status_code == 422


def test_mover_a_una_lista_que_no_existe(cliente, dos_listas):
    respuesta = mover(cliente, dos_listas["Barrer"], str(uuid.uuid4()))

    assert respuesta.status_code == 404
    assert "Barrer" in tareas(cliente, dos_listas["Casa"])


def test_mover_a_una_lista_borrada(cliente, dos_listas):
    cliente.delete(f"/api/lists/{dos_listas['Universidad']}")
    respuesta = mover(cliente, dos_listas["Barrer"], dos_listas["Universidad"])
    assert respuesta.status_code == 404


def test_mover_una_tarea_que_no_existe(cliente, dos_listas):
    respuesta = mover(cliente, str(uuid.uuid4()), dos_listas["Casa"])
    assert respuesta.status_code == 404


def test_mover_una_tarea_borrada(cliente, dos_listas):
    cliente.delete(f"/api/tasks/{dos_listas['Barrer']}")
    respuesta = mover(cliente, dos_listas["Barrer"], dos_listas["Universidad"])
    assert respuesta.status_code == 404


def test_mover_sin_sesion(cliente_sin_sesion):
    respuesta = mover(cliente_sin_sesion, str(uuid.uuid4()), str(uuid.uuid4()))
    assert respuesta.status_code == 401
