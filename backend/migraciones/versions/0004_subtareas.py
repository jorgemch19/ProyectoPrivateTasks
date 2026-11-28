"""Subtareas (fase 5)

Añade a la tabla `tareas` la columna `tarea_padre_id`: una subtarea apunta a
su tarea padre, que es otra fila de la MISMA tabla (la tabla "se apunta a sí
misma"). Si está vacía (NULL), es una tarea principal.

Las tareas que ya existen se quedan con la columna vacía, es decir, como
tareas principales. No se pierde nada.

Revisión: 0004
Anterior: 0003
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0004"
down_revision: str | Sequence[str] | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Aplica el cambio: añade la columna, su clave foránea y su índice."""
    op.add_column("tareas", sa.Column("tarea_padre_id", sa.Uuid(), nullable=True))
    # Clave foránea: PostgreSQL no deja apuntar a una tarea que no existe.
    op.create_foreign_key(
        "tareas_tarea_padre_id_fkey", "tareas", "tareas", ["tarea_padre_id"], ["id"]
    )
    # Índice: buscar "las subtareas de esta tarea" es rápido.
    op.create_index("ix_tareas_tarea_padre_id", "tareas", ["tarea_padre_id"])


def downgrade() -> None:
    """Deshace el cambio (en orden inverso)."""
    op.drop_index("ix_tareas_tarea_padre_id", table_name="tareas")
    op.drop_constraint("tareas_tarea_padre_id_fkey", "tareas", type_="foreignkey")
    op.drop_column("tareas", "tarea_padre_id")
