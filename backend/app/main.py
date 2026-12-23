"""Punto de entrada del backend: crea la app de FastAPI y conecta las rutas.

Uvicorn la arranca con:  uvicorn app.main:app
La documentación de la API se genera sola en /api/docs.
"""

from fastapi import Depends, FastAPI, Request, status
from fastapi.responses import JSONResponse
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.config import config
from app.dependencias import requerir_sesion
from app.rutas import acceso, ajustes, listas, sesiones, tareas
from app.servicios import (
    Conflicto,
    CredencialesIncorrectas,
    DatosNoValidos,
    DemasiadosIntentos,
    NoEncontrada,
)

app = FastAPI(
    title="Private Tasks",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)

# IP real del navegador. El backend nunca recibe las peticiones directamente:
# le llegan a través de Vite (en desarrollo) o de Caddy (en el VPS), que añaden
# la IP original en la cabecera X-Forwarded-For. Este middleware la lee: es el
# mismo que usa Uvicorn con --proxy-headers y --forwarded-allow-ips, pero puesto
# aquí para que las pruebas también lo usen.
# Solo se fía de la cabecera si la petición viene de IPS_PROXY_CONFIANZA (por
# defecto "*": el backend no está expuesto fuera de Docker).
app.add_middleware(ProxyHeadersMiddleware, trusted_hosts=config.ips_proxy_confianza)

# El portero: sin sesión válida, listas, tareas y ajustes responden 401.
solo_con_sesion = [Depends(requerir_sesion)]

app.include_router(acceso.router, prefix="/api")
app.include_router(listas.router, prefix="/api", dependencies=solo_con_sesion)
app.include_router(tareas.router, prefix="/api", dependencies=solo_con_sesion)
app.include_router(ajustes.router, prefix="/api", dependencies=solo_con_sesion)
# Dispositivos conectados (12E): sus rutas ya piden la sesión ellas mismas
# (necesitan saber cuál es la de este dispositivo).
app.include_router(sesiones.router, prefix="/api")


@app.exception_handler(NoEncontrada)
def responder_no_encontrada(_peticion: Request, error: NoEncontrada) -> JSONResponse:
    """Cuando un servicio dice "no existe", la API responde 404."""
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND, content={"detail": str(error)}
    )


@app.exception_handler(DatosNoValidos)
def responder_datos_no_validos(
    _peticion: Request, error: DatosNoValidos
) -> JSONResponse:
    """Cuando un cambio no cumple una regla, la API responde 422."""
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": str(error)},
    )


@app.exception_handler(Conflicto)
def responder_conflicto(_peticion: Request, error: Conflicto) -> JSONResponse:
    """Deshacer algo que ha cambiado desde entonces: 409, sin tocar nada."""
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT, content={"detail": str(error)}
    )


@app.exception_handler(CredencialesIncorrectas)
def responder_credenciales_incorrectas(
    _peticion: Request, _error: CredencialesIncorrectas
) -> JSONResponse:
    """Spec: "Usuario o contraseña incorrectos", sin decir cuál de los dos."""
    return JSONResponse(
        status_code=status.HTTP_401_UNAUTHORIZED,
        content={"detail": "Usuario o contraseña incorrectos"},
    )


@app.exception_handler(DemasiadosIntentos)
def responder_demasiados_intentos(
    _peticion: Request, _error: DemasiadosIntentos
) -> JSONResponse:
    """Spec: bloqueo de un minuto. Retry-After dice cuántos segundos esperar."""
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": "Demasiados intentos. Prueba de nuevo en un minuto"},
        headers={"Retry-After": "60"},
    )


@app.get("/api/health", tags=["sistema"])
def comprobar_salud() -> dict[str, str]:
    """Responde "ok" si el backend está en marcha (no necesita sesión)."""
    return {"estado": "ok"}
