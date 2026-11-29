// Lo común de arrastrar con dnd-kit (fase 7): las tareas dentro de su columna
// y las columnas en la pantalla.
//
// dnd-kit funciona con piezas:
// - <DndContext>: la "zona" donde se arrastra. Escucha al ratón, al dedo y al
//   teclado (los SENSORES) y avisa al soltar (onDragEnd).
// - <SortableContext>: un grupo de elementos que se pueden reordenar entre sí.
// - useSortable(): convierte un elemento en arrastrable. Devuelve dónde se ha
//   movido (transform) y los "escuchadores" (listeners) que hay que ponerle.
import {
  closestCenter,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type Modifier,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates, type useSortable } from "@dnd-kit/sortable";
import type { HTMLAttributes, KeyboardEventHandler, ReactNode } from "react";
import { useTranslation } from "react-i18next";

/**
 * Cómo empieza un arrastre:
 * - Ratón: al moverlo 5 píxeles con el botón pulsado. Un clic sin mover
 *   sigue siendo un clic (por ejemplo, para abrir la tarea).
 * - Dedo: con una pulsación larga (un cuarto de segundo). Así no se confunde
 *   con desplazar la pantalla.
 * - Teclado: espacio o Intro en el asa ⠿, flechas para mover y espacio o
 *   Intro para soltar (Escape cancela). Es accesibilidad, no un atajo.
 */
export function useSensoresArrastre() {
  return useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
}

/**
 * Sobre qué está lo que arrastras: el sitio cuyo centro queda más cerca del
 * suyo (closestCenter, lo habitual en listas).
 *
 * Con un cambio: si empata con su propio sitio, gana el otro. Al mover con
 * las flechas una tarea alta (con subtareas) junto a una baja, puede quedar
 * a la misma distancia de las dos, y entonces no avanzaría nunca.
 */
export const masCercana: CollisionDetection = (argumentos) => {
  const choques = closestCenter(argumentos);
  const [primero, segundo, ...resto] = choques;
  if (
    segundo &&
    primero.id === argumentos.active.id &&
    primero.data?.value === segundo.data?.value
  ) {
    return [segundo, primero, ...resto];
  }
  return choques;
};

/** Un "modificador" cambia el movimiento: este solo deja moverse en vertical. */
export const soloVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** Y este, solo en horizontal (las columnas). */
export const soloHorizontal: Modifier = ({ transform }) => ({ ...transform, y: 0 });

/**
 * Lo que dice el lector de pantalla mientras se arrastra, en nuestro idioma.
 * dnd-kit solo da los ids: `nombreDe` los convierte en títulos.
 */
export function useAccesibilidadArrastre(nombreDe: (id: UniqueIdentifier) => string) {
  const { t } = useTranslation();
  const announcements: Announcements = {
    onDragStart: ({ active }) => t("arrastre.cogido", { nombre: nombreDe(active.id) }),
    onDragOver: ({ active, over }) =>
      over
        ? t("arrastre.sobre", { nombre: nombreDe(active.id), otro: nombreDe(over.id) })
        : t("arrastre.fuera", { nombre: nombreDe(active.id) }),
    onDragEnd: ({ active, over }) =>
      over
        ? t("arrastre.soltado", { nombre: nombreDe(active.id), otro: nombreDe(over.id) })
        : t("arrastre.soltadoFuera", { nombre: nombreDe(active.id) }),
    onDragCancel: ({ active }) => t("arrastre.cancelado", { nombre: nombreDe(active.id) }),
  };
  return {
    announcements,
    screenReaderInstructions: { draggable: t("arrastre.instrucciones") },
  };
}

/** Lo que necesita una fila para poder arrastrarse. */
export type ControlesArrastre = {
  /** Para la fila entera: ratón y dedo. */
  propsFila: HTMLAttributes<HTMLElement>;
  /** El asa ⠿: teclado (y también ratón y dedo, porque está dentro de la fila). */
  asa: ReactNode;
};

/**
 * Reparte lo que devuelve useSortable entre la fila y el asa ⠿.
 *
 * Con el ratón o el dedo se arrastra desde cualquier parte de la fila (o de
 * la cabecera, en una columna). Con el teclado, solo desde el asa: si fuera
 * la fila entera, pulsar Intro en el título empezaría a arrastrar en vez de
 * abrir la tarea.
 *
 * `etiqueta`: lo que dice el lector de pantalla del asa, como "Mover «Pan»".
 */
export function useControlesArrastre(
  sortable: ReturnType<typeof useSortable>,
  etiqueta: string,
): ControlesArrastre {
  const { t } = useTranslation();
  // El teclado (onKeyDown) va al asa; el resto (ratón y dedo), a la fila.
  // dnd-kit los declara como `Function` genéricas: aquí se dice cuáles son.
  const { onKeyDown, ...punteros } = sortable.listeners ?? {};
  const alTeclear = onKeyDown as KeyboardEventHandler<HTMLButtonElement> | undefined;
  return {
    propsFila: punteros as HTMLAttributes<HTMLElement>,
    asa: (
      <button
        ref={sortable.setActivatorNodeRef}
        type="button"
        className="asa"
        {...sortable.attributes}
        aria-roledescription={t("arrastre.rol")}
        aria-label={etiqueta}
        onKeyDown={alTeclear}
      >
        ⠿
      </button>
    ),
  };
}
