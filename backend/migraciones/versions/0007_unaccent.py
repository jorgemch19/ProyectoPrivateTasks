"""Búsqueda sin tildes: extensión `unaccent` (fase 9)

No cambia ninguna tabla. Activa una EXTENSIÓN de PostgreSQL: un añadido que
viene con PostgreSQL (también en la imagen `postgres:17-alpine`), pero que no
está encendido hasta que se pide.

`unaccent` trae la función `unaccent(texto)`, que quita las tildes:
unaccent('Ética') = 'Etica'. La búsqueda (servicios/vistas.py) la usa a los
dos lados, en el título y en lo que escribes, para que «etica» encuentre
«Ética».

Es una extensión "de confianza": la puede activar el dueño de la base de
datos, sin ser superusuario.

Revisión: 0007
Anterior: 0006
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0007"
down_revision: str | Sequence[str] | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Enciende la extensión (si ya lo estaba, no hace nada)."""
    op.execute("CREATE EXTENSION IF NOT EXISTS unaccent")


def downgrade() -> None:
    """La apaga."""
    op.execute("DROP EXTENSION IF EXISTS unaccent")
