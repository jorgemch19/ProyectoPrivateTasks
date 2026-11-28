// Menú de tres puntos (⋮) de una tarea: Eliminar y Mover a otra lista.
//
// - Se abre con el botón ⋮ y se cierra al elegir una opción, con Escape,
//   al pulsar fuera o al desplazar la pantalla.
// - Con el teclado: las flechas arriba y abajo pasan de una opción a otra.
// - Se pinta con `position: fixed`, en el sitio calculado a partir del botón.
//   Así no lo recorta la columna, que corta todo lo que se sale de ella
//   (overflow). Por eso se cierra al desplazar: se quedaría flotando
//   lejos de su tarea.
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";

type Props = {
  titulo: string;
  /** Las listas a las que se puede mover (todas menos la suya). */
  otrasListas: Lista[];
  onEliminar: () => void;
  onMover: (destino: Lista) => void;
};

export function MenuTarea({ titulo, otrasListas, onEliminar, onMover }: Props) {
  const { t } = useTranslation();
  // Dónde se pinta el menú, o null si está cerrado.
  const [posicion, setPosicion] = useState<CSSProperties | null>(null);
  const abierto = posicion !== null;
  const boton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const idMoverA = useId();

  function abrir() {
    const caja = boton.current!.getBoundingClientRect();
    // Alineado por la derecha con el botón. Si el botón está en la parte de
    // abajo de la pantalla, el menú se abre hacia arriba para que quepa.
    const right = window.innerWidth - caja.right;
    const haciaArriba = caja.bottom > window.innerHeight * 0.6;
    setPosicion(
      haciaArriba
        ? { right, bottom: window.innerHeight - caja.top + 4 }
        : { right, top: caja.bottom + 4 },
    );
  }

  function cerrar({ devolverFoco = false } = {}) {
    setPosicion(null);
    if (devolverFoco) {
      boton.current?.focus();
    }
  }

  function elegir(accion: () => void) {
    cerrar();
    accion();
  }

  // Mientras está abierto: el foco va a la primera opción y se vigila si
  // pulsas fuera o desplazas la pantalla. Al cerrarse, se deja de vigilar.
  useEffect(() => {
    if (!abierto) {
      return;
    }
    menu.current
      ?.querySelector<HTMLElement>('[role="menuitem"]')
      ?.focus({ preventScroll: true });

    function alPulsar(evento: PointerEvent) {
      const objetivo = evento.target as Node;
      if (!menu.current?.contains(objetivo) && !boton.current?.contains(objetivo)) {
        setPosicion(null);
      }
    }
    function alDesplazar() {
      setPosicion(null);
    }
    document.addEventListener("pointerdown", alPulsar);
    // `true` ("captura"): así también se entera cuando se desplaza una columna,
    // no solo la ventana.
    window.addEventListener("scroll", alDesplazar, true);
    window.addEventListener("resize", alDesplazar);
    return () => {
      document.removeEventListener("pointerdown", alPulsar);
      window.removeEventListener("scroll", alDesplazar, true);
      window.removeEventListener("resize", alDesplazar);
    };
  }, [abierto]);

  function alTeclear(evento: KeyboardEvent) {
    const opciones = [
      ...menu.current!.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ];
    const actual = opciones.indexOf(document.activeElement as HTMLElement);
    if (evento.key === "Escape") {
      evento.preventDefault();
      cerrar({ devolverFoco: true });
    } else if (evento.key === "ArrowDown") {
      evento.preventDefault();
      opciones[(actual + 1) % opciones.length].focus();
    } else if (evento.key === "ArrowUp") {
      evento.preventDefault();
      opciones[(actual - 1 + opciones.length) % opciones.length].focus();
    } else if (evento.key === "Tab") {
      cerrar();
    }
  }

  return (
    <>
      <button
        ref={boton}
        type="button"
        className="tarea__menu"
        onClick={() => (abierto ? cerrar() : abrir())}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={t("tareas.opciones", { titulo })}
      >
        ⋮
      </button>

      {abierto && (
        <div
          ref={menu}
          className="menu"
          role="menu"
          aria-label={t("tareas.opciones", { titulo })}
          style={posicion}
          onKeyDown={alTeclear}
        >
          <button
            type="button"
            role="menuitem"
            className="menu__opcion menu__opcion--peligro"
            onClick={() => elegir(onEliminar)}
          >
            {t("tareas.eliminar")}
          </button>

          {otrasListas.length > 0 && (
            <>
              <div role="separator" className="menu__separador" />
              <div role="group" aria-labelledby={idMoverA}>
                <div id={idMoverA} className="menu__titulo">
                  {t("tareas.moverA")}
                </div>
                {otrasListas.map((lista) => (
                  <button
                    key={lista.id}
                    type="button"
                    role="menuitem"
                    className="menu__opcion"
                    onClick={() => elegir(() => onMover(lista))}
                  >
                    {lista.nombre}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
