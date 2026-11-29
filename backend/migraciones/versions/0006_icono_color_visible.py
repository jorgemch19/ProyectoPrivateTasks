"""Icono, color y visible de cada lista (fase 8)

Añade a la tabla `listas`:
- `icono`: el nombre de un icono de Lucide ("graduation-cap"). Por defecto,
  "list-checks".
- `color`: el nombre de un color de la paleta fija ("azul"), no su tono.
- `visible`: si la lista se ve como columna. Por defecto, sí.

Además de cambiar la tabla, cambia DATOS: a las listas que ya existen les
da colores distintos, en el orden en que se ven (de izquierda a derecha).
Sin esto, todas saldrían del mismo color.

Revisión: 0006
Anterior: 0005
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006"
down_revision: str | Sequence[str] | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# Una copia de la paleta TAL COMO ERA al escribir esta migración, en vez de
# importarla de app/servicios/paleta.py. Si un día cambia la paleta, esta
# migración tiene que seguir haciendo exactamente lo mismo que hizo.
PALETA = (
    "azul",
    "morado",
    "naranja",
    "verde",
    "rosa",
    "turquesa",
    "amarillo",
    "rojo",
    "lima",
    "gris",
)


def upgrade() -> None:
    """Añade las columnas y reparte colores a las listas que ya hay."""
    op.add_column(
        "listas",
        sa.Column(
            "icono", sa.String(50), nullable=False, server_default="list-checks"
        ),
    )
    op.add_column(
        "listas",
        sa.Column("color", sa.String(20), nullable=False, server_default="azul"),
    )
    op.add_column(
        "listas",
        sa.Column("visible", sa.Boolean(), nullable=False, server_default="true"),
    )

    # Datos: un color distinto para cada lista, de izquierda a derecha.
    # Primero las no borradas (las que ves), después las borradas.
    conexion = op.get_bind()
    ids = conexion.scalars(
        sa.text(
            "SELECT id FROM listas "
            "ORDER BY borrada_en IS NOT NULL, posicion, creada_en"
        )
    ).all()
    for numero, lista_id in enumerate(ids):
        conexion.execute(
            sa.text("UPDATE listas SET color = :color WHERE id = :id"),
            {"color": PALETA[numero % len(PALETA)], "id": lista_id},
        )


def downgrade() -> None:
    """Deshace el cambio (en orden inverso). Los iconos y colores se pierden."""
    op.drop_column("listas", "visible")
    op.drop_column("listas", "color")
    op.drop_column("listas", "icono")
