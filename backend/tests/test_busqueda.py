"""Pruebas de la búsqueda (fase 9): GET /api/tasks/search?q=..."""

import pytest

from app.servicios import vistas
from app.servicios.vistas import escapar_like


def buscar(cliente, texto: str) -> list[dict]:
    # `params`: el cliente lo convierte en "?q=..." y escapa lo que haga falta
    # (espacios, tildes, %...), como hace el navegador.
    respuesta = cliente.get("/api/tasks/search", params={"q": texto})
    assert respuesta.status_code == 200
    return respuesta.json()


def titulos(cliente, texto: str) -> list[str]:
    return [tarea["titulo"] for tarea in buscar(cliente, texto)]


def completar(cliente, tarea_id: str):
    respuesta = cliente.patch(f"/api/tasks/{tarea_id}", json={"completada": True})
    assert respuesta.status_code == 200


def crear_subtarea(cliente, lista_id: str, padre_id: str, titulo: str) -> dict:
    respuesta = cliente.post(
        "/api/tasks",
        json={"lista_id": lista_id, "titulo": titulo, "tarea_padre_id": padre_id},
    )
    assert respuesta.status_code == 201
    return respuesta.json()


# --- Qué encuentra ---


def test_encuentra_las_tareas_que_contienen_el_texto(cliente, crear_lista, crear_tarea):
    lista = crear_lista()
    crear_tarea(lista["id"], "Preparar el examen de Redes")
    crear_tarea(lista["id"], "Comprar pan")

    assert titulos(cliente, "examen") == ["Preparar el examen de Redes"]


def test_busca_en_todas_las_listas(cliente, crear_lista, crear_tarea):
    """Spec: "Busca por título en todas las listas". Cada resultado trae su
    lista (`lista_id`), para que la pantalla diga de cuál es."""
    universidad = crear_lista("Universidad")
    trabajo = crear_lista("Trabajo")
    crear_tarea(universidad["id"], "Informe de prácticas")
    crear_tarea(trabajo["id"], "Enviar el informe mensual")

    resultado = buscar(cliente, "informe")

    assert [(t["titulo"], t["lista_id"]) for t in resultado] == [
        ("Informe de prácticas", universidad["id"]),
        ("Enviar el informe mensual", trabajo["id"]),
    ]


def test_no_distingue_mayusculas(cliente, crear_lista, crear_tarea):
    crear_tarea(crear_lista()["id"], "Reunión de EQUIPO")

    assert titulos(cliente, "equipo") == ["Reunión de EQUIPO"]
    assert titulos(cliente, "REUNIÓN") == ["Reunión de EQUIPO"]


@pytest.mark.parametrize("texto", ["etica", "Ética", "ÉTICA", "étíca"])
def test_no_distingue_tildes(cliente, crear_lista, crear_tarea, texto):
    """Con la extensión unaccent (migración 0007), en los dos sentidos."""
    crear_tarea(crear_lista()["id"], "Leer el artículo para Ética")

    assert titulos(cliente, texto) == ["Leer el artículo para Ética"]


def test_los_comodines_se_buscan_como_letras(cliente, crear_lista, crear_tarea):
    """En SQL, % es "cualquier texto" y _ "cualquier letra". Aquí no."""
    lista = crear_lista()
    crear_tarea(lista["id"], "Descuento del 100%")
    crear_tarea(lista["id"], "Pagar 1000 euros")
    crear_tarea(lista["id"], "Renombrar mi_archivo")
    crear_tarea(lista["id"], "Abrir mi carpeta")

    assert titulos(cliente, "100%") == ["Descuento del 100%"]
    assert titulos(cliente, "mi_") == ["Renombrar mi_archivo"]
    assert titulos(cliente, "%") == ["Descuento del 100%"]


@pytest.mark.parametrize(
    ("texto", "escapado"),
    [
        ("examen", "examen"),
        ("100%", "100\\%"),
        ("mi_archivo", "mi\\_archivo"),
        ("a\\b", "a\\\\b"),  # la propia barra también
    ],
)
def test_escapar_like(texto, escapado):
    assert escapar_like(texto) == escapado


def test_los_espacios_de_los_lados_no_cuentan(cliente, crear_lista, crear_tarea):
    crear_tarea(crear_lista()["id"], "Comprar pan")

    assert titulos(cliente, "  pan  ") == ["Comprar pan"]


def test_sin_resultados(cliente, crear_lista, crear_tarea):
    crear_tarea(crear_lista()["id"], "Comprar pan")

    assert buscar(cliente, "xyz") == []


def test_busca_en_las_listas_ocultas_y_en_las_completadas(
    cliente, crear_lista, crear_tarea
):
    """Spec: "también en las ocultas y en las completadas"."""
    compras = crear_lista("Compras")
    leche = crear_tarea(compras["id"], "Comprar leche")
    crear_tarea(compras["id"], "Comprar pan")
    completar(cliente, leche["id"])
    cliente.patch(f"/api/lists/{compras['id']}", json={"visible": False})

    assert sorted(titulos(cliente, "comprar")) == ["Comprar leche", "Comprar pan"]


