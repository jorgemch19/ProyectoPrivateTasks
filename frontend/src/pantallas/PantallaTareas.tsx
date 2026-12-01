// Pantalla principal: el panel izquierdo (fase 8) y, a su derecha, las listas
// VISIBLES como columnas, una al lado de otra. Si no caben, se desplazan en
// horizontal (spec, apartado 3). Las ocultas solo están en el panel.
// Arriba, como en el boceto: "Tareas" y "Viernes, 30 de octubre · 2 tareas
// para hoy". Sin ninguna lista, el mensaje de primera vez (PrimeraVez).
// Las columnas se reordenan arrastrándolas a izquierda y derecha (fase 7C).
//
// Fase 9: según la dirección (utilidades/navegacion.ts), en lugar de las
// columnas se ve la vista Favoritas. El panel izquierdo sigue igual.
// 9D: con algo escrito en el buscador (arriba a la derecha), en la misma
// pantalla solo se ven las tareas que lo contienen: en Tareas, las columnas;
// en Favoritas, las favoritas. Con la X o Escape se ven todas otra vez.
// Fase 10: con #calendario, el calendario del mes o de la semana
// (componentes/VistaCalendario.tsx), con ‹ Hoy › y Mes | Semana en la
// cabecera.
// Fase 12: con #ajustes, los ajustes (componentes/VistaAjustes.tsx). Ahí no
// hay tareas que buscar, así que la cabecera no tiene buscador.
// Fase 14A: en el móvil (utilidades/pantalla.ts), una lista cada vez: las
// columnas se deslizan de lado (scroll-snap, en estilos.css), la cabecera es
// la del boceto del móvil (CabeceraMovil) y el panel es un menú que se abre
// con ☰. La pantalla sabe qué columna se ve para ponerla en la cabecera.
import { DndContext, type DragEndEvent } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useBorrarLista, useListas, type Lista } from "../api/listas";
import { useReordenarLista } from "../api/orden";
import { useTareasDeListas } from "../api/tareas";
import { useFavoritas } from "../api/vistas";
import { AvisoSinConexion } from "../componentes/AvisoSinConexion";
import { Buscador } from "../componentes/Buscador";
import { CabeceraMovil } from "../componentes/CabeceraMovil";
import { Columna } from "../componentes/Columna";
import { IconoLista } from "../componentes/IconoLista";
import { PanelIzquierdo } from "../componentes/PanelIzquierdo";
import { PrimeraVez } from "../componentes/PrimeraVez";
import { VistaAjustes } from "../componentes/VistaAjustes";
import {
  BotonesCalendario,
  CALENDARIO_INICIAL,
  TituloCalendario,
  VistaCalendario,
} from "../componentes/VistaCalendario";
import { VistaFavoritas } from "../componentes/VistaFavoritas";
import {
  masCercana,
  soloHorizontal,
  useAccesibilidadArrastre,
  useSensoresArrastre,
} from "../utilidades/arrastre";
import { contarParaHoy, textoHoy } from "../utilidades/fechas";
import { prefiereMenosMovimiento } from "../utilidades/movimiento";
import { irA, useVista } from "../utilidades/navegacion";
import { columnaActual, useEsMovil } from "../utilidades/pantalla";
import { colocarDespues, reordenar } from "../utilidades/reordenar";
import { useAhora } from "../utilidades/reloj";

