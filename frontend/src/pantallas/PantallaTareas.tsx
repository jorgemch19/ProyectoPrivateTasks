// Pantalla principal: el panel izquierdo (fase 8) y, a su derecha, las listas
// VISIBLES como columnas, una al lado de otra. Si no caben, se desplazan en
// horizontal (spec, apartado 3). Las ocultas solo están en el panel.
// Arriba, como en el boceto: "Tareas" y "Viernes, 30 de octubre · 2 tareas
// para hoy". Sin ninguna lista, el mensaje de primera vez (PrimeraVez).
// Las columnas se reordenan arrastrándolas a izquierda y derecha (fase 7C).
//
// Fase 9: según la dirección (utilidades/navegacion.ts), en lugar de las
// columnas se ve la vista Favoritas. El panel izquierdo sigue igual.
// 9C: con algo escrito en el buscador (arriba a la derecha), se ven los
// resultados de la búsqueda, en Tareas y en Favoritas. Con la X o Escape,
// vuelves a donde estabas.
import { DndContext, type DragEndEvent } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { useQueries } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useBorrarLista, useListas, type Lista } from "../api/listas";
import { useReordenarLista } from "../api/orden";
import { consultaTareas } from "../api/tareas";
import { MAXIMO_RESULTADOS, useBusqueda } from "../api/vistas";
import { Buscador } from "../componentes/Buscador";
import { Columna } from "../componentes/Columna";
import { PanelIzquierdo } from "../componentes/PanelIzquierdo";
import { PrimeraVez } from "../componentes/PrimeraVez";
import { VistaBusqueda } from "../componentes/VistaBusqueda";
import { VistaFavoritas } from "../componentes/VistaFavoritas";
import {
  masCercana,
  soloHorizontal,
  useAccesibilidadArrastre,
  useSensoresArrastre,
} from "../utilidades/arrastre";
import { useTextoConEspera } from "../utilidades/espera";
import { contarParaHoy, textoHoy } from "../utilidades/fechas";
import { useVista } from "../utilidades/navegacion";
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

  // Lo escrito en el buscador. Va con la pantalla en la que lo escribiste:
  // si cambias de pantalla (o pulsas Atrás), la búsqueda se borra sola, sin
  // necesidad de un efecto, porque ya no es "de" la pantalla actual.
  const [busqueda, setBusqueda] = useState({ vista, texto: "" });
  const texto = busqueda.vista === vista ? busqueda.texto : "";
  // Lo que se busca: sin espacios a los lados y cuando dejas de teclear.
  const buscado = useTextoConEspera(texto.trim());

  function buscar(nuevo: string) {
    setBusqueda({ vista, texto: nuevo });
  }

  const todas = listas.data ?? [];
  const visibles = todas.filter((lista) => lista.visible);
  const ids = visibles.map((lista) => lista.id);
  const sensores = useSensoresArrastre();
  const accesibilidad = useAccesibilidadArrastre(
    (id) => todas.find((lista) => lista.id === id)?.nombre ?? "",
  );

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
  // todas las pantallas: Favoritas y la búsqueda también necesitan las
  // listas (para la etiqueta de cada tarea).
  const estadoListas = (
    <>
      {listas.isPending && <p className="mensaje">{t("app.cargando")}</p>}

      {listas.isError && (
        <p className="mensaje">
          {t("errores.cargar")}{" "}
          <button type="button" onClick={() => listas.refetch()}>
            {t("errores.reintentar")}
          </button>
        </p>
      )}
    </>
  );

  // Qué se ve debajo de la cabecera: los resultados (si hay algo buscado),
  // Favoritas o las columnas.
  let titulo: string;
  let subtitulo: ReactNode;
  let contenido: ReactNode;

  if (buscado) {
    titulo = t("busqueda.titulo", { texto: buscado });
    subtitulo = <SubtituloBusqueda texto={buscado} />;
    contenido = (
      <main className="vistas">
        {estadoListas}
        {listas.data && <VistaBusqueda texto={buscado} listas={todas} />}
      </main>
    );
  } else if (vista === "favoritas") {
    titulo = t("panel.favoritas");
    subtitulo = <p className="cabecera__subtitulo">{t("favoritas.subtitulo")}</p>;
    contenido = (
      <main className="vistas">
        {estadoListas}
        {listas.data && <VistaFavoritas listas={todas} />}
      </main>
    );
  } else {
    titulo = t("panel.tareas");
    subtitulo = <Subtitulo visibles={visibles} />;
    contenido = (
      <main className="columnas">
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
              />
            ))}
          </SortableContext>
        </DndContext>
      </main>
    );
  }

  return (
    <div className="app">
      {/* Al pulsar una pantalla en el panel, se borra la búsqueda: así,
          "Tareas" te lleva a las columnas aunque ya estuvieras en Tareas. */}
      <PanelIzquierdo listas={todas} onPantalla={() => buscar("")} />

      <div className="pantalla">
        {/* La cabecera es la misma en todas las pantallas: solo cambian sus
            textos. Así el buscador no se vuelve a crear al aparecer los
            resultados, y no pierdes el cursor mientras escribes. */}
        <header className="cabecera">
          <div>
            <h1 className="cabecera__titulo">{titulo}</h1>
            {subtitulo}
          </div>
          <Buscador texto={texto} onCambiar={buscar} />
        </header>

        {contenido}
      </div>
    </div>
  );
}

/**
 * Debajo de "Resultados para «examen»": cuántas tareas se han encontrado.
 * Es la misma consulta que la de los resultados (comparten la caché).
 */
function SubtituloBusqueda({ texto }: { texto: string }) {
  const { t } = useTranslation();
  const busqueda = useBusqueda(texto);

  let frase: string;
  if (!busqueda.data || busqueda.isPlaceholderData) {
    // Aún se ven los resultados de la búsqueda anterior: llegan los nuevos.
    frase = t("busqueda.buscando");
  } else if (busqueda.data.length >= MAXIMO_RESULTADOS) {
    frase = t("busqueda.limite", { count: busqueda.data.length });
  } else {
    frase = t("busqueda.encontradas", { count: busqueda.data.length });
  }

  return (
    // aria-live: el lector de pantalla lee el número de resultados cuando
    // cambia, sin que tengas que salir del buscador.
    <p className="cabecera__subtitulo" aria-live="polite">
      {frase}
    </p>
  );
}

/**
 * "Viernes, 30 de octubre · 2 tareas para hoy". Cuenta las tareas de las
 * listas visibles, las mismas que se ven en las columnas: useQueries pide
 * las de todas a la vez, con las mismas claves que cada columna, así que
 * comparten la caché y no hay más peticiones.
 */
function Subtitulo({ visibles }: { visibles: Lista[] }) {
  const { t } = useTranslation();
  // El reloj de la app: a medianoche, la cabecera pasa sola al día siguiente.
  const { hoy } = useAhora();
  const consultas = useQueries({
    queries: visibles.map((lista) => consultaTareas(lista.id)),
  });
  const paraHoy = consultas.reduce(
    (suma, consulta) => suma + contarParaHoy(consulta.data ?? [], hoy),
    0,
  );

  return (
    <p className="cabecera__subtitulo">
      {textoHoy(hoy)}
      {visibles.length > 0 && <> · {t("cabecera.paraHoy", { count: paraHoy })}</>}
    </p>
  );
}
