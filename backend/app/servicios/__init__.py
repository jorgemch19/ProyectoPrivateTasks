"""Las reglas de la app (spec.md).

Las rutas solo reciben la petición y llaman a un servicio. Así las reglas están
en un solo sitio y se pueden reutilizar (por ejemplo, desde el importador).
"""


class NoEncontrada(Exception):
    """La lista o la tarea no existe (o está borrada). La API responde 404."""
