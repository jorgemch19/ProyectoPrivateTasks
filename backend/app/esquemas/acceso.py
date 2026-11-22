"""La forma de los datos del inicio de sesión que entran y salen por la API."""

from pydantic import BaseModel, Field


class DatosInicioSesion(BaseModel):
    """Lo que envía el frontend al pulsar "Entrar".

    No se exige que tengan texto: un usuario o una contraseña vacíos son
    simplemente incorrectos (401) y cuentan como fallo, igual que cualquier otro.
    """

    usuario: str = Field(max_length=200)
    contrasena: str = Field(max_length=1000)


class SesionLeer(BaseModel):
    """Lo que devuelve GET /api/session cuando la sesión está iniciada."""

    usuario: str
