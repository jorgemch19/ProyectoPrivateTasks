"""Reglas del inicio de sesión (spec: apartado 1 "Acceso" y apartado 5).

- Usuario y contraseña se comprueban contra el .env (la contraseña, con su hash).
- 5 fallos desde la misma IP en 1 minuto bloquean esa IP durante ese minuto.
- La sesión dura 30 días y se renueva con cada uso.
"""

import hashlib
import hmac
import secrets
import uuid
from datetime import UTC, datetime, timedelta

from argon2 import PasswordHasher
from argon2.exceptions import VerificationError
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.config import config
from app.modelos import IntentoFallido, SesionAcceso
from app.servicios import CredencialesIncorrectas, DemasiadosIntentos, NoEncontrada

DURACION_SESION = timedelta(days=30)
MAX_FALLOS = 5
VENTANA_FALLOS = timedelta(minutes=1)
# Los fallos viejos ya no sirven para nada: se borran pasado un día.
CONSERVAR_FALLOS = timedelta(days=1)

_hasher = PasswordHasher()


def ahora() -> datetime:
    return datetime.now(UTC)


def huella(token: str) -> str:
    """La huella SHA-256 del código de la cookie (lo que se guarda en la BD)."""
    return hashlib.sha256(token.encode()).hexdigest()


def esta_bloqueada(sesion: Session, ip: str) -> bool:
    """¿Ha fallado esta IP 5 veces o más en el último minuto?"""
    fallos = sesion.scalar(
        select(func.count())
        .select_from(IntentoFallido)
        .where(IntentoFallido.ip == ip, IntentoFallido.momento > ahora() - VENTANA_FALLOS)
    )
    return (fallos or 0) >= MAX_FALLOS


def credenciales_correctas(usuario: str, contrasena: str) -> bool:
    """Compara con el .env sin dar pistas de cuál de los dos falla.

    - `compare_digest` tarda lo mismo aunque el usuario se parezca mucho o poco
      (comparación "en tiempo constante").
    - La contraseña se comprueba SIEMPRE, aunque el usuario esté mal. Así la
      respuesta tarda lo mismo y no revela si el usuario existía.
    """
    usuario_ok = hmac.compare_digest(usuario.encode(), config.app_usuario.encode())
    try:
        contrasena_ok = _hasher.verify(config.app_hash_contrasena, contrasena)
    except VerificationError:
        contrasena_ok = False
    return usuario_ok and contrasena_ok


def iniciar_sesion(
    sesion: Session, usuario: str, contrasena: str, *, ip: str, dispositivo: str
) -> str:
    """Comprueba las credenciales y crea una sesión.

    Devuelve el código secreto para la cookie (solo se conoce aquí y en el
    navegador; en la base de datos queda su huella).
    """
    if esta_bloqueada(sesion, ip):
        # Bloqueada: ni se mira la contraseña, aunque sea la buena.
        raise DemasiadosIntentos()

    if not credenciales_correctas(usuario, contrasena):
        _apuntar_fallo(sesion, ip)
        raise CredencialesIncorrectas()

    # Acierto: se olvidan los fallos de esta IP.
    sesion.execute(delete(IntentoFallido).where(IntentoFallido.ip == ip))

    token = secrets.token_urlsafe(32)  # 32 bytes al azar: imposible de adivinar
    momento = ahora()
    sesion.add(
        SesionAcceso(
            token_hash=huella(token),
            dispositivo=dispositivo[:500],
            ultimo_uso=momento,
            caduca_en=momento + DURACION_SESION,
        )
    )
    sesion.commit()
    return token


def _apuntar_fallo(sesion: Session, ip: str) -> None:
    momento = ahora()
    sesion.add(IntentoFallido(ip=ip, momento=momento))
    sesion.execute(
        delete(IntentoFallido).where(IntentoFallido.momento < momento - CONSERVAR_FALLOS)
    )
    sesion.commit()


def buscar_sesion_valida(sesion: Session, token: str) -> SesionAcceso | None:
    """La sesión de ese código, si existe y no ha caducado."""
    return sesion.scalar(
        select(SesionAcceso).where(
            SesionAcceso.token_hash == huella(token),
            SesionAcceso.caduca_en > ahora(),
        )
    )


def renovar_sesion(sesion: Session, sesion_acceso: SesionAcceso) -> None:
    """Se ha usado la app: la sesión dura otros 30 días desde ahora."""
    momento = ahora()
    sesion_acceso.ultimo_uso = momento
    sesion_acceso.caduca_en = momento + DURACION_SESION
    sesion.commit()


def cerrar_sesion(sesion: Session, token: str) -> None:
    """Borra la sesión de ese código (si existe). Ese código deja de valer."""
    sesion.execute(delete(SesionAcceso).where(SesionAcceso.token_hash == huella(token)))
    sesion.commit()


# --- Dispositivos conectados (fase 12E) ---


def listar_sesiones(sesion: Session) -> list[SesionAcceso]:
    """Las sesiones que siguen valiendo, la usada más recientemente primero.

    Las caducadas no salen: ya no sirven para entrar, aunque su fila siga
    en la tabla.
    """
    return list(
        sesion.scalars(
            select(SesionAcceso)
            .where(SesionAcceso.caduca_en > ahora())
            .order_by(SesionAcceso.ultimo_uso.desc(), SesionAcceso.creada_en.desc())
        )
    )


def cerrar_sesion_por_id(sesion: Session, sesion_id: uuid.UUID) -> None:
    """Cierra la sesión de un dispositivo. NoEncontrada si no existe o ya caducó.

    Ese dispositivo, en su siguiente petición, recibirá un 401 y volverá a
    la pantalla de inicio de sesión.
    """
    resultado = sesion.execute(
        delete(SesionAcceso).where(
            SesionAcceso.id == sesion_id, SesionAcceso.caduca_en > ahora()
        )
    )
    if resultado.rowcount == 0:
        raise NoEncontrada("La sesión no existe")
    sesion.commit()


def cerrar_otras_sesiones(sesion: Session, actual_id: uuid.UUID) -> None:
    """Cierra todas las sesiones menos la de este dispositivo (decisión 32).

    Se borran también las caducadas: ya no servían para nada.
    """
    sesion.execute(delete(SesionAcceso).where(SesionAcceso.id != actual_id))
    sesion.commit()
