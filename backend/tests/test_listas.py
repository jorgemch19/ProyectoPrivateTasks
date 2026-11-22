"""Pruebas de las listas (fase 1)."""

import uuid

import pytest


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
