// Un grupo: una tarea y, dentro, sus subtareas (fase 7).
//
// Lo que se arrastra es el grupo entero (el <li>), así que las subtareas
// viajan con su tarea. Dentro, las subtareas tienen su propio grupo
// ordenable (<SortableContext>): solo se reordenan entre ellas.
//
// No sabe pintar una fila: se lo pide a la columna con `pintarFila`, que es
// quien conoce los hooks de cambiar, eliminar y mover.
//
// Fase 8: si la tarea está desplegada, sus subtareas no se pintan debajo,
// sino DENTRO de la tarea desplegada, como en el boceto: se le pasan a la
// fila en `subtareas` y DetalleTarea las pone bajo el título "Subtareas".
import { useDndContext } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { Tarea } from "../api/tareas";
import { useControlesArrastre, type ControlesArrastre } from "../utilidades/arrastre";
import type { Grupo } from "../utilidades/subtareas";

export type OpcionesFila = {
  esSubtarea?: boolean;
  padreTitulo?: string;
  arrastre?: ControlesArrastre;
  /** Solo en la tarea desplegada: sus subtareas, para pintarlas dentro. */
  subtareas?: ReactNode;
};

type Props = {
  grupo: Grupo;
  /** Las pendientes se pueden arrastrar; las completadas, no. */
  arrastrable: boolean;
  /** La tarea desplegada de la columna: mientras se edita, no se arrastra. */
  abierta: string | null;
  pintarFila: (tarea: Tarea, opciones: OpcionesFila) => ReactNode;
};

export function GrupoTareas({ grupo, arrastrable, abierta, pintarFila }: Props) {
  const { tarea, subtareas, padreTitulo } = grupo;
  const { nodo, arrastre } = useArrastrable(tarea, arrastrable, abierta);

  // Las subtareas, con su propio grupo ordenable. Se pintan en el mismo sitio
  // del árbol de React (dentro de este <li>), estén debajo o dentro de la
  // tarea desplegada: por eso se pueden seguir arrastrando en los dos casos.
  const listaSubtareas = subtareas.length > 0 && (
    <SortableContext
      items={subtareas.map((subtarea) => subtarea.id)}
      strategy={verticalListSortingStrategy}
    >
      <ul className="grupo__subtareas">
        {subtareas.map((subtarea) => (
          <Subtarea
            key={subtarea.id}
            tarea={subtarea}
            arrastrable={arrastrable}
            abierta={abierta}
            pintarFila={pintarFila}
          />
        ))}
      </ul>
    </SortableContext>
  );
  const desplegada = abierta === tarea.id;

  return (
    <li {...nodo}>
      {pintarFila(tarea, {
        padreTitulo,
        arrastre,
        subtareas: desplegada ? listaSubtareas : undefined,
      })}
      {!desplegada && listaSubtareas}
    </li>
  );
}

type PropsSubtarea = Omit<Props, "grupo"> & { tarea: Tarea };

function Subtarea({ tarea, arrastrable, abierta, pintarFila }: PropsSubtarea) {
  const { nodo, arrastre } = useArrastrable(tarea, arrastrable, abierta);
  return <li {...nodo}>{pintarFila(tarea, { esSubtarea: true, arrastre })}</li>;
}

/**
 * useSortable para una tarea: lo que lleva su <li> (`nodo`) y lo que lleva su
 * fila (`arrastre`, o nada si ahora no se puede arrastrar).
 */
function useArrastrable(tarea: Tarea, arrastrable: boolean, abierta: string | null) {
  const { t } = useTranslation();
  const desplegada = abierta === tarea.id;
  // Lo que se está arrastrando ahora en la columna (o null).
  const { active } = useDndContext();
  // Solo se puede soltar entre HERMANAS: las que cuelgan de la misma tarea
  // padre (o de ninguna, si son tareas). Mientras arrastras otra cosa, esta
  // fila "no está" como destino: ni el ratón ni las flechas la tienen en cuenta.
  const ajena = active !== null && active.data.current?.padre !== tarea.tarea_padre_id;
  const sortable = useSortable({
    id: tarea.id,
    data: { padre: tarea.tarea_padre_id },
    // Desplegada: no se coge (estás escribiendo en ella), pero las demás sí
    // pueden pasar por su sitio. Completada: ni una cosa ni la otra.
    disabled: {
      draggable: !arrastrable || desplegada,
      droppable: !arrastrable || ajena,
    },
  });
  const controles = useControlesArrastre(
    sortable,
    t("arrastre.asa", { nombre: tarea.titulo }),
  );

  const clases = ["grupo"];
  if (sortable.isDragging) clases.push("grupo--arrastrando");

  return {
    nodo: {
      ref: sortable.setNodeRef,
      className: clases.join(" "),
      // Translate (y no Transform): solo se desplaza, sin estirarse aunque
      // las filas tengan alturas distintas.
      style: { transform: CSS.Translate.toString(sortable.transform), transition: sortable.transition },
    },
    arrastre: arrastrable && !desplegada ? controles : undefined,
  };
}
