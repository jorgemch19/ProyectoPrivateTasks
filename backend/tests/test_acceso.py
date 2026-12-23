"""Pruebas del inicio de sesión (spec: apartado 1 "Acceso" y apartado 5)."""

import hashlib
import uuid
from datetime import UTC, datetime, timedelta

import pytest
from argon2 import PasswordHasher
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.comandos.crear_hash import crear_linea
from app.config import Configuracion
from app.modelos import IntentoFallido, SesionAcceso

INCORRECTOS = "Usuario o contraseña incorrectos"
BLOQUEADO = "Demasiados intentos. Prueba de nuevo en un minuto"

# Direcciones IP de ejemplo (reservadas para documentación, no son de nadie).
IP_ATACANTE = "203.0.113.7"
IP_OTRA = "198.51.100.2"


def desde(ip: str) -> dict[str, str]:
    """Cabecera que hace parecer que la petición llega desde esa IP."""
    return {"X-Forwarded-For": ip}


def contar(sesion: Session, modelo) -> int:
    return sesion.scalar(select(func.count()).select_from(modelo))


# --- El portero: sin sesión no se ve ni se cambia nada ---


def test_sin_sesion_no_se_puede_ver_ni_cambiar_nada(cliente_sin_sesion: TestClient):
    id_cualquiera = str(uuid.uuid4())

    assert cliente_sin_sesion.get("/api/lists").status_code == 401
    assert cliente_sin_sesion.post("/api/lists", json={"nombre": "X"}).status_code == 401
    assert (
        cliente_sin_sesion.post(
            "/api/tasks", json={"lista_id": id_cualquiera, "titulo": "X"}
        ).status_code
        == 401
    )
    assert (
        cliente_sin_sesion.patch(
            f"/api/tasks/{id_cualquiera}", json={"completada": True}
        ).status_code
        == 401
    )
    assert cliente_sin_sesion.delete(f"/api/tasks/{id_cualquiera}").status_code == 401
    assert cliente_sin_sesion.get("/api/session").status_code == 401


def test_la_comprobacion_de_salud_no_necesita_sesion(cliente_sin_sesion: TestClient):
    assert cliente_sin_sesion.get("/api/health").status_code == 200


# --- Iniciar sesión ---


def test_entrar_crea_una_sesion_de_30_dias_con_cookie_protegida(
    cliente_sin_sesion: TestClient, credenciales: dict, sesion: Session
):
    respuesta = cliente_sin_sesion.post("/api/session", json=credenciales)

    assert respuesta.status_code == 204
    cookie = respuesta.headers["set-cookie"]
    assert cookie.startswith("sesion=")
    assert "HttpOnly" in cookie
    assert "Max-Age=2592000" in cookie  # 30 días en segundos
    assert "Path=/api" in cookie
    assert "SameSite=lax" in cookie

    # Con la cookie ya se puede usar la API.
    assert cliente_sin_sesion.get("/api/session").json() == {
        "usuario": credenciales["usuario"]
    }
    assert cliente_sin_sesion.get("/api/lists").status_code == 200

    # La sesión dura 30 días.
    caduca_en = sesion.scalar(select(SesionAcceso.caduca_en))
    assert caduca_en > datetime.now(UTC) + timedelta(days=29, hours=23)


def test_en_la_base_de_datos_solo_se_guarda_la_huella_del_codigo(
    cliente: TestClient, sesion: Session
):
    token = cliente.cookies.get("sesion")
    guardado = sesion.scalar(select(SesionAcceso.token_hash))

    assert guardado != token
    assert guardado == hashlib.sha256(token.encode()).hexdigest()


