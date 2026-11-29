"""Pruebas de las tareas (fase 1: crear, completar, eliminar;
fase 3: título, descripción, fecha, hora y favorita)."""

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


def test_crear_tarea_con_fecha(cliente, crear_lista):
    """Fase 11: desde un día del calendario, la tarea nace con esa fecha."""
    lista = crear_lista()

    respuesta = cliente.post(
        "/api/tasks",
        json={"lista_id": lista["id"], "titulo": "Examen", "fecha": "2026-11-13"},
    )

    assert respuesta.status_code == 201
    assert respuesta.json()["fecha"] == "2026-11-13"
    # Sin hora: es una tarea de todo el día.
    assert respuesta.json()["hora"] is None
    guardada = cliente.get(f"/api/lists/{lista['id']}/tasks").json()[0]
    assert guardada["fecha"] == "2026-11-13"


def test_crear_tarea_sin_fecha_sigue_igual(cliente, crear_lista):
    lista = crear_lista()

    respuesta = cliente.post(
        "/api/tasks", json={"lista_id": lista["id"], "titulo": "Comprar pan"}
    )

    assert respuesta.json()["fecha"] is None


def test_al_crear_no_se_pone_hora(cliente, crear_lista):
    """La hora se pone después, al editar la tarea: al crear, se ignora."""
    lista = crear_lista()

    respuesta = cliente.post(
        "/api/tasks",
        json={
            "lista_id": lista["id"],
            "titulo": "Examen",
            "fecha": "2026-11-13",
            "hora": "09:00",
        },
    )

    assert respuesta.status_code == 201
    assert respuesta.json()["hora"] is None


def test_una_tarea_nueva_con_fecha_tambien_aparece_la_primera(
    cliente, crear_lista, crear_tarea
):
    lista = crear_lista()
    crear_tarea(lista["id"], "Antes")

    cliente.post(
        "/api/tasks",
        json={"lista_id": lista["id"], "titulo": "Con fecha", "fecha": "2026-11-13"},
    )

    assert titulos(cliente, lista["id"]) == ["Con fecha", "Antes"]


@pytest.mark.parametrize("fecha", ["13/11/2026", "2026-02-30", "mañana", ""])
def test_fecha_mal_escrita_no_crea_la_tarea(cliente, crear_lista, fecha):
    lista = crear_lista()

    respuesta = cliente.post(
        "/api/tasks",
        json={"lista_id": lista["id"], "titulo": "Examen", "fecha": fecha},
    )

    assert respuesta.status_code == 422
    assert titulos(cliente, lista["id"]) == []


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

    # Responde con la tarea borrada: el frontend necesita su versión para deshacer.
    assert respuesta.status_code == 200
    assert respuesta.json()["id"] == borrar["id"]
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


# --- Detalles de la tarea (fase 3) ---


def cambiar(cliente, tarea_id: str, **cambios):
    """PATCH con solo los campos que se pasen."""
    return cliente.patch(f"/api/tasks/{tarea_id}", json=cambios)


def leer(cliente, tarea: dict) -> dict:
    """La tarea tal como la devuelve ahora la API (desde la lista)."""
    tareas = cliente.get(f"/api/lists/{tarea['lista_id']}/tasks").json()
    return next(t for t in tareas if t["id"] == tarea["id"])


@pytest.fixture
def tarea(crear_lista, crear_tarea) -> dict:
    """Una tarea recién creada, en su propia lista."""
    return crear_tarea(crear_lista()["id"], "Preparar el examen")


def test_una_tarea_nueva_no_tiene_detalles(tarea):
    assert tarea["descripcion"] == ""
    assert tarea["fecha"] is None
    assert tarea["hora"] is None
    assert tarea["favorita"] is False
    assert tarea["favorita_en"] is None


def test_cambiar_el_titulo(cliente, tarea):
    respuesta = cambiar(cliente, tarea["id"], titulo="  Preparar el examen de Redes ")

    assert respuesta.status_code == 200
    # Se quitan los espacios del principio y del final, como al crear.
    assert respuesta.json()["titulo"] == "Preparar el examen de Redes"
    assert leer(cliente, tarea)["titulo"] == "Preparar el examen de Redes"


@pytest.mark.parametrize("titulo", ["", "   ", None])
def test_titulo_vacio_no_cambia_nada(cliente, tarea, titulo):
    """Spec, apartado 5: título borrado al editar → se recupera el anterior.

    El frontend no llega a enviarlo; si llegara, el backend lo rechaza.
    """
    respuesta = cambiar(cliente, tarea["id"], titulo=titulo)

    assert respuesta.status_code == 422
    assert leer(cliente, tarea)["titulo"] == "Preparar el examen"


def test_cambiar_y_vaciar_la_descripcion(cliente, tarea):
    texto = "Temas 3 a 6 y los ejercicios del último boletín."
    assert cambiar(cliente, tarea["id"], descripcion=texto).json()["descripcion"] == texto

    respuesta = cambiar(cliente, tarea["id"], descripcion="")

    assert respuesta.status_code == 200
    assert leer(cliente, tarea)["descripcion"] == ""


