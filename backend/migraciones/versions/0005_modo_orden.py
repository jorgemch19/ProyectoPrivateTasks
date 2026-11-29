"""Modo de orden de cada lista (fase 7)

Añade a la tabla `listas` la columna `modo_orden`:
- "manual": las tareas en el orden en que las dejas arrastrando.
- "fecha": las tareas por fecha y hora (spec, apartado 2, "Orden").

Las listas que ya existen reciben "manual" (server_default), que es como se
veían hasta ahora. Una restricción CHECK impide guardar cualquier otro valor.

Revisión: 0005
Anterior: 0004
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: str | Sequence[str] | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Aplica el cambio: añade la columna y su restricción."""
    op.add_column(
        "listas",
        sa.Column(
            "modo_orden", sa.String(10), nullable=False, server_default="manual"
        ),
    )
    op.create_check_constraint(
        "ck_listas_modo_orden", "listas", "modo_orden IN ('manual', 'fecha')"
    )


def downgrade() -> None:
    """Deshace el cambio (en orden inverso)."""
    op.drop_constraint("ck_listas_modo_orden", "listas", type_="check")
    op.drop_column("listas", "modo_orden")
