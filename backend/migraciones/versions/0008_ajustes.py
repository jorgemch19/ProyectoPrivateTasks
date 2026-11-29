"""Ajustes (fase 12)

Crea la tabla `ajustes`, con una sola fila (la app es de un solo usuario):
- `tema`: "claro", "oscuro" o "automatico". Por defecto, "automatico".
- `idioma`: "es" o "en". Vacío = todavía sin elegir.
- `zona_horaria`: "Europe/Madrid"... Vacía = todavía sin elegir.

Además de crear la tabla, crea su única fila, con los valores por defecto.

Revisión: 0008
Anterior: 0007
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008"
down_revision: str | Sequence[str] | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Crea la tabla y su única fila."""
    op.create_table(
        "ajustes",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column(
            "tema", sa.String(length=10), nullable=False, server_default="automatico"
        ),
        sa.Column("idioma", sa.String(length=2), nullable=True),
        sa.Column("zona_horaria", sa.String(length=64), nullable=True),
        sa.Column(
            "actualizada_en",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint("id = 1", name="ck_ajustes_fila_unica"),
        sa.CheckConstraint(
            "tema IN ('claro', 'oscuro', 'automatico')", name="ck_ajustes_tema"
        ),
    )
    # Datos: la fila única, con los valores por defecto.
    op.execute("INSERT INTO ajustes (id) VALUES (1)")


def downgrade() -> None:
    """Deshace el cambio: borra la tabla (y los ajustes que tuviera)."""
    op.drop_table("ajustes")
