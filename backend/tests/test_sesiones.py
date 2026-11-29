"""Pruebas de "Dispositivos conectados" (fase 12E): ver y cerrar sesiones."""

import uuid
from collections.abc import Iterator
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.main import app
from app.modelos import SesionAcceso
from app.servicios.acceso import ahora

CHROME_WINDOWS = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36"
)
CHROME_ANDROID = (
    "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36"
)


@pytest.fixture
def ordenador(cliente_sin_sesion: TestClient, credenciales: dict) -> TestClient:
    """Un navegador de mentira que entra como "Chrome en Windows"."""
    cliente_sin_sesion.headers["user-agent"] = CHROME_WINDOWS
    assert cliente_sin_sesion.post("/api/session", json=credenciales).status_code == 204
    return cliente_sin_sesion


@pytest.fixture
def movil(ordenador: TestClient, credenciales: dict) -> Iterator[TestClient]:
    """Otro navegador de mentira, con sus propias cookies: el móvil.

    Entra después del ordenador. Usa la misma base de datos de pruebas
    (la que ha preparado `cliente_sin_sesion`).
    """
    with TestClient(app, headers={"user-agent": CHROME_ANDROID}) as cliente:
        assert cliente.post("/api/session", json=credenciales).status_code == 204
        yield cliente


def dispositivos(cliente: TestClient) -> list[dict]:
    respuesta = cliente.get("/api/sessions")
    assert respuesta.status_code == 200
    return respuesta.json()


# --- Sin sesión ---


def test_sin_sesion_no_se_ven_ni_se_cierran(cliente_sin_sesion: TestClient):
    assert cliente_sin_sesion.get("/api/sessions").status_code == 401
    assert cliente_sin_sesion.delete("/api/sessions/others").status_code == 401
    assert cliente_sin_sesion.delete(f"/api/sessions/{uuid.uuid4()}").status_code == 401


# --- Ver ---


def test_se_ven_los_dos_dispositivos_y_cual_es_este(ordenador: TestClient, movil: TestClient):
    desde_el_ordenador = dispositivos(ordenador)

    # El ordenador acaba de preguntar, así que es el usado más recientemente.
    assert [d["dispositivo"] for d in desde_el_ordenador] == [CHROME_WINDOWS, CHROME_ANDROID]
    assert [d["actual"] for d in desde_el_ordenador] == [True, False]
    assert set(desde_el_ordenador[0]) == {"id", "dispositivo", "creada_en", "ultimo_uso", "actual"}

    desde_el_movil = dispositivos(movil)
    actuales = {d["dispositivo"]: d["actual"] for d in desde_el_movil}
    assert actuales == {CHROME_ANDROID: True, CHROME_WINDOWS: False}


def test_no_se_ve_el_codigo_de_la_cookie_ni_su_huella(ordenador: TestClient):
    respuesta = ordenador.get("/api/sessions").text

    assert ordenador.cookies.get("sesion") not in respuesta
    assert "token" not in respuesta


def test_las_caducadas_no_salen(ordenador: TestClient, movil: TestClient, sesion: Session):
    sesion.execute(
        update(SesionAcceso)
        .where(SesionAcceso.dispositivo == CHROME_ANDROID)
        .values(caduca_en=ahora() - timedelta(minutes=1))
    )
    sesion.commit()

    assert [d["dispositivo"] for d in dispositivos(ordenador)] == [CHROME_WINDOWS]


# --- Cerrar una ---


def test_cerrar_el_movil_desde_el_ordenador(ordenador: TestClient, movil: TestClient):
    id_movil = next(d["id"] for d in dispositivos(ordenador) if not d["actual"])

    assert ordenador.delete(f"/api/sessions/{id_movil}").status_code == 204

    # El móvil ya no tiene sesión: vuelve al inicio de sesión.
    assert movil.get("/api/lists").status_code == 401
    # El ordenador sigue dentro.
    assert [d["dispositivo"] for d in dispositivos(ordenador)] == [CHROME_WINDOWS]


def test_cerrar_una_que_no_existe_da_404(ordenador: TestClient):
    assert ordenador.delete(f"/api/sessions/{uuid.uuid4()}").status_code == 404


def test_cerrar_una_caducada_da_404(ordenador: TestClient, movil: TestClient, sesion: Session):
    id_movil = next(d["id"] for d in dispositivos(ordenador) if not d["actual"])
    sesion.execute(
        update(SesionAcceso)
        .where(SesionAcceso.dispositivo == CHROME_ANDROID)
        .values(caduca_en=ahora() - timedelta(minutes=1))
    )
    sesion.commit()

    assert ordenador.delete(f"/api/sessions/{id_movil}").status_code == 404


def test_cerrar_la_de_este_dispositivo_es_como_cerrar_sesion(ordenador: TestClient):
    id_ordenador = dispositivos(ordenador)[0]["id"]

    respuesta = ordenador.delete(f"/api/sessions/{id_ordenador}")

    assert respuesta.status_code == 204
    assert "sesion=" in respuesta.headers["set-cookie"]  # le dice que la borre
    assert ordenador.get("/api/sessions").status_code == 401


def test_un_id_que_no_es_un_id_da_422(ordenador: TestClient):
    assert ordenador.delete("/api/sessions/movil").status_code == 422


# --- Cerrar las demás ---


def test_cerrar_las_demas_deja_solo_esta(
    ordenador: TestClient, movil: TestClient, credenciales: dict
):
    # Un tercer dispositivo, para que "las demás" sean más de una.
    with TestClient(app, headers={"user-agent": "Firefox"}) as tablet:
        assert tablet.post("/api/session", json=credenciales).status_code == 204

        assert ordenador.delete("/api/sessions/others").status_code == 204

        assert tablet.get("/api/lists").status_code == 401
    assert movil.get("/api/lists").status_code == 401
    assert [d["dispositivo"] for d in dispositivos(ordenador)] == [CHROME_WINDOWS]


def test_cerrar_las_demas_sin_otras_no_hace_nada(ordenador: TestClient):
    assert ordenador.delete("/api/sessions/others").status_code == 204
    assert len(dispositivos(ordenador)) == 1
