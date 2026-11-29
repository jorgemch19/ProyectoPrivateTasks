"""Pruebas del orden: arrastrar tareas y listas, y orden manual o por fecha (fase 7).

Spec, apartado 2, "Orden":
- Manual: el que el usuario deja arrastrando. Una tarea nueva aparece la primera.
- Por fecha: primero las tareas con fecha, por día y hora; dentro de un mismo
  día, las de todo el día después de las que tienen hora. Sin fecha, al final.
- Si se arrastra una tarea en una lista ordenada por fecha, la lista pasa a
  orden manual partiendo del orden que se estaba viendo, y solo se mueve la
  tarea arrastrada. Sale un aviso "Cambiado a orden manual" con Deshacer.

Decisión de la fase 7: las subtareas siempre van en orden manual.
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


def reordenar(cliente, tarea_id: str, despues_de: str | None):
    """POST /api/tasks/{id}/reorder. Devuelve la respuesta (para mirar el código)."""
    return cliente.post(f"/api/tasks/{tarea_id}/reorder", json={"despues_de": despues_de})


def poner_modo(cliente, lista_id: str, modo: str) -> dict:
    respuesta = cliente.patch(f"/api/lists/{lista_id}", json={"modo_orden": modo})
    assert respuesta.status_code == 200
    return respuesta.json()


def tareas(cliente, lista_id: str) -> list[dict]:
    return cliente.get(f"/api/lists/{lista_id}/tasks").json()


def pendientes(cliente, lista_id: str) -> list[str]:
    """Los títulos de las tareas principales pendientes, en el orden de la API."""
    return [
        t["titulo"]
        for t in tareas(cliente, lista_id)
        if t["tarea_padre_id"] is None and not t["completada"]
    ]


def subtareas(cliente, lista_id: str, padre_id: str) -> list[str]:
    """Los títulos de las subtareas de una tarea, en el orden de la API."""
    return [t["titulo"] for t in tareas(cliente, lista_id) if t["tarea_padre_id"] == padre_id]


def sin_version(tarea: dict) -> dict:
    """La tarea sin `actualizada_en`, para comparar todo lo demás."""
    return {clave: valor for clave, valor in tarea.items() if clave != "actualizada_en"}


@pytest.fixture
def abcd(cliente, crear_lista) -> dict[str, str]:
    """Una lista con las tareas A, B, C y D, vistas en ese orden.

    Una tarea nueva aparece la primera, así que se crean al revés.
    Devuelve los `id` por título, y el de la lista en "lista".
    """
    lista = crear_lista("Casa")
    ids = {"lista": lista["id"]}
    for titulo in ["D", "C", "B", "A"]:
        ids[titulo] = crear(cliente, lista["id"], titulo)["id"]
    assert pendientes(cliente, lista["id"]) == ["A", "B", "C", "D"]
    return ids


@pytest.fixture
def por_fechas(cliente, crear_lista) -> dict[str, str]:
    """Una lista con tareas de varias fechas, creadas en un orden revuelto.

    En orden manual se ven: Sin fecha, Jueves todo el día, Viernes,
    Jueves 9:00, Miércoles 18:00.
    """
    lista = crear_lista("Trabajo")
    ids = {"lista": lista["id"]}
    datos = [
        ("Miércoles 18:00", "2026-11-25", "18:00"),
        ("Jueves 9:00", "2026-11-26", "09:00"),
        ("Viernes", "2026-11-27", None),
        ("Jueves todo el día", "2026-11-26", None),
        ("Sin fecha", None, None),
    ]
    for titulo, fecha, hora in datos:
        tarea = crear(cliente, lista["id"], titulo)
        if fecha:
            cambiar(cliente, tarea["id"], fecha=fecha, hora=hora)
        ids[titulo] = tarea["id"]
    return ids


ORDEN_MANUAL = ["Sin fecha", "Jueves todo el día", "Viernes", "Jueves 9:00", "Miércoles 18:00"]
ORDEN_FECHA = ["Miércoles 18:00", "Jueves 9:00", "Jueves todo el día", "Viernes", "Sin fecha"]


# --- Arrastrar tareas en orden manual ---


def test_una_lista_nueva_esta_en_orden_manual(crear_lista):
    assert crear_lista()["modo_orden"] == "manual"


@pytest.mark.parametrize(
    ("tarea", "despues_de", "esperado"),
    [
        ("C", None, ["C", "A", "B", "D"]),  # a la primera posición
        ("A", "C", ["B", "C", "A", "D"]),  # hacia abajo
        ("D", "A", ["A", "D", "B", "C"]),  # hacia arriba
        ("A", "D", ["B", "C", "D", "A"]),  # a la última posición
        ("B", "A", ["A", "B", "C", "D"]),  # donde ya estaba: no cambia nada
    ],
)
def test_arrastrar_una_tarea(cliente, abcd, tarea, despues_de, esperado):
    respuesta = reordenar(cliente, abcd[tarea], despues_de and abcd[despues_de])

    assert respuesta.status_code == 200
    # Al volver a pedirla (como al recargar la página), el orden se mantiene.
    assert pendientes(cliente, abcd["lista"]) == esperado


def test_arrastrar_responde_con_la_lista(cliente, abcd):
    respuesta = reordenar(cliente, abcd["A"], abcd["B"]).json()
    assert respuesta["id"] == abcd["lista"]
    assert respuesta["modo_orden"] == "manual"


def test_una_tarea_nueva_sigue_apareciendo_la_primera(cliente, abcd):
    reordenar(cliente, abcd["A"], abcd["D"])
    crear(cliente, abcd["lista"], "Nueva")
    assert pendientes(cliente, abcd["lista"]) == ["Nueva", "B", "C", "D", "A"]


def test_solo_cambian_las_tareas_cuyo_sitio_cambia(cliente, abcd):
    """Las que se quedan en su sitio conservan su versión. Así, si acabas de
    completar o mover otra tarea, su aviso de Deshacer sigue funcionando."""
    reordenar(cliente, abcd["A"], None)  # numera A, B, C, D como 0, 1, 2, 3
    antes = {t["titulo"]: t for t in tareas(cliente, abcd["lista"])}

    reordenar(cliente, abcd["D"], abcd["B"])  # A, B, D, C

    despues = {t["titulo"]: t for t in tareas(cliente, abcd["lista"])}
    assert pendientes(cliente, abcd["lista"]) == ["A", "B", "D", "C"]
    for titulo in ["A", "B"]:
        assert despues[titulo]["actualizada_en"] == antes[titulo]["actualizada_en"]
    for titulo in ["C", "D"]:
        assert despues[titulo]["actualizada_en"] != antes[titulo]["actualizada_en"]


def test_las_completadas_no_cuentan_al_arrastrar(cliente, abcd):
    """`despues_de` solo puede ser una tarea pendiente, y una completada no se
    arrastra (está en la sección Completadas, por orden de completado)."""
    cambiar(cliente, abcd["B"], completada=True)

    assert reordenar(cliente, abcd["A"], abcd["B"]).status_code == 422
    assert reordenar(cliente, abcd["B"], None).status_code == 422

    assert reordenar(cliente, abcd["A"], abcd["C"]).status_code == 200
    assert pendientes(cliente, abcd["lista"]) == ["C", "A", "D"]


def test_no_se_puede_poner_detras_de_si_misma(cliente, abcd):
    assert reordenar(cliente, abcd["A"], abcd["A"]).status_code == 422


def test_no_se_puede_poner_detras_de_una_tarea_de_otra_lista(cliente, abcd, crear_lista):
    otra = crear_lista("Otra")
    ajena = crear(cliente, otra["id"], "Ajena")

    assert reordenar(cliente, abcd["A"], ajena["id"]).status_code == 422
    assert reordenar(cliente, abcd["A"], str(uuid.uuid4())).status_code == 422
    assert pendientes(cliente, abcd["lista"]) == ["A", "B", "C", "D"]


def test_arrastrar_una_tarea_que_no_existe(cliente):
    assert reordenar(cliente, str(uuid.uuid4()), None).status_code == 404


def test_arrastrar_una_tarea_borrada(cliente, abcd):
    cliente.delete(f"/api/tasks/{abcd['A']}")
    assert reordenar(cliente, abcd["A"], None).status_code == 404


def test_despues_de_es_obligatorio(cliente, abcd):
    """Hay que enviarlo siempre, también como null: así no hay dudas."""
    respuesta = cliente.post(f"/api/tasks/{abcd['A']}/reorder", json={})
    assert respuesta.status_code == 422


# --- Subtareas ---


@pytest.fixture
def examen(cliente, crear_lista) -> dict[str, str]:
    """La tarea "Examen" con las subtareas Tema 1, Tema 2 y Tema 3, y otra
    tarea "Lectura" con la subtarea "Capítulo 1"."""
    lista = crear_lista("Universidad")
    ids = {"lista": lista["id"]}
    ids["Lectura"] = crear(cliente, lista["id"], "Lectura")["id"]
    ids["Capítulo 1"] = crear(cliente, lista["id"], "Capítulo 1", ids["Lectura"])["id"]
    ids["Examen"] = crear(cliente, lista["id"], "Examen")["id"]
    for titulo in ["Tema 1", "Tema 2", "Tema 3"]:
        ids[titulo] = crear(cliente, lista["id"], titulo, ids["Examen"])["id"]
    return ids


def test_arrastrar_una_subtarea_dentro_de_su_tarea(cliente, examen):
    respuesta = reordenar(cliente, examen["Tema 3"], None)

    assert respuesta.status_code == 200
    assert subtareas(cliente, examen["lista"], examen["Examen"]) == [
        "Tema 3",
        "Tema 1",
        "Tema 2",
    ]
    assert pendientes(cliente, examen["lista"]) == ["Examen", "Lectura"]


def test_una_subtarea_no_sale_de_su_tarea(cliente, examen):
    """Ni detrás de una subtarea de otra tarea, ni detrás de una tarea."""
    assert reordenar(cliente, examen["Tema 1"], examen["Capítulo 1"]).status_code == 422
    assert reordenar(cliente, examen["Tema 1"], examen["Lectura"]).status_code == 422
    # Y una tarea tampoco se coloca entre subtareas.
    assert reordenar(cliente, examen["Lectura"], examen["Tema 1"]).status_code == 422


def test_la_api_devuelve_cada_tarea_seguida_de_sus_subtareas(cliente, examen):
    titulos = [t["titulo"] for t in tareas(cliente, examen["lista"])]
    assert titulos == ["Examen", "Tema 1", "Tema 2", "Tema 3", "Lectura", "Capítulo 1"]


def test_las_subtareas_siguen_en_orden_manual_en_una_lista_por_fecha(cliente, examen):
    cambiar(cliente, examen["Tema 1"], fecha="2026-12-10")
    cambiar(cliente, examen["Tema 3"], fecha="2026-12-01")
    poner_modo(cliente, examen["lista"], "fecha")

    assert subtareas(cliente, examen["lista"], examen["Examen"]) == [
        "Tema 1",
        "Tema 2",
        "Tema 3",
    ]


def test_arrastrar_una_subtarea_no_cambia_el_modo_de_la_lista(cliente, examen):
    poner_modo(cliente, examen["lista"], "fecha")

    lista = reordenar(cliente, examen["Tema 2"], None).json()

    assert lista["modo_orden"] == "fecha"
    assert subtareas(cliente, examen["lista"], examen["Examen"]) == [
        "Tema 2",
        "Tema 1",
        "Tema 3",
    ]


# --- Orden por fecha ---


def test_orden_por_fecha(cliente, por_fechas):
    """Por día y hora; las de todo el día después de las que tienen hora;
    las que no tienen fecha, al final."""
    assert pendientes(cliente, por_fechas["lista"]) == ORDEN_MANUAL

    lista = poner_modo(cliente, por_fechas["lista"], "fecha")

    assert lista["modo_orden"] == "fecha"
    assert pendientes(cliente, por_fechas["lista"]) == ORDEN_FECHA


def test_si_empatan_por_fecha_decide_el_orden_manual(cliente, crear_lista):
    lista = crear_lista()
    for titulo in ["Tercera", "Segunda", "Primera"]:
        tarea = crear(cliente, lista["id"], titulo)
        cambiar(cliente, tarea["id"], fecha="2026-12-01", hora="10:00")
    poner_modo(cliente, lista["id"], "fecha")

    assert pendientes(cliente, lista["id"]) == ["Primera", "Segunda", "Tercera"]


def test_las_completadas_van_al_final_tambien_por_fecha(cliente, por_fechas):
    """Primero se completa Viernes y después Jueves 9:00: la más reciente,
    la primera de las completadas."""
    cambiar(cliente, por_fechas["Viernes"], completada=True)
    cambiar(cliente, por_fechas["Jueves 9:00"], completada=True)
    poner_modo(cliente, por_fechas["lista"], "fecha")

    titulos = [t["titulo"] for t in tareas(cliente, por_fechas["lista"])]
    assert titulos == [
        "Miércoles 18:00",
        "Jueves todo el día",
        "Sin fecha",
        "Jueves 9:00",
        "Viernes",
    ]


def test_volver_a_mi_orden_recupera_el_orden_manual(cliente, por_fechas):
    """Pasar a "por fecha" no borra el orden manual."""
    poner_modo(cliente, por_fechas["lista"], "fecha")
    poner_modo(cliente, por_fechas["lista"], "manual")

    assert pendientes(cliente, por_fechas["lista"]) == ORDEN_MANUAL


@pytest.mark.parametrize(
    "cuerpo",
    [{}, {"modo_orden": "alfabetico"}, {"modo_orden": None}, {"nombre": None}],
)
def test_cambiar_la_lista_con_datos_no_validos(cliente, crear_lista, cuerpo):
    lista = crear_lista("Trabajo")

    respuesta = cliente.patch(f"/api/lists/{lista['id']}", json=cuerpo)

    assert respuesta.status_code == 422
    guardada = cliente.get("/api/lists").json()[0]
    assert (guardada["nombre"], guardada["modo_orden"]) == ("Trabajo", "manual")


def test_cambiar_el_modo_no_cambia_el_nombre(cliente, crear_lista):
    lista = crear_lista("Trabajo")
    cambiada = poner_modo(cliente, lista["id"], "fecha")
    assert cambiada["nombre"] == "Trabajo"


# --- Arrastrar en una lista por fecha: pasa a orden manual ---


def test_arrastrar_en_una_lista_por_fecha_pasa_a_manual(cliente, por_fechas):
    """Parte del orden por fecha que se veía y solo mueve la tarea arrastrada."""
    antes = poner_modo(cliente, por_fechas["lista"], "fecha")

    # Sin fecha, justo debajo de Miércoles 18:00.
    respuesta = reordenar(cliente, por_fechas["Sin fecha"], por_fechas["Miércoles 18:00"])

    assert respuesta.status_code == 200
    lista = respuesta.json()
    assert lista["modo_orden"] == "manual"
    assert lista["actualizada_en"] != antes["actualizada_en"]
    assert pendientes(cliente, por_fechas["lista"]) == [
        "Miércoles 18:00",
        "Sin fecha",
        "Jueves 9:00",
        "Jueves todo el día",
        "Viernes",
    ]


def test_arrastrar_en_una_lista_manual_no_cambia_su_version(cliente, abcd):
    antes = cliente.get("/api/lists").json()[0]
    lista = reordenar(cliente, abcd["A"], abcd["B"]).json()
    assert lista["actualizada_en"] == antes["actualizada_en"]


# --- Deshacer "Cambiado a orden manual" ---


def deshacer_orden(cliente, lista_id: str, version: str, posiciones: dict[str, int]):
    cuerpo = {"accion": "orden_manual", "version": version, "posiciones": posiciones}
    return cliente.post(f"/api/lists/{lista_id}/undo", json=cuerpo)


@pytest.fixture
def arrastrada(cliente, por_fechas) -> dict:
    """La lista por fecha después de arrastrar "Sin fecha" a la primera posición.

    Devuelve lo que necesita el frontend para deshacer: la versión de la lista
    y las posiciones de antes. Y, para comparar, las tareas de antes.
    """
    poner_modo(cliente, por_fechas["lista"], "fecha")
    tareas_antes = tareas(cliente, por_fechas["lista"])
    lista = reordenar(cliente, por_fechas["Sin fecha"], None).json()
    return {
        "ids": por_fechas,
        "version": lista["actualizada_en"],
        "posiciones": {t["id"]: t["posicion"] for t in tareas_antes},
        "tareas_antes": tareas_antes,
    }


def test_deshacer_el_paso_a_orden_manual(cliente, arrastrada):
    """Vuelve a "por fecha" y todas las tareas quedan exactamente como antes.
    Si después eliges "Mi orden", vuelve tu orden manual de siempre."""
    lista_id = arrastrada["ids"]["lista"]

    respuesta = deshacer_orden(
        cliente, lista_id, arrastrada["version"], arrastrada["posiciones"]
    )

    assert respuesta.status_code == 200
    assert respuesta.json()["modo_orden"] == "fecha"
    assert [sin_version(t) for t in tareas(cliente, lista_id)] == [
        sin_version(t) for t in arrastrada["tareas_antes"]
    ]
    poner_modo(cliente, lista_id, "manual")
    assert pendientes(cliente, lista_id) == ORDEN_MANUAL


def test_no_se_deshace_dos_veces(cliente, arrastrada):
    lista_id = arrastrada["ids"]["lista"]
    deshacer_orden(cliente, lista_id, arrastrada["version"], arrastrada["posiciones"])

    respuesta = deshacer_orden(
        cliente, lista_id, arrastrada["version"], arrastrada["posiciones"]
    )
    assert respuesta.status_code == 409


def test_no_se_deshace_con_otra_version(cliente, arrastrada, por_fechas):
    respuesta = deshacer_orden(
        cliente, por_fechas["lista"], "2026-01-01T10:00:00Z", arrastrada["posiciones"]
    )
    assert respuesta.status_code == 409


@pytest.mark.parametrize(
    "cambio",
    ["renombrar la lista", "cambiar una tarea", "tarea nueva", "borrar una tarea",
     "arrastrar otra vez"],
)
def test_no_se_deshace_si_algo_ha_cambiado_despues(cliente, arrastrada, cambio):
    """Si la lista o cualquiera de sus tareas ha cambiado: 409 y nada cambia."""
    ids = arrastrada["ids"]
    match cambio:
        case "renombrar la lista":
            cliente.patch(f"/api/lists/{ids['lista']}", json={"nombre": "Oficina"})
        case "cambiar una tarea":
            cambiar(cliente, ids["Viernes"], titulo="Viernes por la tarde")
        case "tarea nueva":
            crear(cliente, ids["lista"], "Nueva")
        case "borrar una tarea":
            cliente.delete(f"/api/tasks/{ids['Viernes']}")
        case "arrastrar otra vez":
            reordenar(cliente, ids["Viernes"], None)
    antes = tareas(cliente, ids["lista"])

    respuesta = deshacer_orden(
        cliente, ids["lista"], arrastrada["version"], arrastrada["posiciones"]
    )

    assert respuesta.status_code == 409
    assert tareas(cliente, ids["lista"]) == antes
    assert cliente.get("/api/lists").json()[0]["modo_orden"] == "manual"


def test_no_se_deshace_si_una_tarea_ya_no_esta_en_la_lista(cliente, arrastrada, crear_lista):
    ids = arrastrada["ids"]
    otra = crear_lista("Otra")
    cliente.post(f"/api/tasks/{ids['Viernes']}/move", json={"lista_id": otra["id"]})

    respuesta = deshacer_orden(
        cliente, ids["lista"], arrastrada["version"], arrastrada["posiciones"]
    )
    assert respuesta.status_code == 409


def test_no_se_deshace_si_la_lista_se_ha_borrado(cliente, arrastrada):
    lista_id = arrastrada["ids"]["lista"]
    cliente.delete(f"/api/lists/{lista_id}")

    respuesta = deshacer_orden(
        cliente, lista_id, arrastrada["version"], arrastrada["posiciones"]
    )
    assert respuesta.status_code == 409


def test_deshacer_el_orden_de_una_lista_que_no_existe(cliente):
    respuesta = deshacer_orden(cliente, str(uuid.uuid4()), "2026-11-28T10:00:00Z", {})
    assert respuesta.status_code == 404


def test_deshacer_el_orden_sin_posiciones(cliente, arrastrada):
    """Con "accion": "orden_manual", Pydantic exige las posiciones."""
    cuerpo = {"accion": "orden_manual", "version": arrastrada["version"]}
    respuesta = cliente.post(f"/api/lists/{arrastrada['ids']['lista']}/undo", json=cuerpo)
    assert respuesta.status_code == 422


# --- Arrastrar listas ---


def reordenar_lista(cliente, lista_id: str, despues_de: str | None):
    return cliente.post(f"/api/lists/{lista_id}/reorder", json={"despues_de": despues_de})


@pytest.fixture
def listas(crear_lista) -> dict[str, str]:
    """Las listas Trabajo, Casa y Universidad, de izquierda a derecha."""
    return {nombre: crear_lista(nombre)["id"] for nombre in ["Trabajo", "Casa", "Universidad"]}


def nombres(cliente) -> list[str]:
    return [lista["nombre"] for lista in cliente.get("/api/lists").json()]


@pytest.mark.parametrize(
    ("lista", "despues_de", "esperado"),
    [
        ("Universidad", None, ["Universidad", "Trabajo", "Casa"]),  # a la izquierda del todo
        ("Trabajo", "Universidad", ["Casa", "Universidad", "Trabajo"]),  # a la derecha del todo
        ("Trabajo", "Casa", ["Casa", "Trabajo", "Universidad"]),  # un paso a la derecha
    ],
)
def test_arrastrar_una_lista(cliente, listas, lista, despues_de, esperado):
    respuesta = reordenar_lista(cliente, listas[lista], despues_de and listas[despues_de])

    assert respuesta.status_code == 200
    assert respuesta.json()["id"] == listas[lista]
    assert nombres(cliente) == esperado


def test_una_lista_nueva_sigue_apareciendo_a_la_derecha(cliente, listas, crear_lista):
    reordenar_lista(cliente, listas["Universidad"], None)
    crear_lista("Compras")
    assert nombres(cliente) == ["Universidad", "Trabajo", "Casa", "Compras"]


def test_no_se_puede_poner_una_lista_detras_de_una_borrada(cliente, listas):
    cliente.delete(f"/api/lists/{listas['Casa']}")

    respuesta = reordenar_lista(cliente, listas["Trabajo"], listas["Casa"])

    assert respuesta.status_code == 422
    assert nombres(cliente) == ["Trabajo", "Universidad"]


def test_no_se_puede_poner_una_lista_detras_de_si_misma(cliente, listas):
    assert reordenar_lista(cliente, listas["Casa"], listas["Casa"]).status_code == 422


def test_arrastrar_una_lista_que_no_existe(cliente):
    assert reordenar_lista(cliente, str(uuid.uuid4()), None).status_code == 404


def test_arrastrar_sin_sesion(cliente_sin_sesion):
    id_cualquiera = uuid.uuid4()
    cuerpo = {"despues_de": None}
    assert cliente_sin_sesion.post(
        f"/api/tasks/{id_cualquiera}/reorder", json=cuerpo
    ).status_code == 401
    assert cliente_sin_sesion.post(
        f"/api/lists/{id_cualquiera}/reorder", json=cuerpo
    ).status_code == 401
