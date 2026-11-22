"""Piezas comunes que FastAPI prepara para las rutas ("dependencias").

La más importante es `requerir_sesion`, el "portero": se pone delante de las
rutas que necesitan haber iniciado sesión (listas y tareas, ver main.py).
Si no hay una sesión válida, responde 401 y la ruta ni siquiera se ejecuta.
"""

from typing import Annotated

from fastapi import Cookie, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.basedatos import obtener_sesion
from app.config import config
from app.modelos import SesionAcceso
from app.servicios import acceso

NOMBRE_COOKIE = "sesion"

SesionBD = Annotated[Session, Depends(obtener_sesion)]

# El valor de la cookie "sesion" (o None si el navegador no la envía).
# "alias" porque en el código "sesion" ya es la sesión de base de datos.
CookieSesion = Annotated[str | None, Cookie(alias=NOMBRE_COOKIE)]


def poner_cookie(respuesta: Response, token: str) -> None:
    """Envía al navegador la cookie de sesión.

    - httponly: el código JavaScript de la página no puede leerla.
    - samesite="lax": otras webs no pueden usarla para hacer cambios por ti.
    - secure: solo viaja por HTTPS (desactivado en desarrollo, ver config).
    - path="/api": solo se envía en las peticiones a la API.
    - max_age: 30 días; se vuelve a enviar con cada uso, así que se renueva.
    """
    respuesta.set_cookie(
        NOMBRE_COOKIE,
        token,
        max_age=int(acceso.DURACION_SESION.total_seconds()),
        path="/api",
        httponly=True,
        samesite="lax",
        secure=config.cookie_segura,
    )


def quitar_cookie(respuesta: Response) -> None:
    """Le dice al navegador que olvide la cookie de sesión."""
    respuesta.delete_cookie(
        NOMBRE_COOKIE,
        path="/api",
        httponly=True,
        samesite="lax",
        secure=config.cookie_segura,
    )


def requerir_sesion(
    respuesta: Response, sesion: SesionBD, token: CookieSesion = None
) -> SesionAcceso:
    """El portero: deja pasar solo con una sesión válida, y la renueva."""
    sesion_acceso = acceso.buscar_sesion_valida(sesion, token) if token else None
    if sesion_acceso is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesión no iniciada o caducada",
        )
    acceso.renovar_sesion(sesion, sesion_acceso)
    poner_cookie(respuesta, token)  # otros 30 días también en el navegador
    return sesion_acceso
