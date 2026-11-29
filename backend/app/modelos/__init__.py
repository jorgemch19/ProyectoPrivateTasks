"""Los modelos: cada clase es una tabla de la base de datos.

Se importan aquí para que Alembic y SQLAlchemy los conozcan todos.
"""

from app.modelos.acceso import IntentoFallido, SesionAcceso
from app.modelos.ajustes import Ajustes
from app.modelos.lista import Lista
from app.modelos.tarea import Tarea

__all__ = ["Ajustes", "IntentoFallido", "Lista", "SesionAcceso", "Tarea"]
