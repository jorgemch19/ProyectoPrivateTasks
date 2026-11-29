"""Direcciones de la API para los ajustes (fase 12): /api/settings

Como la sesión, es una sola cosa ("mis ajustes"), sin id en la dirección:
- GET   /api/settings → los ajustes
- PATCH /api/settings → cambia tema, idioma o zona horaria (solo lo enviado)
"""

from fastapi import APIRouter

from app.dependencias import SesionBD
from app.esquemas.ajustes import AjustesCambiar, AjustesLeer
from app.servicios import ajustes

router = APIRouter(prefix="/settings", tags=["ajustes"])


@router.get("", response_model=AjustesLeer)
def ver_ajustes(sesion: SesionBD):
    return ajustes.obtener_ajustes(sesion)


@router.patch("", response_model=AjustesLeer)
def cambiar_ajustes(datos: AjustesCambiar, sesion: SesionBD):
    """Cambia tema, idioma o zona horaria. 422 si un valor no es válido."""
    return ajustes.cambiar_ajustes(sesion, datos.model_dump(exclude_unset=True))
