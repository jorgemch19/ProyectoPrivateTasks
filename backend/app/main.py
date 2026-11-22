"""Punto de entrada del backend: crea la app de FastAPI y conecta las rutas.

Uvicorn la arranca con:  uvicorn app.main:app
La documentación de la API se genera sola en /api/docs.
"""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse

from app.rutas import listas, tareas
from app.servicios import NoEncontrada

app = FastAPI(
    title="Private Tasks",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)

app.include_router(listas.router, prefix="/api")
app.include_router(tareas.router, prefix="/api")


@app.exception_handler(NoEncontrada)
def responder_no_encontrada(_peticion: Request, error: NoEncontrada) -> JSONResponse:
    """Cuando un servicio dice "no existe", la API responde 404."""
    return JSONResponse(
        status_code=status.HTTP_404_NOT_FOUND, content={"detail": str(error)}
    )


@app.get("/api/health", tags=["sistema"])
def comprobar_salud() -> dict[str, str]:
    """Responde "ok" si el backend está en marcha."""
    return {"estado": "ok"}
