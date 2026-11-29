"""Pruebas de Deshacer (fase 6).

Spec, apartado 2: "Deshacer → devuelve todo exactamente a como estaba antes de
esa acción". Apartado 5: "Deshacer cuando la tarea ya ha cambiado → no se
deshace nada y un aviso lo explica" (la API responde 409).

Cada acción devuelve la tarea (o la lista) con su `actualizada_en`. Esa es la
`version` que se envía al deshacer, igual que hará el frontend.
"""

import uuid

import pytest


# --- Ayudas ---


def crear(cliente, lista_id: str, titulo: str, tarea_padre_id: str | None = None) -> dict:
    cuerpo = {"lista_id": lista_id, "titulo": titulo}
    if tarea_padre_id is not None:
        cuerpo["tarea_padre_id"] = tarea_padre_id
    respuesta = cliente.post("/api/tasks", json=cuerpo)
    assert respuesta.status_code == 201
    return respuesta.json()


def cambiar(cliente, tarea_id: str, **cambios) -> dict:
    respuesta = cliente.patch(f"/api/tasks/{tarea_id}", json=cambios)
    assert respuesta.status_code == 200
    return respuesta.json()


def borrar(cliente, tarea_id: str) -> dict:
    respuesta = cliente.delete(f"/api/tasks/{tarea_id}")
    assert respuesta.status_code == 200
    return respuesta.json()


def mover(cliente, tarea_id: str, lista_id: str) -> dict:
    respuesta = cliente.post(f"/api/tasks/{tarea_id}/move", json={"lista_id": lista_id})
    assert respuesta.status_code == 200
    return respuesta.json()


def deshacer(cliente, tarea_id: str, accion: str, version: str, **mas):
    """POST /api/tasks/{id}/undo. Devuelve la respuesta (para mirar el código)."""
    cuerpo = {"accion": accion, "version": version, **mas}
    return cliente.post(f"/api/tasks/{tarea_id}/undo", json=cuerpo)


def estado(cliente, lista_id: str) -> dict[str, dict]:
    """Todas las tareas de la lista, por título, tal como las devuelve la API."""
    tareas = cliente.get(f"/api/lists/{lista_id}/tasks").json()
    return {tarea["titulo"]: tarea for tarea in tareas}


def hechas(cliente, lista_id: str) -> dict[str, bool]:
    """Título → ¿completada? Para comprobar varias tareas de un vistazo."""
    return {titulo: t["completada"] for titulo, t in estado(cliente, lista_id).items()}


def sin_version(tareas: dict[str, dict]) -> dict[str, dict]:
    """Las mismas tareas sin `actualizada_en`, para compararlas con las de antes."""
    return {
        titulo: {campo: valor for campo, valor in tarea.items() if campo != "actualizada_en"}
        for titulo, tarea in tareas.items()
    }


def titulos(cliente, lista_id: str) -> list[str]:
    """Los títulos de las tareas principales, en el orden de la API."""
    tareas = cliente.get(f"/api/lists/{lista_id}/tasks").json()
    return [t["titulo"] for t in tareas if t["tarea_padre_id"] is None]


@pytest.fixture
def examen(cliente, crear_lista) -> dict:
    """La lista "Universidad" con "Lectura" y "Examen" (con sus subtareas
    "Tema 1", "Tema 2" y "Tema 3"), y la lista vacía "Casa".

    Devuelve los ids por nombre o título.
    """
    uni = crear_lista("Universidad")
    casa = crear_lista("Casa")
    ids = {"lista": uni["id"], "Casa": casa["id"]}
    ids["Lectura"] = crear(cliente, uni["id"], "Lectura")["id"]
    ids["Examen"] = crear(cliente, uni["id"], "Examen")["id"]
    for titulo in ("Tema 1", "Tema 2", "Tema 3"):
        ids[titulo] = crear(cliente, uni["id"], titulo, ids["Examen"])["id"]
    return ids


# --- Deshacer completar ---


def test_deshacer_completar_una_tarea(cliente, examen):
    hecha = cambiar(cliente, examen["Lectura"], completada=True)

    respuesta = deshacer(cliente, examen["Lectura"], "completar", hecha["actualizada_en"])

    assert respuesta.status_code == 200
    assert respuesta.json()["completada"] is False
    assert respuesta.json()["completada_en"] is None


