"""Pruebas del icono, el color, la visibilidad y el contador de las listas (fase 8)."""

import uuid

import pytest
from alembic import command
from sqlalchemy import text

from app.servicios.paleta import COLORES, ICONO_POR_DEFECTO, siguiente_color


def cambiar(cliente, lista_id: str, **cambios):
    return cliente.patch(f"/api/lists/{lista_id}", json=cambios)


# --- Al crear una lista ---


def test_una_lista_nueva_trae_icono_color_visible_y_contador(crear_lista):
    lista = crear_lista("Universidad")

    assert lista["icono"] == ICONO_POR_DEFECTO == "list-checks"
    assert lista["color"] == "azul"  # el primero de la paleta
    assert lista["visible"] is True
    assert lista["pendientes"] == 0


def test_cada_lista_nueva_tiene_un_color_distinto(cliente, crear_lista):
    for nombre in ["Universidad", "Trabajo", "Casa"]:
        crear_lista(nombre)

    colores = [lista["color"] for lista in cliente.get("/api/lists").json()]
    assert colores == ["azul", "morado", "naranja"]  # como en el boceto


def test_el_color_de_una_lista_borrada_se_puede_volver_a_usar(cliente, crear_lista):
    universidad = crear_lista("Universidad")  # azul
    crear_lista("Trabajo")  # morado
    cliente.delete(f"/api/lists/{universidad['id']}")

    assert crear_lista("Casa")["color"] == "azul"


def test_el_color_de_una_lista_nueva_no_depende_de_que_las_otras_esten_ocultas(
    cliente, crear_lista
):
    """Ocultar no es borrar: su color sigue ocupado."""
    universidad = crear_lista("Universidad")
    cambiar(cliente, universidad["id"], visible=False)

    assert crear_lista("Trabajo")["color"] == "morado"


# --- siguiente_color: la regla, sin base de datos ---


@pytest.mark.parametrize(
    ("usados", "esperado"),
    [
        ([], "azul"),
        (["azul"], "morado"),
        (["morado", "azul"], "naranja"),  # el orden de las listas no importa
        (["azul", "naranja"], "morado"),  # rellena el hueco
        (list(COLORES), "azul"),  # todos usados una vez → vuelve a empezar
        (list(COLORES) + ["azul"], "morado"),  # el que menos se usa
        (["un-color-antiguo"], "azul"),  # lo que no es de la paleta no cuenta
    ],
)
def test_siguiente_color(usados, esperado):
    assert siguiente_color(usados) == esperado


# --- Cambiar el icono, el color y la visibilidad ---


def test_cambiar_el_icono_y_el_color(cliente, crear_lista):
    lista = crear_lista("Universidad")

    respuesta = cambiar(cliente, lista["id"], icono="graduation-cap", color="verde")

    assert respuesta.status_code == 200
    cambiada = respuesta.json()
    assert (cambiada["icono"], cambiada["color"]) == ("graduation-cap", "verde")
    # Solo se cambia lo que se envía.
    assert cambiada["nombre"] == "Universidad"
    assert cambiada["visible"] is True
    guardada = cliente.get("/api/lists").json()[0]
    assert (guardada["icono"], guardada["color"]) == ("graduation-cap", "verde")


def test_ocultar_y_mostrar_una_lista(cliente, crear_lista, crear_tarea):
    """Spec: una lista oculta sigue existiendo (en el panel) con sus tareas."""
    lista = crear_lista("Compras")
    crear_tarea(lista["id"], "Pan")

    oculta = cambiar(cliente, lista["id"], visible=False).json()

    assert oculta["visible"] is False
    # Sigue en GET /api/lists (el panel izquierdo la necesita)...
    [guardada] = cliente.get("/api/lists").json()
    assert guardada["visible"] is False
    assert guardada["pendientes"] == 1
    # ...y sus tareas siguen ahí.
    tareas = cliente.get(f"/api/lists/{lista['id']}/tasks").json()
    assert [tarea["titulo"] for tarea in tareas] == ["Pan"]

    assert cambiar(cliente, lista["id"], visible=True).json()["visible"] is True


def test_cambiar_el_aspecto_cambia_la_version(cliente, crear_lista):
    lista = crear_lista("Casa")

    cambiada = cambiar(cliente, lista["id"], color="rosa").json()

    assert cambiada["actualizada_en"] > lista["actualizada_en"]


