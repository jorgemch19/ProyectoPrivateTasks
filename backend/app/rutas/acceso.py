"""Direcciones de la API para la sesión: /api/session

Usan los verbos de siempre, aplicados a "mi sesión":
- POST   /api/session → iniciar sesión
- GET    /api/session → ¿tengo la sesión iniciada?
- DELETE /api/session → cerrar sesión
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status

from app.config import config
from app.dependencias import (
    CookieSesion,
    SesionBD,
    poner_cookie,
    quitar_cookie,
    requerir_sesion,
)
from app.esquemas.acceso import DatosInicioSesion, SesionLeer
from app.modelos import SesionAcceso
from app.servicios import acceso

router = APIRouter(prefix="/session", tags=["sesión"])


@router.post(
    "",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        401: {"description": "Usuario o contraseña incorrectos"},
        429: {"description": "Demasiados intentos: bloqueo de un minuto"},
    },
)
def iniciar_sesion(
    datos: DatosInicioSesion, peticion: Request, respuesta: Response, sesion: SesionBD
) -> None:
    # La IP real del navegador (ProxyHeadersMiddleware la saca de X-Forwarded-For).
    ip = peticion.client.host if peticion.client else "desconocida"
    token = acceso.iniciar_sesion(
        sesion,
        datos.usuario,
        datos.contrasena,
        ip=ip,
        dispositivo=peticion.headers.get("user-agent", ""),
    )
    poner_cookie(respuesta, token)


@router.get("", response_model=SesionLeer, responses={401: {"description": "Sin sesión"}})
def ver_sesion(_sesion_acceso: Annotated[SesionAcceso, Depends(requerir_sesion)]):
    return SesionLeer(usuario=config.app_usuario)


@router.delete("", status_code=status.HTTP_204_NO_CONTENT)
def cerrar_sesion(respuesta: Response, sesion: SesionBD, token: CookieSesion = None) -> None:
    # No hace falta una sesión válida: si ya caducó, igualmente se borra la cookie.
    if token:
        acceso.cerrar_sesion(sesion, token)
    quitar_cookie(respuesta)