def test_lo_borrado_no_sale(cliente, crear_lista, crear_tarea):
    casa = crear_lista("Casa")
    trabajo = crear_lista("Trabajo")
    borrada = crear_tarea(casa["id"], "Llamar al fontanero")
    crear_tarea(trabajo["id"], "Llamar al cliente")
    crear_tarea(casa["id"], "Llamar a mamá")

    cliente.delete(f"/api/tasks/{borrada['id']}")
    cliente.delete(f"/api/lists/{trabajo['id']}")

    assert titulos(cliente, "llamar") == ["Llamar a mamá"]


def test_una_subtarea_trae_el_titulo_de_su_tarea_padre(
    cliente, crear_lista, crear_tarea
):
    lista = crear_lista()
    padre = crear_tarea(lista["id"], "Preparar examen")
    crear_subtarea(cliente, lista["id"], padre["id"], "Repasar el tema 3")

    [subtarea] = buscar(cliente, "repasar")

    assert subtarea["padre_titulo"] == "Preparar examen"
    assert subtarea["tarea_padre_id"] == padre["id"]


# --- En qué orden ---


def test_pendientes_primero_y_despues_completadas_la_mas_reciente_antes(
    cliente, crear_lista, crear_tarea
):
    lista = crear_lista()
    antigua = crear_tarea(lista["id"], "Nota antigua")
    crear_tarea(lista["id"], "Nota pendiente")
    reciente = crear_tarea(lista["id"], "Nota reciente")
    completar(cliente, antigua["id"])
    completar(cliente, reciente["id"])

    assert titulos(cliente, "nota") == ["Nota pendiente", "Nota reciente", "Nota antigua"]


def test_las_pendientes_van_en_el_orden_de_las_listas(cliente, crear_lista, crear_tarea):
    """Como en el panel izquierdo: si arrastras una lista, cambia el orden."""
    universidad = crear_lista("Universidad")
    trabajo = crear_lista("Trabajo")
    crear_tarea(universidad["id"], "Repaso de Universidad")
    crear_tarea(trabajo["id"], "Repaso de Trabajo")

    assert titulos(cliente, "repaso") == ["Repaso de Universidad", "Repaso de Trabajo"]

    # Trabajo pasa a ser la primera columna.
    cliente.post(f"/api/lists/{trabajo['id']}/reorder", json={"despues_de": None})

    assert titulos(cliente, "repaso") == ["Repaso de Trabajo", "Repaso de Universidad"]


def test_dentro_de_una_lista_van_como_en_su_columna(cliente, crear_lista, crear_tarea):
    """Orden manual (la nueva primero), y cada tarea seguida de sus subtareas."""
    lista = crear_lista()
    vieja = crear_tarea(lista["id"], "Examen de Redes")
    crear_tarea(lista["id"], "Examen de Ética")
    crear_subtarea(cliente, lista["id"], vieja["id"], "Repasar examen anterior")

    assert titulos(cliente, "examen") == [
        "Examen de Ética",
        "Examen de Redes",
        "Repasar examen anterior",
    ]

    # Con la lista por fecha, primero la que tiene fecha.
    cliente.patch(f"/api/tasks/{vieja['id']}", json={"fecha": "2026-12-01"})
    cliente.patch(f"/api/lists/{lista['id']}", json={"modo_orden": "fecha"})

    assert titulos(cliente, "examen") == [
        "Examen de Redes",
        "Repasar examen anterior",
        "Examen de Ética",
    ]


def test_como_mucho_un_maximo_de_resultados(
    cliente, crear_lista, crear_tarea, monkeypatch
):
    """Si hay más, sobran antes las completadas más antiguas.

    `monkeypatch` cambia el máximo solo durante esta prueba (3 en vez de 100),
    para no tener que crear 101 tareas.
    """
    monkeypatch.setattr(vistas, "MAXIMO_RESULTADOS", 3)
    lista = crear_lista()
    antigua = crear_tarea(lista["id"], "Tarea antigua")
    reciente = crear_tarea(lista["id"], "Tarea reciente")
    crear_tarea(lista["id"], "Tarea pendiente 1")
    crear_tarea(lista["id"], "Tarea pendiente 2")
    completar(cliente, antigua["id"])
    completar(cliente, reciente["id"])

    assert titulos(cliente, "tarea") == [
        "Tarea pendiente 2",
        "Tarea pendiente 1",
        "Tarea reciente",
    ]


# --- Peticiones no válidas ---


@pytest.mark.parametrize("texto", ["", "   "])
def test_buscar_nada_no_vale(cliente, texto):
    respuesta = cliente.get("/api/tasks/search", params={"q": texto})

    assert respuesta.status_code == 422


def test_sin_texto_no_vale(cliente):
    assert cliente.get("/api/tasks/search").status_code == 422


def test_un_texto_demasiado_largo_no_vale(cliente):
    respuesta = cliente.get("/api/tasks/search", params={"q": "a" * 501})

    assert respuesta.status_code == 422


def test_sin_sesion_no_se_puede_buscar(cliente_sin_sesion):
    respuesta = cliente_sin_sesion.get("/api/tasks/search", params={"q": "pan"})

    assert respuesta.status_code == 401