@pytest.mark.parametrize(
    "cambios",
    [
        {"color": "fucsia"},  # no está en la paleta
        {"color": "#ff0000"},  # el tono, en vez del nombre
        {"color": None},
        {"icono": ""},
        {"icono": "Casa grande"},  # mayúsculas y espacios
        {"icono": "house-"},  # guion al final
        {"icono": "a" * 51},  # demasiado largo
        {"icono": None},
        {"visible": None},
        {"visible": "sí"},  # solo true o false
        {"visible": 1},
    ],
)
def test_valores_no_validos_no_cambian_la_lista(cliente, crear_lista, cambios):
    lista = crear_lista("Casa")

    respuesta = cambiar(cliente, lista["id"], **cambios)

    assert respuesta.status_code == 422
    [guardada] = cliente.get("/api/lists").json()
    assert (guardada["icono"], guardada["color"], guardada["visible"]) == (
        "list-checks",
        "azul",
        True,
    )


def test_cambiar_el_aspecto_de_una_lista_que_no_existe(cliente):
    respuesta = cambiar(cliente, str(uuid.uuid4()), color="verde")
    assert respuesta.status_code == 404


# --- El contador de pendientes ---


def test_el_contador_solo_cuenta_tareas_principales_pendientes(
    cliente, crear_lista, crear_tarea
):
    """Spec: "tareas principales pendientes (sin contar subtareas)"."""
    lista = crear_lista("Universidad")
    otra = crear_lista("Casa")
    principal = crear_tarea(lista["id"], "Preparar el examen")
    crear_tarea(lista["id"], "Leer el artículo")
    hecha = crear_tarea(lista["id"], "Enviar la beca")
    borrada = crear_tarea(lista["id"], "Tarea de prueba")
    crear_tarea(otra["id"], "Pagar el alquiler")  # de otra lista: no cuenta
    # Una subtarea pendiente: no cuenta.
    cliente.post(
        "/api/tasks",
        json={
            "lista_id": lista["id"],
            "titulo": "Hacer los ejercicios",
            "tarea_padre_id": principal["id"],
        },
    )
    cliente.patch(f"/api/tasks/{hecha['id']}", json={"completada": True})
    cliente.delete(f"/api/tasks/{borrada['id']}")

    contadores = {l["nombre"]: l["pendientes"] for l in cliente.get("/api/lists").json()}

    assert contadores == {"Universidad": 2, "Casa": 1}


def test_el_contador_viene_tambien_al_cambiar_una_lista(cliente, crear_lista, crear_tarea):
    lista = crear_lista("Casa")
    crear_tarea(lista["id"], "Pagar el alquiler")

    assert cambiar(cliente, lista["id"], visible=False).json()["pendientes"] == 1


# --- La migración 0006 reparte colores a las listas que ya había ---


def test_la_migracion_da_colores_distintos_a_las_listas_existentes(
    alembic_config, motor, sesion
):
    """Vuelve a la base de datos de antes de la fase 8, crea listas a mano y
    aplica la migración, como pasará en el VPS con tus listas de verdad."""
    command.downgrade(alembic_config, "0005")
    try:
        with motor.begin() as conexion:
            conexion.execute(
                text(
                    "INSERT INTO listas (id, nombre, posicion, borrada_en) VALUES "
                    "(gen_random_uuid(), 'Casa', 2, NULL),"
                    "(gen_random_uuid(), 'Borrada', 0, now()),"
                    "(gen_random_uuid(), 'Universidad', 0, NULL),"
                    "(gen_random_uuid(), 'Trabajo', 1, NULL)"
                )
            )
    finally:
        # Pase lo que pase, la base de datos de pruebas vuelve a estar al día.
        command.upgrade(alembic_config, "head")

    with motor.connect() as conexion:
        filas = conexion.execute(
            text("SELECT nombre, icono, color, visible FROM listas")
        ).all()
    aspecto = {nombre: (icono, color, visible) for nombre, icono, color, visible in filas}
    # De izquierda a derecha, y las borradas al final.
    assert aspecto == {
        "Universidad": ("list-checks", "azul", True),
        "Trabajo": ("list-checks", "morado", True),
        "Casa": ("list-checks", "naranja", True),
        "Borrada": ("list-checks", "verde", True),
    }