def test_deshacer_completar_respeta_las_subtareas_que_ya_estaban_hechas(cliente, examen):
    """Completar "Examen" completó "Tema 2" y "Tema 3". "Tema 1" ya estaba
    hecho antes: al deshacer, se queda hecho y con su momento."""
    tema_1 = cambiar(cliente, examen["Tema 1"], completada=True)
    hecha = cambiar(cliente, examen["Examen"], completada=True)

    deshacer(cliente, examen["Examen"], "completar", hecha["actualizada_en"])

    assert hechas(cliente, examen["lista"]) == {
        "Lectura": False,
        "Examen": False,
        "Tema 1": True,
        "Tema 2": False,
        "Tema 3": False,
    }
    assert estado(cliente, examen["lista"])["Tema 1"]["completada_en"] == tema_1["completada_en"]


def test_deshacer_completar_una_subtarea_sola(cliente, examen):
    hecha = cambiar(cliente, examen["Tema 2"], completada=True)

    respuesta = deshacer(cliente, examen["Tema 2"], "completar", hecha["actualizada_en"])

    assert respuesta.status_code == 200
    assert not any(hechas(cliente, examen["lista"]).values())


def test_no_se_deshace_completar_si_la_tarea_ha_cambiado(cliente, examen):
    """Spec, apartado 5: si la tarea ya ha cambiado, no se deshace nada."""
    hecha = cambiar(cliente, examen["Lectura"], completada=True)
    cambiar(cliente, examen["Lectura"], titulo="Lectura del tema 4")

    respuesta = deshacer(cliente, examen["Lectura"], "completar", hecha["actualizada_en"])

    assert respuesta.status_code == 409
    assert hechas(cliente, examen["lista"])["Lectura del tema 4"] is True


def test_no_se_deshace_completar_si_una_subtarea_ha_cambiado(cliente, examen):
    """Deshacer devolvería también la subtarea: si ha cambiado, no se toca nada."""
    hecha = cambiar(cliente, examen["Examen"], completada=True)
    cambiar(cliente, examen["Tema 3"], titulo="Tema 3 y 4")

    respuesta = deshacer(cliente, examen["Examen"], "completar", hecha["actualizada_en"])

    assert respuesta.status_code == 409
    assert all(hechas(cliente, examen["lista"])[t] for t in ("Examen", "Tema 1", "Tema 3 y 4"))


def test_no_se_deshace_completar_si_ya_se_desmarco(cliente, examen):
    hecha = cambiar(cliente, examen["Lectura"], completada=True)
    cambiar(cliente, examen["Lectura"], completada=False)

    respuesta = deshacer(cliente, examen["Lectura"], "completar", hecha["actualizada_en"])
    assert respuesta.status_code == 409


def test_no_se_deshace_una_subtarea_si_despues_se_completo_su_tarea_padre(cliente, examen):
    """La subtarea no puede volver a pendientes bajo una tarea padre completada."""
    hecha = cambiar(cliente, examen["Tema 1"], completada=True)
    cambiar(cliente, examen["Examen"], completada=True)

    respuesta = deshacer(cliente, examen["Tema 1"], "completar", hecha["actualizada_en"])

    assert respuesta.status_code == 409
    assert hechas(cliente, examen["lista"])["Tema 1"] is True


def test_no_se_deshace_dos_veces(cliente, examen):
    hecha = cambiar(cliente, examen["Lectura"], completada=True)
    deshacer(cliente, examen["Lectura"], "completar", hecha["actualizada_en"])

    respuesta = deshacer(cliente, examen["Lectura"], "completar", hecha["actualizada_en"])
    assert respuesta.status_code == 409


# --- Deshacer eliminar ---


def test_deshacer_eliminar_una_tarea(cliente, examen):
    """Vuelve al mismo sitio en el que estaba."""
    antes = titulos(cliente, examen["lista"])
    borrada = borrar(cliente, examen["Lectura"])

    respuesta = deshacer(cliente, examen["Lectura"], "eliminar", borrada["actualizada_en"])

    assert respuesta.status_code == 200
    assert titulos(cliente, examen["lista"]) == antes


def test_deshacer_eliminar_recupera_sus_subtareas(cliente, examen):
    """"Tema 1" se borró antes, por separado: sigue borrada."""
    borrar(cliente, examen["Tema 1"])
    borrada = borrar(cliente, examen["Examen"])

    deshacer(cliente, examen["Examen"], "eliminar", borrada["actualizada_en"])

    assert set(estado(cliente, examen["lista"])) == {"Lectura", "Examen", "Tema 2", "Tema 3"}


