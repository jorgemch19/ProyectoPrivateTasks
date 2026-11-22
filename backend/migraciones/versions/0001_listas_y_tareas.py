"""Listas y tareas (fase 1)

Crea las tablas `listas` y `tareas` con los campos de la fase 1.

Revisión: 0001
Anterior: ninguna
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0001"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Aplica el cambio: crea las tablas."""
    op.create_table(
        "listas",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("nombre", sa.String(length=100), nullable=False),
        sa.Column("posicion", sa.Integer(), nullable=False),
        sa.Column(
            "creada_en",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "actualizada_en",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("borrada_en", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "tareas",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("lista_id", sa.Uuid(), nullable=False),
        sa.Column("titulo", sa.String(length=500), nullable=False),
        sa.Column(
            "completada", sa.Boolean(), server_default="false", nullable=False
        ),
        sa.Column("completada_en", sa.DateTime(timezone=True), nullable=True),
        sa.Column("posicion", sa.Integer(), nullable=False),
        sa.Column(
            "creada_en",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "actualizada_en",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("borrada_en", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["lista_id"], ["listas.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_tareas_lista_id", "tareas", ["lista_id"])


def downgrade() -> None:
    """Deshace el cambio: borra las tablas (en orden inverso)."""
    op.drop_index("ix_tareas_lista_id", table_name="tareas")
    op.drop_table("tareas")
    op.drop_table("listas")