export function PantallaTareas() {
  const { t } = useTranslation();
  const listas = useListas();
  // Borrar una lista se hace aquí y no en su columna: la columna desaparece,
  // y lo que hace falta para deshacerlo tiene que seguir en pantalla.
  const borrar = useBorrarLista();
  const reordenarLista = useReordenarLista();
  const vista = useVista();
  // Fase 14D: las favoritas se piden siempre, aunque en el móvil el panel
  // (que las cuenta) esté cerrado. Así entran en la copia del aparato y, sin
  // conexión, también se ven. Es la misma consulta que la del panel y la de
  // la vista Favoritas: no hay peticiones de más.
  useFavoritas();

  // Lo escrito en el buscador. Va con la pantalla en la que lo escribiste:
  // si cambias de pantalla (o pulsas Atrás), la búsqueda se borra sola, sin
  // necesidad de un efecto, porque ya no es "de" la pantalla actual.
  const [busqueda, setBusqueda] = useState({ vista, texto: "" });
  const texto = busqueda.vista === vista ? busqueda.texto : "";
  // Lo que se busca, sin espacios a los lados. Se filtra en el navegador,
  // al instante: no hace falta esperar a que dejes de teclear.
  const buscado = texto.trim();

  function buscar(nuevo: string) {
    setBusqueda({ vista, texto: nuevo });
  }

  // Fase 10: qué se ve en el calendario (Mes o Semana, y cuál). Va aquí
  // porque lo usan la cabecera y la rejilla (ver componentes/
  // VistaCalendario.tsx). Si sales del calendario y vuelves, sigue igual;
  // al recargar, vuelve al mes de hoy.
  const [calendario, setCalendario] = useState(CALENDARIO_INICIAL);

  // Fase 14A: el móvil.
  const esMovil = useEsMovil();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const botonMenu = useRef<HTMLButtonElement>(null);
  // La fila de columnas, para saber cuánto se ha deslizado y desplazarla.
  const filaColumnas = useRef<HTMLElement>(null);
  // Qué columna se ve (desde 0), y a cuál hay que ir en cuanto se pueda.
  const [columnaVista, setColumnaVista] = useState(0);
  const [irAPendiente, setIrAPendiente] = useState<number | null>(null);

  const todas = listas.data ?? [];
  const visibles = todas.filter((lista) => lista.visible);
  const ids = visibles.map((lista) => lista.id);
  const sensores = useSensoresArrastre();
  const accesibilidad = useAccesibilidadArrastre(
    (id) => todas.find((lista) => lista.id === id)?.nombre ?? "",
  );
  // Si se oculta o se borra la última lista, la vista pasa a la que quede.
  const actual = Math.min(columnaVista, Math.max(visibles.length - 1, 0));

  /** Cierra el menú del móvil; el foco vuelve a ☰, donde estaba. */
  function cerrarMenu() {
    setMenuAbierto(false);
    botonMenu.current?.focus();
  }

  /** Al deslizar la fila de columnas: ¿cuál se ve ahora? */
  function alDesplazar() {
    const fila = filaColumnas.current;
    if (!fila) {
      return;
    }
    const columnas = fila.querySelectorAll<HTMLElement>(":scope > .columna");
    // Lo que mide un paso: de una columna a la siguiente (con la separación).
    const paso = columnas.length > 1 ? columnas[1].offsetLeft - columnas[0].offsetLeft : 0;
    setColumnaVista(columnaActual(fila.scrollLeft, paso, columnas.length));
  }

  /** Lleva a una columna (un punto de la cabecera o una lista del menú). */
  function irAColumna(indice: number) {
    if (indice < 0) {
      return;
    }
    setColumnaVista(indice);
    setIrAPendiente(indice);
    if (vista !== "tareas") {
      irA("tareas");
    }
  }

  // Se desplaza cuando las columnas ya están en pantalla: si venías de otra
  // pantalla (Favoritas, el calendario...), no lo están hasta este momento.
  useEffect(() => {
    if (irAPendiente === null || vista !== "tareas") {
      return;
    }
    const columna = filaColumnas.current?.querySelectorAll<HTMLElement>(":scope > .columna")[
      irAPendiente
    ];
    // scrollIntoView no existe en el navegador de las pruebas (jsdom).
    columna?.scrollIntoView?.({
      behavior: prefiereMenosMovimiento() ? "auto" : "smooth",
      inline: "start",
      block: "nearest",
    });
    setIrAPendiente(null);
  }, [irAPendiente, vista]);

  /**
   * Al soltar una columna: si ha cambiado de sitio, se guarda (optimista).
   * Solo se arrastra entre las visibles, pero el nuevo orden se calcula con
   * TODAS (colocarDespues), como en el backend: si no, las ocultas se
   * desordenarían en el panel hasta que respondiera el servidor.
   */
  function alSoltar({ active, over }: DragEndEvent) {
    const lista = todas.find((otra) => otra.id === active.id);
    const resultado = over && reordenar(ids, String(active.id), String(over.id));
    if (lista && resultado) {
      const orden = colocarDespues(
        todas.map((otra) => otra.id),
        lista.id,
        resultado.despuesDe,
      );
      reordenarLista.mutate({ lista, orden, despuesDe: resultado.despuesDe });
    }
  }

  // Mientras llegan las listas, o si no se han podido cargar. Lo comparten
  // las dos pantallas: Favoritas también necesita las listas (para la
  // etiqueta de cada tarea).
  const estadoListas = (
    <>
      {/* Sin conexión y sin copia, la petición queda "en pausa" (14D). */}
      {listas.isPending && (
        <p className="mensaje">
          {listas.fetchStatus === "paused" ? t("conexion.sinCopia") : t("app.cargando")}
        </p>
      )}

      {/* Con las listas de la copia, el aviso «Sin conexión» ya lo dice. */}
      {listas.isError && !listas.data && (
        <p className="mensaje">
          {t("errores.cargar")}{" "}
          <button type="button" onClick={() => listas.refetch()}>
            {t("errores.reintentar")}
          </button>
        </p>
      )}
    </>
  );

  // Qué se ve debajo de la cabecera: Favoritas, el calendario o las columnas.
  let titulo: ReactNode;
  let subtitulo: ReactNode = null;
  // Botones de la cabecera, a la izquierda del buscador (los del calendario).
  let acciones: ReactNode = null;
  let contenido: ReactNode;

  if (vista === "ajustes") {
    titulo = t("ajustes.titulo");
    subtitulo = <p className="cabecera__subtitulo">{t("ajustes.subtitulo")}</p>;
    contenido = (
      <main className="vistas">
        <VistaAjustes />
      </main>
    );
  } else if (vista === "calendario") {
    titulo = <TituloCalendario estado={calendario} />;
    acciones = <BotonesCalendario estado={calendario} onCambiar={setCalendario} />;
    contenido = (
      <main className="calendario">
        {estadoListas}
        {listas.data && (
          <VistaCalendario
            estado={calendario}
            onCambiar={setCalendario}
            listas={todas}
            buscado={buscado}
          />
        )}
      </main>
    );
  } else if (vista === "favoritas") {
    titulo = t("panel.favoritas");
    subtitulo = <p className="cabecera__subtitulo">{t("favoritas.subtitulo")}</p>;
    contenido = (
      <main className="vistas">
        {estadoListas}
        {listas.data && <VistaFavoritas listas={todas} buscado={buscado} />}
      </main>
    );
  } else {
    titulo = t("panel.tareas");
    subtitulo = <Subtitulo visibles={visibles} />;
    contenido = (
      <main className="columnas" ref={filaColumnas} onScroll={esMovil ? alDesplazar : undefined}>
        {estadoListas}

        {listas.data?.length === 0 && <PrimeraVez />}

        {todas.length > 0 && visibles.length === 0 && (
          <p className="mensaje">{t("listas.todasOcultas")}</p>
        )}

        {/* La zona de arrastre de las columnas, solo en horizontal. Si
            llevas una al borde, la fila de columnas se desplaza sola. */}
        <DndContext
          sensors={sensores}
          collisionDetection={masCercana}
          modifiers={[soloHorizontal]}
          onDragEnd={alSoltar}
          accessibility={accesibilidad}
        >
          <SortableContext items={ids} strategy={horizontalListSortingStrategy}>
            {visibles.map((lista) => (
              <Columna
                key={lista.id}
                lista={lista}
                listas={todas}
                onEliminar={() => borrar.mutate(lista)}
                buscado={buscado}
              />
            ))}
          </SortableContext>
        </DndContext>
      </main>
    );
  }

  // En el móvil, en Tareas, el título es la lista que se ve (como en el boceto).
  const listaVista = visibles[actual];
  const tituloMovil =
    vista === "tareas" && listaVista ? (
      <>
        <IconoLista icono={listaVista.icono} color={listaVista.color} tamano="pequeno" />
        <span className="cabecera-movil__nombre">{listaVista.nombre}</span>
      </>
    ) : (
      titulo
    );

  return (
    <div className="app">
      {/* Al pulsar una pantalla en el panel, se borra la búsqueda: así,
          "Tareas" te lleva a las columnas aunque ya estuvieras en Tareas.
          En el móvil, el panel solo existe mientras el menú está abierto. */}
      {!esMovil && <PanelIzquierdo listas={todas} onPantalla={() => buscar("")} />}
      {esMovil && menuAbierto && (
        <PanelIzquierdo
          listas={todas}
          onPantalla={() => buscar("")}
          onCerrarMenu={cerrarMenu}
          onIrALista={(lista) => irAColumna(visibles.indexOf(lista))}
        />
      )}

      <div className="pantalla">
        {/* Fase 14D: «Sin conexión · Solo puedes ver tus tareas». */}
        <AvisoSinConexion />
        {/* La cabecera es la misma en todas las pantallas: solo cambian sus
            textos y, en el calendario, los botones ‹ Hoy ›. Así el buscador
            está siempre en el mismo sitio y no se vuelve a crear. En el
            móvil, la del boceto; key={vista}: al cambiar de pantalla, la lupa
            vuelve a estar cerrada. */}
        {esMovil ? (
          <CabeceraMovil
            key={vista}
            titulo={tituloMovil}
            onAbrirMenu={() => setMenuAbierto(true)}
            refMenu={botonMenu}
            busqueda={vista !== "ajustes" ? { texto, onCambiar: buscar } : undefined}
            puntos={
              vista === "tareas" ? { listas: visibles, actual, onIr: irAColumna } : undefined
            }
            acciones={acciones}
          />
        ) : (
          <header className="cabecera">
            <div>
              <h1 className="cabecera__titulo">{titulo}</h1>
              {subtitulo}
            </div>
            <div className="cabecera__acciones">
              {acciones}
              {vista !== "ajustes" && <Buscador texto={texto} onCambiar={buscar} />}
            </div>
          </header>
        )}

        {contenido}
      </div>
    </div>
  );
}

/**
 * "Viernes, 30 de octubre · 2 tareas para hoy". Cuenta las tareas de las
 * listas visibles, las mismas que se ven en las columnas (useTareasDeListas
 * comparte la caché con ellas, así que no hay más peticiones).
 */
function Subtitulo({ visibles }: { visibles: Lista[] }) {
  const { t } = useTranslation();
  // El reloj de la app: a medianoche, la cabecera pasa sola al día siguiente.
  const { hoy } = useAhora();
  const paraHoy = contarParaHoy(useTareasDeListas(visibles), hoy);

  return (
    <p className="cabecera__subtitulo">
      {textoHoy(hoy)}
      {visibles.length > 0 && <> · {t("cabecera.paraHoy", { count: paraHoy })}</>}
    </p>
  );
}
