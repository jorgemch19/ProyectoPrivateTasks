"""Pruebas de las tareas (fase 1)."""

import uuid

import pytest

from app.modelos import Tarea


def titulos(cliente, lista_id: str) -> list[str]:
    """Los títulos de una lista, en el orden en que los devuelve la API."""
    tareas = cliente.get(f"/api/lists/{lista_id}/tasks").json()
    return [tarea["titulo"] for tarea in tareas]


def completar(cliente, tarea_id: str, completada: bool = True):
    return cliente.patch(f"/api/tasks/{tarea_id}", json={"completada": completada})


# --- Crear ---


def test_crear_tarea(cliente, crear_lista):
    lista = crear_lista()

    respuesta = cliente.post(
        "/api/tasks", json={"lista_id": lista["id"], "titulo": "Comprar pan"}
    )

    assert respuesta.status_code == 201
    tarea = respuesta.json()
    assert tarea["titulo"] == "Comprar pan"
    assert tarea["lista_id"] == lista["id"]
    assert tarea["completada"] is False
    assert tarea["completada_en"] is None


def test_una_tarea_nueva_aparece_la_primera(cliente, crear_lista, crear_tarea):
    """Spec, Orden manual: una tarea nueva aparece la primera."""
    lista = crear_lista()
    crear_tarea(lista["id"], "Primera")
    crear_tarea(lista["id"], "Segunda")
    crear_tarea(lista["id"], "Tercera")

    assert titulos(cliente, lista["id"]) == ["Tercera", "Segunda", "Primera"]


def test_cada_lista_tiene_sus_tareas(cliente, crear_lista, crear_tarea):
    trabajo = crear_lista("Trabajo")
    casa = crear_lista("Casa")
    crear_tarea(trabajo["id"], "Informe")
    crear_tarea(casa["id"], "Fregar")

    assert titulos(cliente, trabajo["id"]) == ["Informe"]
    assert titulos(cliente, casa["id"]) == ["Fregar"]


@pytest.mark.parametrize("titulo", ["", "   "])
def test_titulo_vacio_no_crea_la_tarea(cliente, crear_lista, titulo):
    """Spec, apartado 5: título vacío al crear una tarea → no se crea."""
    lista = crear_lista()

    respuesta = cliente.post(
        "/api/tasks", json={"lista_id": lista["id"], "titulo": titulo}
    )

    assert respuesta.status_code == 422
    assert titulos(cliente, lista["id"]) == []


def test_tarea_en_lista_que_no_existe(cliente):
    respuesta = cliente.post(
        "/api/tasks", json={"lista_id": str(uuid.uuid4()), "titulo": "Huérfana"}
    )
    assert respuesta.status_code == 404


def test_tareas_de_lista_que_no_existe(cliente):
    respuesta = cliente.get(f"/api/lists/{uuid.uuid4()}/tasks")
    assert respuesta.status_code == 404


# --- Completar ---


def test_completar_una_tarea_la_manda_al_final(cliente, crear_lista, crear_tarea):
    """Spec: las completadas van al final de su lista."""
    lista = crear_lista()
    crear_tarea(lista["id"], "C")
    b = crear_tarea(lista["id"], "B")
    crear_tarea(lista["id"], "A")  # orden: A, B, C

    respuesta = completar(cliente, b["id"])

    assert respuesta.status_code == 200
    assert respuesta.json()["completada"] is True
    assert respuesta.json()["completada_en"] is not None
    assert titulos(cliente, lista["id"]) == ["A", "C", "B"]


def test_las_completadas_mas_recientes_van_primero(cliente, crear_lista, crear_tarea):
    lista = crear_lista()
    uno = crear_tarea(lista["id"], "Uno")
    dos = crear_tarea(lista["id"], "Dos")
    crear_tarea(lista["id"], "Pendiente")

    completar(cliente, uno["id"])
    completar(cliente, dos["id"])

    assert titulos(cliente, lista["id"]) == ["Pendiente", "Dos", "Uno"]


def test_desmarcar_la_devuelve_a_pendientes(cliente, crear_lista, crear_tarea):
    lista = crear_lista()
    crear_tarea(lista["id"], "B")
    a = crear_tarea(lista["id"], "A")
    completar(cliente, a["id"])

    respuesta = completar(cliente, a["id"], completada=False)

    assert respuesta.json()["completada"] is False
    assert respuesta.json()["completada_en"] is None
    # Vuelve a su sitio (conserva su posición).
    assert titulos(cliente, lista["id"]) == ["A", "B"]


def test_cambiar_tarea_que_no_existe(cliente):
    respuesta = completar(cliente, str(uuid.uuid4()))
    assert respuesta.status_code == 404


# --- Eliminar ---


def test_eliminar_una_tarea(cliente, sesion, crear_lista, crear_tarea):
    lista = crear_lista()
    crear_tarea(lista["id"], "Se queda")
    borrar = crear_tarea(lista["id"], "Se va")

    respuesta = cliente.delete(f"/api/tasks/{borrar['id']}")

    assert respuesta.status_code == 204
    assert titulos(cliente, lista["id"]) == ["Se queda"]

    # Borrado suave: la fila sigue en la base de datos, marcada como borrada.
    fila = sesion.get(Tarea, uuid.UUID(borrar["id"]))
    assert fila is not None
    assert fila.borrada_en is not None


def test_una_tarea_eliminada_ya_no_se_puede_cambiar(cliente, crear_lista, crear_tarea):
    lista = crear_lista()
    tarea = crear_tarea(lista["id"], "Borrada")
    cliente.delete(f"/api/tasks/{tarea['id']}")

    assert completar(cliente, tarea["id"]).status_code == 404
    assert cliente.delete(f"/api/tasks/{tarea['id']}").status_code == 404


def test_eliminar_tarea_que_no_existe(cliente):
    assert cliente.delete(f"/api/tasks/{uuid.uuid4()}").status_code == 404