def test_deshacer_eliminar_una_subtarea(cliente, examen):
    borrada = borrar(cliente, examen["Tema 2"])

    deshacer(cliente, examen["Tema 2"], "eliminar", borrada["actualizada_en"])

    assert estado(cliente, examen["lista"])["Tema 2"]["tarea_padre_id"] == examen["Examen"]


def test_no_se_deshace_eliminar_una_subtarea_si_se_borro_su_tarea_padre(cliente, examen):
    borrada = borrar(cliente, examen["Tema 2"])
    borrar(cliente, examen["Examen"])

    respuesta = deshacer(cliente, examen["Tema 2"], "eliminar", borrada["actualizada_en"])

    assert respuesta.status_code == 409
    assert set(estado(cliente, examen["lista"])) == {"Lectura"}


def test_no_se_deshace_eliminar_una_subtarea_pendiente_si_se_completo_su_tarea_padre(
    cliente, examen
):
    borrada = borrar(cliente, examen["Tema 2"])
    cambiar(cliente, examen["Examen"], completada=True)

    respuesta = deshacer(cliente, examen["Tema 2"], "eliminar", borrada["actualizada_en"])
    assert respuesta.status_code == 409


def test_no_se_deshace_eliminar_si_se_borro_la_lista(cliente, examen):
    borrada = borrar(cliente, examen["Lectura"])
    cliente.delete(f"/api/lists/{examen['lista']}")

    respuesta = deshacer(cliente, examen["Lectura"], "eliminar", borrada["actualizada_en"])
    assert respuesta.status_code == 409


def test_no_se_deshace_eliminar_una_tarea_que_no_esta_borrada(cliente, examen):
    tarea = estado(cliente, examen["lista"])["Lectura"]
    respuesta = deshacer(cliente, examen["Lectura"], "eliminar", tarea["actualizada_en"])
    assert respuesta.status_code == 409


# --- Deshacer mover ---


def origen(tarea: dict) -> dict:
    """Dónde estaba la tarea antes de moverla (lo que guarda el frontend)."""
    return {
        "lista_id": tarea["lista_id"],
        "tarea_padre_id": tarea["tarea_padre_id"],
        "posicion": tarea["posicion"],
    }


def test_deshacer_mover_una_tarea_con_subtareas(cliente, examen):
    antes = estado(cliente, examen["lista"])
    movida = mover(cliente, examen["Examen"], examen["Casa"])

    respuesta = deshacer(
        cliente, examen["Examen"], "mover", movida["actualizada_en"], **origen(antes["Examen"])
    )

    assert respuesta.status_code == 200
    # Todo vuelve exactamente a como estaba (lista, tarea padre, posición...).
    # Solo cambia la versión: deshacer también es guardar un cambio.
    assert sin_version(estado(cliente, examen["lista"])) == sin_version(antes)
    assert estado(cliente, examen["Casa"]) == {}


def test_deshacer_mover_una_subtarea_vuelve_a_su_tarea_padre(cliente, examen):
    antes = estado(cliente, examen["lista"])["Tema 2"]
    movida = mover(cliente, examen["Tema 2"], examen["Casa"])

    deshacer(cliente, examen["Tema 2"], "mover", movida["actualizada_en"], **origen(antes))

    despues = estado(cliente, examen["lista"])["Tema 2"]
    assert despues["tarea_padre_id"] == examen["Examen"]
    assert despues["posicion"] == antes["posicion"]
    assert estado(cliente, examen["Casa"]) == {}


def test_no_se_deshace_mover_si_la_tarea_ha_cambiado(cliente, examen):
    antes = estado(cliente, examen["lista"])["Lectura"]
    movida = mover(cliente, examen["Lectura"], examen["Casa"])
    cambiar(cliente, examen["Lectura"], favorita=True)

    respuesta = deshacer(
        cliente, examen["Lectura"], "mover", movida["actualizada_en"], **origen(antes)
    )

    assert respuesta.status_code == 409
    assert "Lectura" in estado(cliente, examen["Casa"])


def test_no_se_deshace_mover_si_tiene_una_subtarea_nueva(cliente, examen):
    """Se añadió una subtarea en la otra lista: ya no es la tarea que se movió."""
    antes = estado(cliente, examen["lista"])["Examen"]
    movida = mover(cliente, examen["Examen"], examen["Casa"])
    crear(cliente, examen["Casa"], "Tema 4", examen["Examen"])

    respuesta = deshacer(
        cliente, examen["Examen"], "mover", movida["actualizada_en"], **origen(antes)
    )
    assert respuesta.status_code == 409


