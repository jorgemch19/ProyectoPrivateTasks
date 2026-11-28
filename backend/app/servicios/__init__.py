"""Las reglas de la app (spec.md).

Las rutas solo reciben la petición y llaman a un servicio. Así las reglas están
en un solo sitio y se pueden reutilizar (por ejemplo, desde el importador).
"""


class NoEncontrada(Exception):
    """La lista o la tarea no existe (o está borrada). La API responde 404."""


class DatosNoValidos(Exception):
    """El cambio no cumple una regla (por ejemplo, hora sin fecha). API: 422."""


class Conflicto(Exception):
    """No se puede deshacer: la tarea o la lista ha cambiado desde entonces.

    Spec, apartado 5: "Deshacer cuando la tarea ya ha cambiado → no se deshace
    nada y un aviso lo explica". La API responde 409.
    """


class CredencialesIncorrectas(Exception):
    """Usuario o contraseña incorrectos, sin decir cuál. La API responde 401."""


class DemasiadosIntentos(Exception):
    """Demasiados fallos seguidos desde la misma IP. La API responde 429."""
