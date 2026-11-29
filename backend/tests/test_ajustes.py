"""Pruebas de los ajustes: tema, idioma y zona horaria (fase 12)."""

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import IntegrityError

from app.modelos import Ajustes
from app.servicios.ajustes import comprobar_zona


def cambiar(cliente, **cambios):
    return cliente.patch("/api/settings", json=cambios)


# --- Sin sesión ---


def test_sin_sesion_no_se_pueden_ver_ni_cambiar(cliente_sin_sesion):
    assert cliente_sin_sesion.get("/api/settings").status_code == 401
    assert cambiar(cliente_sin_sesion, tema="oscuro").status_code == 401


# --- Valores por defecto ---


def test_al_empezar_tema_automatico_e_idioma_y_zona_sin_elegir(cliente):
    respuesta = cliente.get("/api/settings")

    assert respuesta.status_code == 200
    ajustes = respuesta.json()
    assert ajustes["tema"] == "automatico"  # spec: automático por defecto
    assert ajustes["idioma"] is None
    assert ajustes["zona_horaria"] is None
    assert "actualizada_en" in ajustes


def test_hay_una_sola_fila_aunque_se_pidan_muchas_veces(cliente, sesion):
    for _ in range(3):
        cliente.get("/api/settings")
    cambiar(cliente, tema="oscuro")

    assert sesion.scalar(select(func.count()).select_from(Ajustes)) == 1


def test_la_base_de_datos_no_deja_crear_otra_fila(cliente, sesion):
    cliente.get("/api/settings")  # crea la fila 1

    with pytest.raises(IntegrityError):
        sesion.execute(text("INSERT INTO ajustes (id) VALUES (2)"))
    sesion.rollback()


# --- Cambiar ---


@pytest.mark.parametrize("tema", ["claro", "oscuro", "automatico"])
def test_cambiar_el_tema(cliente, tema):
    respuesta = cambiar(cliente, tema=tema)

    assert respuesta.status_code == 200
    assert respuesta.json()["tema"] == tema
    assert cliente.get("/api/settings").json()["tema"] == tema  # queda guardado


@pytest.mark.parametrize("idioma", ["es", "en"])
def test_cambiar_el_idioma(cliente, idioma):
    respuesta = cambiar(cliente, idioma=idioma)

    assert respuesta.status_code == 200
    assert cliente.get("/api/settings").json()["idioma"] == idioma


@pytest.mark.parametrize("zona", ["Europe/Madrid", "America/Bogota", "Pacific/Auckland", "UTC"])
def test_cambiar_la_zona_horaria(cliente, zona):
    respuesta = cambiar(cliente, zona_horaria=zona)

    assert respuesta.status_code == 200
    assert cliente.get("/api/settings").json()["zona_horaria"] == zona


def test_solo_se_cambia_lo_que_se_envia(cliente):
    cambiar(cliente, tema="oscuro", idioma="en", zona_horaria="Europe/Madrid")

    ajustes = cambiar(cliente, idioma="es").json()

    assert ajustes["idioma"] == "es"
    assert ajustes["tema"] == "oscuro"  # sigue como estaba
    assert ajustes["zona_horaria"] == "Europe/Madrid"  # sigue como estaba


def test_cada_cambio_da_una_version_nueva(cliente):
    antes = cliente.get("/api/settings").json()["actualizada_en"]

    despues = cambiar(cliente, tema="claro").json()["actualizada_en"]

    assert despues > antes


# --- Valores no válidos: 422 y no se cambia nada ---


@pytest.mark.parametrize(
    "cambios",
    [
        {"tema": "rosa"},
        {"tema": "Oscuro"},  # con mayúscula, tampoco
        {"idioma": "fr"},
        {"idioma": "español"},
        {"zona_horaria": "Marte/Olympus"},
        {"zona_horaria": "europe/madrid"},  # los nombres distinguen mayúsculas
        {"zona_horaria": ""},
        {"zona_horaria": 1},
        {"tema": None},  # una vez elegidos, no vuelven a «sin elegir»
        {"idioma": None},
        {},  # nada que cambiar
    ],
)
def test_valores_no_validos(cliente, cambios):
    antes = cliente.get("/api/settings").json()

    assert cambiar(cliente, **cambios).status_code == 422
    assert cliente.get("/api/settings").json() == antes


def test_si_un_valor_no_vale_tampoco_se_guardan_los_demas(cliente):
    respuesta = cambiar(cliente, tema="oscuro", zona_horaria="Marte/Olympus")

    assert respuesta.status_code == 422
    assert cliente.get("/api/settings").json()["tema"] == "automatico"


# --- comprobar_zona: la regla, sin la API ---


def test_comprobar_zona():
    assert comprobar_zona("Europe/Madrid") == "Europe/Madrid"
    with pytest.raises(ValueError, match="no es una zona horaria conocida"):
        comprobar_zona("Madrid")