def test_no_se_deshace_mover_una_subtarea_si_se_borro_su_tarea_padre(cliente, examen):
    antes = estado(cliente, examen["lista"])["Tema 2"]
    movida = mover(cliente, examen["Tema 2"], examen["Casa"])
    borrar(cliente, examen["Examen"])

    respuesta = deshacer(cliente, examen["Tema 2"], "mover", movida["actualizada_en"], **origen(antes))

    assert respuesta.status_code == 409
    assert "Tema 2" in estado(cliente, examen["Casa"])


def test_no_se_deshace_mover_si_se_borro_la_lista_de_origen(cliente, examen):
    antes = estado(cliente, examen["lista"])["Lectura"]
    movida = mover(cliente, examen["Lectura"], examen["Casa"])
    cliente.delete(f"/api/lists/{examen['lista']}")

    respuesta = deshacer(
        cliente, examen["Lectura"], "mover", movida["actualizada_en"], **origen(antes)
    )
    assert respuesta.status_code == 409


# --- Deshacer borrar una lista ---


def deshacer_lista(cliente, lista_id: str, version: str):
    cuerpo = {"accion": "eliminar", "version": version}
    return cliente.post(f"/api/lists/{lista_id}/undo", json=cuerpo)


def test_deshacer_borrar_una_lista(cliente, examen):
    """Vuelve la lista, en su sitio, con sus tareas. "Lectura" se borró antes,
    por separado: sigue borrada."""
    borrar(cliente, examen["Lectura"])
    borrada = cliente.delete(f"/api/lists/{examen['lista']}").json()

    respuesta = deshacer_lista(cliente, examen["lista"], borrada["actualizada_en"])

    assert respuesta.status_code == 200
    assert [l["nombre"] for l in cliente.get("/api/lists").json()] == ["Universidad", "Casa"]
    assert set(estado(cliente, examen["lista"])) == {"Examen", "Tema 1", "Tema 2", "Tema 3"}


def test_no_se_deshace_borrar_una_lista_dos_veces(cliente, examen):
    borrada = cliente.delete(f"/api/lists/{examen['lista']}").json()
    deshacer_lista(cliente, examen["lista"], borrada["actualizada_en"])

    respuesta = deshacer_lista(cliente, examen["lista"], borrada["actualizada_en"])
    assert respuesta.status_code == 409


def test_no_se_deshace_borrar_una_lista_con_otra_version(cliente, examen):
    lista = cliente.get("/api/lists").json()[0]
    cliente.delete(f"/api/lists/{examen['lista']}")

    respuesta = deshacer_lista(cliente, examen["lista"], lista["actualizada_en"])

    assert respuesta.status_code == 409
    assert [l["nombre"] for l in cliente.get("/api/lists").json()] == ["Casa"]


def test_deshacer_borrar_una_lista_que_no_existe(cliente):
    respuesta = deshacer_lista(cliente, str(uuid.uuid4()), "2026-11-28T10:00:00Z")
    assert respuesta.status_code == 404


# --- Peticiones mal formadas ---


def test_deshacer_una_tarea_que_no_existe(cliente):
    respuesta = deshacer(cliente, str(uuid.uuid4()), "eliminar", "2026-11-28T10:00:00Z")
    assert respuesta.status_code == 404


def test_deshacer_una_accion_desconocida(cliente, examen):
    respuesta = deshacer(cliente, examen["Lectura"], "favorita", "2026-11-28T10:00:00Z")
    assert respuesta.status_code == 422


def test_deshacer_mover_sin_decir_de_donde_venia(cliente, examen):
    """Con "accion": "mover", Pydantic exige lista_id, tarea_padre_id y posicion."""
    respuesta = deshacer(cliente, examen["Lectura"], "mover", "2026-11-28T10:00:00Z")
    assert respuesta.status_code == 422


def test_deshacer_sin_sesion(cliente_sin_sesion):
    id_cualquiera = uuid.uuid4()
    cuerpo = {"accion": "eliminar", "version": "2026-11-28T10:00:00Z"}
    assert cliente_sin_sesion.post(
        f"/api/tasks/{id_cualquiera}/undo", json=cuerpo
    ).status_code == 401
    assert cliente_sin_sesion.post(
        f"/api/lists/{id_cualquiera}/undo", json=cuerpo
    ).status_code == 401
