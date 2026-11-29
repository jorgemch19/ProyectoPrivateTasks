"""La paleta fija de colores de las listas (fase 8).

Se guarda el NOMBRE del color ("azul"), no el tono ("#3b6fd8"): el tono
exacto lo decide el frontend. Así, en el tema oscuro (fase 12), "azul" puede
ser un azul más claro sin tocar la base de datos.

El orden importa: es el orden en que se reparten los colores a las listas
nuevas (los cuatro primeros son los del boceto: Universidad, Trabajo, Casa…).
"""

from collections import Counter
from collections.abc import Iterable
from typing import Literal, get_args

# Un "Literal": solo se aceptan estos textos. Pydantic lo usa para rechazar
# con un 422 cualquier otro color, y de aquí sale también la tupla COLORES.
ColorLista = Literal[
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
]

COLORES: tuple[str, ...] = get_args(ColorLista)

# El icono de una lista nueva: un nombre de Lucide (https://lucide.dev).
ICONO_POR_DEFECTO = "list-checks"


def siguiente_color(usados: Iterable[str]) -> str:
    """El color para una lista nueva, a partir de los que ya se usan.

    - El primero de la paleta que no usa ninguna lista.
    - Si ya se usan todos: el que menos listas tienen (si empatan, el
      primero de la paleta). Así nunca se acumulan en un mismo color.

    Función pura (no habla con la base de datos): fácil de probar, y la
    usará también la importación desde Google (fase 13).
    """
    cuantas = Counter(usados)
    return min(COLORES, key=lambda color: cuantas[color])
