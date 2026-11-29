"""Preparación común de las pruebas (pytest lee este archivo solo).

- Usa la base de datos de PRUEBAS (TEST_DATABASE_URL), nunca la tuya.
- Al empezar, la deja vacía y aplica las migraciones desde cero. Así también
  se comprueba que las migraciones funcionan (y que se pueden deshacer).
- Antes de cada prueba vacía las tablas: cada prueba empieza limpia.
- Usa su propio usuario y contraseña de prueba, nunca los de tu .env.
"""

from collections.abc import Iterator
from pathlib import Path

import pytest
from alembic import command
from alembic.config import Config
from argon2 import PasswordHasher
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.basedatos import obtener_sesion
from app.config import config
from app.main import app

CARPETA_BACKEND = Path(__file__).resolve().parent.parent

USUARIO_PRUEBAS = "prueba"
CONTRASENA_PRUEBAS = "contraseña-de-prueba"


@pytest.fixture(scope="session", autouse=True)
def credenciales_pruebas() -> Iterator[None]:
    """Cambia el usuario y el hash del .env por unos de prueba (para todas).

    "autouse": se aplica sola, sin que cada prueba tenga que pedirla.
    """
    originales = (config.app_usuario, config.app_hash_contrasena, config.cookie_segura)
    config.app_usuario = USUARIO_PRUEBAS
    config.app_hash_contrasena = PasswordHasher().hash(CONTRASENA_PRUEBAS)
    # El cliente de pruebas usa http://testserver (sin HTTPS): una cookie
    # "Secure" no viajaría de vuelta.
    config.cookie_segura = False
    yield
    config.app_usuario, config.app_hash_contrasena, config.cookie_segura = originales


@pytest.fixture
def credenciales() -> dict[str, str]:
    """El cuerpo correcto de POST /api/session."""
    return {"usuario": USUARIO_PRUEBAS, "contrasena": CONTRASENA_PRUEBAS}


@pytest.fixture(scope="session")
def alembic_config() -> Config:
    """La configuración de Alembic apuntando a la base de datos de PRUEBAS."""
    if not config.test_database_url:
        pytest.exit("Falta TEST_DATABASE_URL: ejecuta las pruebas con Docker Compose")

    alembic_config = Config(str(CARPETA_BACKEND / "alembic.ini"))
    alembic_config.attributes["url"] = config.test_database_url
    return alembic_config


@pytest.fixture(scope="session")
def motor(alembic_config: Config) -> Iterator[Engine]:
    command.downgrade(alembic_config, "base")
    command.upgrade(alembic_config, "head")

    motor = create_engine(config.test_database_url)
    yield motor
    motor.dispose()


@pytest.fixture
def sesion(motor: Engine) -> Iterator[Session]:
    """Una sesión con la base de datos de pruebas, ya vacía."""
    with motor.begin() as conexion:
        conexion.execute(
            text("TRUNCATE tareas, listas, sesiones, intentos_fallidos, ajustes")
        )
    with Session(motor) as sesion:
        yield sesion


@pytest.fixture
def cliente_sin_sesion(motor: Engine, sesion: Session) -> Iterator[TestClient]:
    """Un "navegador de mentira" que hace peticiones a la API sin red.

    La API usa la base de datos de pruebas en lugar de la normal.
    Todavía no ha iniciado sesión. Guarda las cookies, como un navegador.
    """
    SesionPruebas = sessionmaker(bind=motor, expire_on_commit=False)

    def obtener_sesion_pruebas() -> Iterator[Session]:
        with SesionPruebas() as s:
            yield s

    app.dependency_overrides[obtener_sesion] = obtener_sesion_pruebas
    with TestClient(app) as cliente:
        yield cliente
    app.dependency_overrides.clear()


@pytest.fixture
def cliente(cliente_sin_sesion: TestClient, credenciales: dict[str, str]) -> TestClient:
    """El mismo navegador de mentira, pero con la sesión ya iniciada."""
    respuesta = cliente_sin_sesion.post("/api/session", json=credenciales)
    assert respuesta.status_code == 204
    return cliente_sin_sesion


# --- Ayudas para escribir las pruebas más cortas ---


@pytest.fixture
def crear_lista(cliente: TestClient):
    def _crear(nombre: str = "Trabajo") -> dict:
        respuesta = cliente.post("/api/lists", json={"nombre": nombre})
        assert respuesta.status_code == 201
        return respuesta.json()

    return _crear


@pytest.fixture
def crear_tarea(cliente: TestClient):
    def _crear(lista_id: str, titulo: str) -> dict:
        respuesta = cliente.post(
            "/api/tasks", json={"lista_id": lista_id, "titulo": titulo}
        )
        assert respuesta.status_code == 201
        return respuesta.json()

    return _crear
