// Pantalla principal: el panel izquierdo (fase 8) y, a su derecha, las listas
// VISIBLES como columnas, una al lado de otra. Si no caben, se desplazan en
// horizontal (spec, apartado 3). Las ocultas solo están en el panel.
// Las columnas se reordenan arrastrándolas a izquierda y derecha (fase 7C).
import { DndContext, type DragEndEvent } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { useTranslation } from "react-i18next";

import { useBorrarLista, useListas } from "../api/listas";
import { useReordenarLista } from "../api/orden";
import { Columna } from "../componentes/Columna";
import { PanelIzquierdo } from "../componentes/PanelIzquierdo";
import {
  masCercana,
  soloHorizontal,
  useAccesibilidadArrastre,
  useSensoresArrastre,
} from "../utilidades/arrastre";
import { colocarDespues, reordenar } from "../utilidades/reordenar";

export function PantallaTareas() {
  const { t } = useTranslation();
  const listas = useListas();
  // Borrar una lista se hace aquí y no en su columna: la columna desaparece,
  // y lo que hace falta para deshacerlo tiene que seguir en pantalla.
  const borrar = useBorrarLista();
  const reordenarLista = useReordenarLista();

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

  return (
    <div className="app">
      <PanelIzquierdo listas={todas} />

      <div className="pantalla">
        <header className="cabecera">
          <h1 className="cabecera__titulo">{t("panel.tareas")}</h1>
        </header>

        <main className="columnas">
          {listas.isPending && <p className="mensaje">{t("app.cargando")}</p>}

          {listas.isError && (
            <p className="mensaje">
              {t("errores.cargar")}{" "}
              <button type="button" onClick={() => listas.refetch()}>
                {t("errores.reintentar")}
              </button>
            </p>
          )}

          {listas.data?.length === 0 && <p className="mensaje">{t("listas.ninguna")}</p>}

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
      </div>
    </div>
  );
}
