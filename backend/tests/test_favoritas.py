"""Pruebas de la vista Favoritas (fase 9): GET /api/tasks/favorites."""


def favorita(cliente, tarea_id: str, marcada: bool = True):
    respuesta = cliente.patch(f"/api/tasks/{tarea_id}", json={"favorita": marcada})
    assert respuesta.status_code == 200
    return respuesta.json()


def completar(cliente, tarea_id: str):
    respuesta = cliente.patch(f"/api/tasks/{tarea_id}", json={"completada": True})
    assert respuesta.status_code == 200


def favoritas(cliente) -> list[dict]:
    respuesta = cliente.get("/api/tasks/favorites")
    assert respuesta.status_code == 200
    return respuesta.json()


def titulos(cliente) -> list[str]:
    return [tarea["titulo"] for tarea in favoritas(cliente)]


def test_sin_favoritas_la_vista_esta_vacia(cliente, crear_lista, crear_tarea):
    crear_tarea(crear_lista()["id"], "Sin estrella")

    assert favoritas(cliente) == []


def test_reune_las_favoritas_de_todas_las_listas(cliente, crear_lista, crear_tarea):
    universidad = crear_lista("Universidad")
    trabajo = crear_lista("Trabajo")
    examen = crear_tarea(universidad["id"], "Preparar el examen")
    propuesta = crear_tarea(trabajo["id"], "Revisar la propuesta")
    crear_tarea(trabajo["id"], "Sin estrella")

    favorita(cliente, examen["id"])
    favorita(cliente, propuesta["id"])

    assert sorted(titulos(cliente)) == ["Preparar el examen", "Revisar la propuesta"]


def test_la_marcada_mas_recientemente_va_primero(cliente, crear_lista, crear_tarea):
    """Spec, Orden: "Favoritas: por el momento en que se marcaron, de la más
    reciente a la más antigua". No importa en qué lista estén."""
    universidad = crear_lista("Universidad")
    trabajo = crear_lista("Trabajo")
    primera = crear_tarea(universidad["id"], "Primera")
    segunda = crear_tarea(trabajo["id"], "Segunda")
    tercera = crear_tarea(universidad["id"], "Tercera")

    for tarea in (primera, segunda, tercera):
        favorita(cliente, tarea["id"])

    assert titulos(cliente) == ["Tercera", "Segunda", "Primera"]


def test_volver_a_marcarla_la_sube_arriba(cliente, crear_lista, crear_tarea):
    lista = crear_lista()
    primera = crear_tarea(lista["id"], "Primera")
    segunda = crear_tarea(lista["id"], "Segunda")
    favorita(cliente, primera["id"])
    favorita(cliente, segunda["id"])

    favorita(cliente, primera["id"], False)
    favorita(cliente, primera["id"])

    assert titulos(cliente) == ["Primera", "Segunda"]


def test_incluye_las_de_una_lista_oculta(cliente, crear_lista, crear_tarea):
    """Spec, apartado 2: una lista oculta "sigue en el panel izquierdo, y sus
    favoritas siguen en Favoritas"."""
    compras = crear_lista("Compras")
    leche = crear_tarea(compras["id"], "Comprar leche")
    favorita(cliente, leche["id"])

    cliente.patch(f"/api/lists/{compras['id']}", json={"visible": False})

    assert titulos(cliente) == ["Comprar leche"]


def test_las_completadas_van_despues_de_las_pendientes(cliente, crear_lista, crear_tarea):
    lista = crear_lista()
    hecha = crear_tarea(lista["id"], "Hecha")
    pendiente = crear_tarea(lista["id"], "Pendiente")
    # "Hecha" es la marcada más recientemente, pero está completada.
    favorita(cliente, pendiente["id"])
    favorita(cliente, hecha["id"])
    completar(cliente, hecha["id"])

    resultado = favoritas(cliente)

    assert [(t["titulo"], t["completada"]) for t in resultado] == [
        ("Pendiente", False),
        ("Hecha", True),
    ]


def test_lo_borrado_no_sale(cliente, crear_lista, crear_tarea):
    """Ni una tarea borrada ni las tareas de una lista borrada."""
    casa = crear_lista("Casa")
    trabajo = crear_lista("Trabajo")
    borrada = crear_tarea(casa["id"], "Tarea borrada")
    de_lista_borrada = crear_tarea(trabajo["id"], "De una lista borrada")
    queda = crear_tarea(casa["id"], "Queda")
    for tarea in (borrada, de_lista_borrada, queda):
        favorita(cliente, tarea["id"])

    cliente.delete(f"/api/tasks/{borrada['id']}")
    cliente.delete(f"/api/lists/{trabajo['id']}")

    assert titulos(cliente) == ["Queda"]


def test_cada_tarea_trae_el_titulo_de_su_tarea_padre(cliente, crear_lista, crear_tarea):
    """Para que una subtarea favorita pueda mostrar "de: Preparar examen"."""
    lista = crear_lista()
    padre = crear_tarea(lista["id"], "Preparar examen")
    subtarea = cliente.post(
        "/api/tasks",
        json={
            "lista_id": lista["id"],
            "titulo": "Repasar el tema 3",
            "tarea_padre_id": padre["id"],
        },
    ).json()
    favorita(cliente, padre["id"])
    favorita(cliente, subtarea["id"])

    resultado = {t["titulo"]: t for t in favoritas(cliente)}

    assert resultado["Repasar el tema 3"]["padre_titulo"] == "Preparar examen"
    assert resultado["Repasar el tema 3"]["tarea_padre_id"] == padre["id"]
    assert resultado["Preparar examen"]["padre_titulo"] is None


def test_trae_los_mismos_datos_que_una_tarea(cliente, crear_lista, crear_tarea):
    """El frontend la pinta con la misma fila que en las columnas."""
    lista = crear_lista()
    tarea = favorita(cliente, crear_tarea(lista["id"], "Pagar el alquiler")["id"])

    [encontrada] = favoritas(cliente)

    assert encontrada == {**tarea, "padre_titulo": None}


def test_sin_sesion_no_se_ven_las_favoritas(cliente_sin_sesion):
    assert cliente_sin_sesion.get("/api/tasks/favorites").status_code == 401
