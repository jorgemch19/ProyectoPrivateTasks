"""Sesiones e intentos fallidos (fase 2)

Crea las tablas `sesiones` (dispositivos con la sesión iniciada) e
`intentos_fallidos` (para el bloqueo por demasiados intentos).

Revisión: 0002
Anterior: 0001
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0002"
down_revision: str | Sequence[str] | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Aplica el cambio: crea las tablas."""
    op.create_table(
        "sesiones",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("token_hash", sa.String(length=64), nullable=False),
        sa.Column("dispositivo", sa.String(length=500), nullable=False),
        sa.Column(
            "creada_en",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("ultimo_uso", sa.DateTime(timezone=True), nullable=False),
        sa.Column("caduca_en", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_sesiones_token_hash", "sesiones", ["token_hash"], unique=True
    )

    op.create_table(
        "intentos_fallidos",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("ip", sa.String(length=45), nullable=False),
        sa.Column("momento", sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_intentos_fallidos_ip_momento", "intentos_fallidos", ["ip", "momento"]
    )


def downgrade() -> None:
    """Deshace el cambio: borra las tablas (en orden inverso)."""
    op.drop_index("ix_intentos_fallidos_ip_momento", table_name="intentos_fallidos")
    op.drop_table("intentos_fallidos")
    op.drop_index("ix_sesiones_token_hash", table_name="sesiones")
    op.drop_table("sesiones")