@pytest.mark.parametrize(
    "cambio",
    [{"usuario": "otro"}, {"contrasena": "mala"}, {"usuario": "", "contrasena": ""}],
    ids=["usuario mal", "contraseña mal", "vacíos"],
)
def test_usuario_o_contrasena_incorrectos_sin_decir_cual(
    cliente_sin_sesion: TestClient, credenciales: dict, cambio: dict
):
    respuesta = cliente_sin_sesion.post("/api/session", json={**credenciales, **cambio})

    assert respuesta.status_code == 401
    assert respuesta.json() == {"detail": INCORRECTOS}  # el mismo mensaje siempre
    assert "set-cookie" not in respuesta.headers
    assert cliente_sin_sesion.get("/api/lists").status_code == 401


# --- Demasiados intentos ---


def fallar(cliente: TestClient, credenciales: dict, veces: int, ip: str) -> None:
    for _ in range(veces):
        respuesta = cliente.post(
            "/api/session", json={**credenciales, "contrasena": "mala"}, headers=desde(ip)
        )
        assert respuesta.status_code == 401


def test_cinco_fallos_bloquean_esa_ip_aunque_la_contrasena_sea_buena(
    cliente_sin_sesion: TestClient, credenciales: dict
):
    fallar(cliente_sin_sesion, credenciales, 5, IP_ATACANTE)

    respuesta = cliente_sin_sesion.post(
        "/api/session", json=credenciales, headers=desde(IP_ATACANTE)
    )

    assert respuesta.status_code == 429
    assert respuesta.json() == {"detail": BLOQUEADO}
    assert respuesta.headers["retry-after"] == "60"


def test_el_bloqueo_no_afecta_a_otras_ip(cliente_sin_sesion: TestClient, credenciales: dict):
    fallar(cliente_sin_sesion, credenciales, 5, IP_ATACANTE)

    respuesta = cliente_sin_sesion.post("/api/session", json=credenciales, headers=desde(IP_OTRA))

    assert respuesta.status_code == 204


def test_cuatro_fallos_todavia_no_bloquean(cliente_sin_sesion: TestClient, credenciales: dict):
    fallar(cliente_sin_sesion, credenciales, 4, IP_ATACANTE)

    respuesta = cliente_sin_sesion.post(
        "/api/session", json=credenciales, headers=desde(IP_ATACANTE)
    )

    assert respuesta.status_code == 204


def test_el_bloqueo_dura_un_minuto(
    cliente_sin_sesion: TestClient, credenciales: dict, sesion: Session
):
    fallar(cliente_sin_sesion, credenciales, 5, IP_ATACANTE)

    # "Viajamos en el tiempo": los fallos pasan a ser de hace 61 segundos.
    sesion.execute(text("UPDATE intentos_fallidos SET momento = momento - interval '61 seconds'"))
    sesion.commit()

    respuesta = cliente_sin_sesion.post(
        "/api/session", json=credenciales, headers=desde(IP_ATACANTE)
    )
    assert respuesta.status_code == 204


def test_entrar_bien_olvida_los_fallos_de_esa_ip(
    cliente_sin_sesion: TestClient, credenciales: dict, sesion: Session
):
    fallar(cliente_sin_sesion, credenciales, 4, IP_ATACANTE)
    fallar(cliente_sin_sesion, credenciales, 1, IP_OTRA)

    cliente_sin_sesion.post("/api/session", json=credenciales, headers=desde(IP_ATACANTE))

    ips = sesion.scalars(select(IntentoFallido.ip)).all()
    assert ips == [IP_OTRA]  # los de la otra IP siguen ahí


# --- Caducidad y renovación ---


def test_una_sesion_caducada_no_sirve(cliente: TestClient, sesion: Session):
    sesion.execute(text("UPDATE sesiones SET caduca_en = now() - interval '1 second'"))
    sesion.commit()

    assert cliente.get("/api/lists").status_code == 401


