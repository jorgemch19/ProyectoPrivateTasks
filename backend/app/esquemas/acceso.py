"""La forma de los datos del inicio de sesión que entran y salen por la API."""

import uuid
from datetime import datetime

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


class DispositivoLeer(BaseModel):
    """Un dispositivo con la sesión iniciada (fase 12E, "Dispositivos conectados").

    Nunca lleva el código de la cookie ni su huella: solo lo necesario para
    reconocer el dispositivo y cerrarlo.
    """

    id: uuid.UUID
    # El User-Agent tal cual: el frontend lo convierte en "Chrome en Windows".
    dispositivo: str
    creada_en: datetime
    ultimo_uso: datetime
    # ¿Es el dispositivo desde el que se pregunta?
    actual: bool
