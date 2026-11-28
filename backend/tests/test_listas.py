"""Pruebas de las listas (fase 1: crear; fase 6: cambiar el nombre y borrar)."""

import uuid

import pytest

from app.modelos import Lista, Tarea


def test_sin_listas_devuelve_vacio(cliente):
    assert cliente.get("/api/lists").json() == []


def test_crear_lista(cliente):
    respuesta = cliente.post("/api/lists", json={"nombre": "Trabajo"})

    assert respuesta.status_code == 201
    lista = respuesta.json()
    assert lista["nombre"] == "Trabajo"
    assert uuid.UUID(lista["id"])  # tiene un identificador único


def test_las_listas_se_guardan_en_orden_de_creacion(cliente, crear_lista):
    crear_lista("Trabajo")
    crear_lista("Casa")
    crear_lista("Universidad")

    nombres = [lista["nombre"] for lista in cliente.get("/api/lists").json()]
    assert nombres == ["Trabajo", "Casa", "Universidad"]


def test_el_nombre_se_guarda_sin_espacios_sobrantes(cliente):
    lista = cliente.post("/api/lists", json={"nombre": "  Casa  "}).json()
    assert lista["nombre"] == "Casa"


@pytest.mark.parametrize("nombre", ["", "   "])
def test_nombre_vacio_no_crea_la_lista(cliente, nombre):
    """Spec, apartado 5: título vacío al crear una lista → no se crea."""
    respuesta = cliente.post("/api/lists", json={"nombre": nombre})

    assert respuesta.status_code == 422
    assert cliente.get("/api/lists").json() == []


def test_nombre_demasiado_largo_no_crea_la_lista(cliente):
    respuesta = cliente.post("/api/lists", json={"nombre": "a" * 101})
    assert respuesta.status_code == 422


# --- Cambiar el nombre (fase 6) ---


def test_cambiar_el_nombre_de_una_lista(cliente, crear_lista):
    lista = crear_lista("Trabajo")

    respuesta = cliente.patch(f"/api/lists/{lista['id']}", json={"nombre": "  Oficina "})

    assert respuesta.status_code == 200
    assert respuesta.json()["nombre"] == "Oficina"
    assert [l["nombre"] for l in cliente.get("/api/lists").json()] == ["Oficina"]


@pytest.mark.parametrize("nombre", ["", "   "])
def test_nombre_vacio_no_cambia_la_lista(cliente, crear_lista, nombre):
    """Spec, apartado 5: título borrado al editar → se recupera el anterior."""
    lista = crear_lista("Trabajo")

    respuesta = cliente.patch(f"/api/lists/{lista['id']}", json={"nombre": nombre})

    assert respuesta.status_code == 422
    assert cliente.get("/api/lists").json()[0]["nombre"] == "Trabajo"


def test_cambiar_el_nombre_de_una_lista_que_no_existe(cliente):
    respuesta = cliente.patch(f"/api/lists/{uuid.uuid4()}", json={"nombre": "Casa"})
    assert respuesta.status_code == 404


def test_la_version_cambia_al_guardar(cliente, crear_lista):
    """`actualizada_en` es la "versión": cambia con cada cambio guardado."""
    lista = crear_lista("Trabajo")
    cambiada = cliente.patch(f"/api/lists/{lista['id']}", json={"nombre": "Oficina"}).json()
    assert cambiada["actualizada_en"] != lista["actualizada_en"]


# --- Borrar (fase 6) ---


def test_borrar_una_lista_borra_sus_tareas(cliente, sesion, crear_lista, crear_tarea):
    """Spec: borrar una lista con tareas → se borran la lista y sus tareas."""
    trabajo = crear_lista("Trabajo")
    casa = crear_lista("Casa")
    tarea = crear_tarea(trabajo["id"], "Informe")
    crear_tarea(casa["id"], "Barrer")

    respuesta = cliente.delete(f"/api/lists/{trabajo['id']}")

    assert respuesta.status_code == 200
    assert respuesta.json()["id"] == trabajo["id"]
    assert [l["nombre"] for l in cliente.get("/api/lists").json()] == ["Casa"]
    assert cliente.get(f"/api/lists/{trabajo['id']}/tasks").status_code == 404
    assert cliente.patch(f"/api/tasks/{tarea['id']}", json={"favorita": True}).status_code == 404
    # La otra lista no se toca.
    assert len(cliente.get(f"/api/lists/{casa['id']}/tasks").json()) == 1

    # Borrado suave: las filas siguen, con el mismo momento de borrado.
    fila_lista = sesion.get(Lista, uuid.UUID(trabajo["id"]))
    fila_tarea = sesion.get(Tarea, uuid.UUID(tarea["id"]))
    assert fila_lista.borrada_en is not None
    assert fila_tarea.borrada_en == fila_lista.borrada_en


def test_borrar_una_lista_que_no_existe(cliente):
    assert cliente.delete(f"/api/lists/{uuid.uuid4()}").status_code == 404


def test_una_lista_borrada_no_se_borra_dos_veces(cliente, crear_lista):
    lista = crear_lista()
    cliente.delete(f"/api/lists/{lista['id']}")
    assert cliente.delete(f"/api/lists/{lista['id']}").status_code == 404


def test_una_lista_borrada_no_se_puede_renombrar(cliente, crear_lista):
    lista = crear_lista()
    cliente.delete(f"/api/lists/{lista['id']}")
    respuesta = cliente.patch(f"/api/lists/{lista['id']}", json={"nombre": "Otra"})
    assert respuesta.status_code == 404


def test_listas_sin_sesion(cliente_sin_sesion):
    id_cualquiera = uuid.uuid4()
    assert cliente_sin_sesion.patch(
        f"/api/lists/{id_cualquiera}", json={"nombre": "Casa"}
    ).status_code == 401
    assert cliente_sin_sesion.delete(f"/api/lists/{id_cualquiera}").status_code == 401