def test_cada_uso_renueva_la_sesion_otros_30_dias(cliente: TestClient, sesion: Session):
    # La sesión está a punto de caducar: le queda un día.
    sesion.execute(text("UPDATE sesiones SET caduca_en = now() + interval '1 day'"))
    sesion.commit()

    respuesta = cliente.get("/api/lists")

    assert respuesta.status_code == 200
    assert "Max-Age=2592000" in respuesta.headers["set-cookie"]  # también en el navegador
    caduca_en = sesion.scalar(select(SesionAcceso.caduca_en))
    assert caduca_en > datetime.now(UTC) + timedelta(days=29, hours=23)


# --- Cerrar sesión ---


def test_cerrar_sesion_borra_la_sesion_y_la_cookie(cliente: TestClient, sesion: Session):
    token = cliente.cookies.get("sesion")

    respuesta = cliente.delete("/api/session")

    assert respuesta.status_code == 204
    assert 'sesion=""' in respuesta.headers["set-cookie"]  # el navegador la olvida
    assert contar(sesion, SesionAcceso) == 0
    assert cliente.get("/api/lists").status_code == 401

    # Aunque alguien hubiera copiado el código, ya no vale.
    copia = cliente.get("/api/lists", headers={"Cookie": f"sesion={token}"})
    assert copia.status_code == 401


def test_cerrar_sesion_solo_cierra_la_de_ese_dispositivo(
    cliente: TestClient, credenciales: dict, sesion: Session
):
    token_ordenador = cliente.cookies.get("sesion")
    # Segundo dispositivo (por ejemplo, el móvil).
    cliente.cookies.clear()
    cliente.post("/api/session", json=credenciales)
    assert contar(sesion, SesionAcceso) == 2

    cliente.delete("/api/session")  # cierra la del móvil

    assert contar(sesion, SesionAcceso) == 1
    ordenador = cliente.get("/api/lists", headers={"Cookie": f"sesion={token_ordenador}"})
    assert ordenador.status_code == 200


# --- Comando para generar el hash y configuración ---


def test_el_comando_da_la_linea_del_env_con_comillas_simples():
    linea = crear_linea("mi contraseña secreta")

    assert linea.startswith("APP_HASH_CONTRASENA='$argon2id$")
    assert linea.endswith("'")
    hash_contrasena = linea.split("'")[1]
    assert PasswordHasher().verify(hash_contrasena, "mi contraseña secreta")
    assert "mi contraseña secreta" not in linea


def test_un_hash_mal_copiado_impide_arrancar_con_un_mensaje_claro():
    # Así queda el hash si se pega sin comillas: Compose se come los "$...".
    with pytest.raises(ValidationError, match="comillas simples"):
        Configuracion(
            database_url="postgresql://x",
            app_usuario="yo",
            app_hash_contrasena="=19=65536,t=3,p=4",
        )


# --- De quién se fía el backend para saber la IP (docker-compose.vps.yml) ---


def test_el_backend_usa_ips_proxy_confianza():
    from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

    from app.config import config
    from app.main import app

    filtro = next(m for m in app.user_middleware if m.cls is ProxyHeadersMiddleware)
    assert filtro.kwargs["trusted_hosts"] == config.ips_proxy_confianza


def test_con_una_red_de_confianza_se_ignora_la_cabecera_de_los_demas():
    # Como en el VPS: solo se cree X-Forwarded-For si la petición llega desde
    # la red interna. TestClient llega como "testclient", que no es de ella.
    from fastapi import FastAPI, Request
    from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

    mini = FastAPI()

    @mini.get("/ip")
    def ip(peticion: Request) -> str:
        return peticion.client.host

    mini.add_middleware(ProxyHeadersMiddleware, trusted_hosts="172.30.77.0/24")
    respuesta = TestClient(mini).get("/ip", headers=desde(IP_ATACANTE))
    assert respuesta.json() == "testclient"


def test_por_defecto_se_fia_de_todos():
    datos = {"database_url": "x", "app_usuario": "a", "app_hash_contrasena": "$argon2id$x"}
    assert Configuracion(**datos).ips_proxy_confianza == "*"