def test_descripcion_demasiado_larga(cliente, tarea):
    respuesta = cambiar(cliente, tarea["id"], descripcion="x" * 5001)

    assert respuesta.status_code == 422
    assert leer(cliente, tarea)["descripcion"] == ""


def test_fecha_sin_hora(cliente, tarea):
    """Spec: fecha con hora opcional. Sin hora = tarea de todo el día."""
    respuesta = cambiar(cliente, tarea["id"], fecha="2026-11-27")

    assert respuesta.status_code == 200
    assert respuesta.json()["fecha"] == "2026-11-27"
    assert respuesta.json()["hora"] is None


def test_fecha_con_hora(cliente, tarea):
    respuesta = cambiar(cliente, tarea["id"], fecha="2026-11-27", hora="18:00")

    assert respuesta.status_code == 200
    guardada = leer(cliente, tarea)
    # Se guarda "de reloj", tal cual, sin pasar a UTC.
    assert guardada["fecha"] == "2026-11-27"
    assert guardada["hora"] == "18:00:00"


def test_la_hora_se_guarda_sin_segundos(cliente, tarea):
    respuesta = cambiar(cliente, tarea["id"], fecha="2026-11-27", hora="09:30:45")
    assert respuesta.json()["hora"] == "09:30:00"


def test_cambiar_solo_la_hora_conserva_la_fecha(cliente, tarea):
    cambiar(cliente, tarea["id"], fecha="2026-11-27", hora="18:00")

    respuesta = cambiar(cliente, tarea["id"], hora="10:00")

    assert respuesta.json()["fecha"] == "2026-11-27"
    assert respuesta.json()["hora"] == "10:00:00"


def test_hora_sin_fecha_no_se_guarda(cliente, tarea):
    """Solo puede haber hora si hay fecha."""
    respuesta = cambiar(cliente, tarea["id"], hora="18:00")

    assert respuesta.status_code == 422
    assert leer(cliente, tarea)["hora"] is None


def test_quitar_la_fecha_y_poner_hora_a_la_vez_no_vale(cliente, tarea):
    cambiar(cliente, tarea["id"], fecha="2026-11-27", hora="18:00")

    respuesta = cambiar(cliente, tarea["id"], fecha=None, hora="10:00")

    assert respuesta.status_code == 422
    # No se ha cambiado nada: ni la fecha ni la hora.
    guardada = leer(cliente, tarea)
    assert guardada["fecha"] == "2026-11-27"
    assert guardada["hora"] == "18:00:00"


def test_quitar_la_fecha_quita_la_hora(cliente, tarea):
    cambiar(cliente, tarea["id"], fecha="2026-11-27", hora="18:00")

    respuesta = cambiar(cliente, tarea["id"], fecha=None)

    assert respuesta.status_code == 200
    assert respuesta.json()["fecha"] is None
    assert respuesta.json()["hora"] is None


def test_quitar_solo_la_hora(cliente, tarea):
    cambiar(cliente, tarea["id"], fecha="2026-11-27", hora="18:00")

    respuesta = cambiar(cliente, tarea["id"], hora=None)

    assert respuesta.json()["fecha"] == "2026-11-27"
    assert respuesta.json()["hora"] is None


@pytest.mark.parametrize("fecha", ["2026-02-30", "mañana", "27/11/2026"])
def test_fecha_no_valida(cliente, tarea, fecha):
    assert cambiar(cliente, tarea["id"], fecha=fecha).status_code == 422


def test_marcar_y_desmarcar_favorita(cliente, tarea):
    respuesta = cambiar(cliente, tarea["id"], favorita=True)

    assert respuesta.status_code == 200
    assert respuesta.json()["favorita"] is True
    assert respuesta.json()["favorita_en"] is not None

    respuesta = cambiar(cliente, tarea["id"], favorita=False)

    assert respuesta.json()["favorita"] is False
    assert respuesta.json()["favorita_en"] is None


def test_volver_a_marcar_favorita_no_cambia_cuando_se_marco(cliente, tarea):
    """Favoritas se ordena por cuándo se marcaron (fase 9): repetir la
    misma petición no debe cambiar ese momento."""
    primera = cambiar(cliente, tarea["id"], favorita=True).json()["favorita_en"]

    segunda = cambiar(cliente, tarea["id"], favorita=True).json()["favorita_en"]

    assert segunda == primera


def test_solo_se_cambia_lo_que_se_envia(cliente, tarea):
    cambiar(
        cliente,
        tarea["id"],
        titulo="Examen",
        descripcion="Temas 3 a 6",
        fecha="2026-11-27",
        hora="10:00",
        favorita=True,
    )

    respuesta = cambiar(cliente, tarea["id"], completada=True)

    guardada = respuesta.json()
    assert guardada["completada"] is True
    assert guardada["titulo"] == "Examen"
    assert guardada["descripcion"] == "Temas 3 a 6"
    assert guardada["fecha"] == "2026-11-27"
    assert guardada["hora"] == "10:00:00"
    assert guardada["favorita"] is True


@pytest.mark.parametrize("campo", ["descripcion", "completada", "favorita"])
def test_null_solo_vale_para_fecha_y_hora(cliente, tarea, campo):
    assert cambiar(cliente, tarea["id"], **{campo: None}).status_code == 422
