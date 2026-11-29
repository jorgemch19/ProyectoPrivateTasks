// Pantalla principal: el panel izquierdo (fase 8) y, a su derecha, las listas
// VISIBLES como columnas, una al lado de otra. Si no caben, se desplazan en
// horizontal (spec, apartado 3). Las ocultas solo están en el panel.
// Arriba, como en el boceto: "Tareas" y "Viernes, 30 de octubre · 2 tareas
// para hoy". Sin ninguna lista, el mensaje de primera vez (PrimeraVez).
// Las columnas se reordenan arrastrándolas a izquierda y derecha (fase 7C).
//
// Fase 9: según la dirección (utilidades/navegacion.ts), en lugar de las
// columnas se ve la vista Favoritas. El panel izquierdo sigue igual.
import { DndContext, type DragEndEvent } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { useQueries } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { useBorrarLista, useListas, type Lista } from "../api/listas";
import { useReordenarLista } from "../api/orden";
import { consultaTareas } from "../api/tareas";
import { Columna } from "../componentes/Columna";
import { PanelIzquierdo } from "../componentes/PanelIzquierdo";
import { PrimeraVez } from "../componentes/PrimeraVez";
import { VistaFavoritas } from "../componentes/VistaFavoritas";
import {
  masCercana,
  soloHorizontal,
  useAccesibilidadArrastre,
  useSensoresArrastre,
} from "../utilidades/arrastre";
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
  // las dos pantallas: Favoritas también necesita las listas (para la
  // etiqueta de cada tarea).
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

  const favoritas = (
    <>
      <header className="cabecera">
        <div>
          <h1 className="cabecera__titulo">{t("panel.favoritas")}</h1>
          <p className="cabecera__subtitulo">{t("favoritas.subtitulo")}</p>
        </div>
      </header>

      <main className="vistas">
        {estadoListas}
        {listas.data && <VistaFavoritas listas={todas} />}
      </main>
    </>
  );

  const columnas = (
    <>
      <header className="cabecera">
        <div>
          <h1 className="cabecera__titulo">{t("panel.tareas")}</h1>
          <Subtitulo visibles={visibles} />
        </div>
      </header>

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
    </>
  );

  return (
    <div className="app">
      <PanelIzquierdo listas={todas} />

      <div className="pantalla">{vista === "favoritas" ? favoritas : columnas}</div>
    </div>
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
