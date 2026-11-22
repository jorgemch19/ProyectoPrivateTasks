"""Detalles de la tarea (fase 3)

Añade a la tabla `tareas`: descripción, fecha, hora, favorita y cuándo se
marcó como favorita.

La tabla ya tiene filas (tus tareas). Por eso las columnas nuevas o admiten
"vacío" (NULL), o llevan un valor por defecto (`server_default`) que
PostgreSQL pone en las filas que ya existen. Así no se pierde nada.

Revisión: 0003
Anterior: 0002
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003"
down_revision: str | Sequence[str] | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Aplica el cambio: añade las columnas."""
    op.add_column(
        "tareas",
        sa.Column("descripcion", sa.Text(), server_default="", nullable=False),
    )
    # Fecha y hora "de reloj": sin zona horaria (ver ARQUITECTURA.md, §5).
    op.add_column("tareas", sa.Column("fecha", sa.Date(), nullable=True))
    op.add_column("tareas", sa.Column("hora", sa.Time(), nullable=True))
    op.add_column(
        "tareas",
        sa.Column("favorita", sa.Boolean(), server_default="false", nullable=False),
    )
    op.add_column(
        "tareas",
        sa.Column("favorita_en", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    """Deshace el cambio: quita las columnas (en orden inverso)."""
    op.drop_column("tareas", "favorita_en")
    op.drop_column("tareas", "favorita")
    op.drop_column("tareas", "hora")
    op.drop_column("tareas", "fecha")
    op.drop_column("tareas", "descripcion")
