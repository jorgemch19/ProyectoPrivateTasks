"""Direcciones de la API para "Dispositivos conectados" (fase 12E): /api/sessions

Cada dispositivo con la sesión iniciada es una fila de la tabla `sesiones`.
- GET    /api/sessions         → los dispositivos con la sesión iniciada
- DELETE /api/sessions/others  → cierra todos menos este (decisión 32)
- DELETE /api/sessions/{id}    → cierra el de ese dispositivo

(No confundir con /api/session, en singular, que es "MI sesión": entrar,
saber si la tengo y cerrarla.)
"""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status

from app.dependencias import SesionBD, quitar_cookie, requerir_sesion
from app.esquemas.acceso import DispositivoLeer
from app.modelos import SesionAcceso
from app.servicios import acceso

router = APIRouter(prefix="/sessions", tags=["sesión"])

# La sesión desde la que se pregunta (el portero ya la ha comprobado).
SesionActual = Annotated[SesionAcceso, Depends(requerir_sesion)]


@router.get("", response_model=list[DispositivoLeer])
def ver_dispositivos(sesion: SesionBD, actual: SesionActual):
    return [
        DispositivoLeer(
            id=fila.id,
            dispositivo=fila.dispositivo,
            creada_en=fila.creada_en,
            ultimo_uso=fila.ultimo_uso,
            actual=fila.id == actual.id,
        )
        for fila in acceso.listar_sesiones(sesion)
    ]


# Va ANTES de /{sesion_id}: FastAPI prueba las direcciones en orden, y
# "others" no es un id.
@router.delete("/others", status_code=status.HTTP_204_NO_CONTENT)
def cerrar_otros_dispositivos(sesion: SesionBD, actual: SesionActual) -> None:
    """Cierra la sesión de todos los dispositivos menos este."""
    acceso.cerrar_otras_sesiones(sesion, actual.id)


@router.delete(
    "/{sesion_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={404: {"description": "No existe o ya ha caducado"}},
)
def cerrar_dispositivo(
    sesion_id: uuid.UUID, respuesta: Response, sesion: SesionBD, actual: SesionActual
) -> None:
    """Cierra la sesión de un dispositivo.

    Si es este mismo, es como "Cerrar sesión": también se borra la cookie.
    """
    es_esta = sesion_id == actual.id
    acceso.cerrar_sesion_por_id(sesion, sesion_id)
    if es_esta:
        quitar_cookie(respuesta)
