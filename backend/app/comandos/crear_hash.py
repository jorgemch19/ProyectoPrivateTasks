"""Genera el hash de tu contraseña para el archivo .env.

Uso (desde la carpeta del proyecto):

    docker compose run --rm backend python -m app.comandos.crear_hash

Te pide la contraseña dos veces (no se ve al escribir) y te da una línea así:

    APP_HASH_CONTRASENA='$argon2id$v=19$m=65536,t=3,p=4$...'

Cópiala tal cual en tu .env. Las comillas SIMPLES son obligatorias: el hash
lleva "$" y Docker Compose, sin comillas, los tomaría por variables.

No usa app.config a propósito: así funciona aunque el .env aún no tenga el hash.
"""

import sys
from getpass import getpass

from argon2 import PasswordHasher


def crear_linea(contrasena: str) -> str:
    """La línea del .env con el hash de la contraseña, entre comillas simples."""
    return f"APP_HASH_CONTRASENA='{PasswordHasher().hash(contrasena)}'"


def main() -> int:
    # getpass lee del teclado sin mostrar lo que escribes.
    contrasena = getpass("Contraseña: ")
    if not contrasena:
        print("La contraseña no puede estar vacía. No se ha generado nada.")
        return 1
    if getpass("Repite la contraseña: ") != contrasena:
        print("Las contraseñas no coinciden. No se ha generado nada.")
        return 1

    print("\nCopia esta línea en tu .env (con las comillas simples):\n")
    print(crear_linea(contrasena))
    print("\nDespués reinicia el backend: docker compose up -d backend")
    return 0


if __name__ == "__main__":
    sys.exit(main())
