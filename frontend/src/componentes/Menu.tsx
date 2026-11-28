// Menú desplegable genérico: un botón ⋮ y, al pulsarlo, una lista de opciones.
// Lo usan el menú de cada tarea (MenuTarea) y el de cada lista (MenuLista).
//
// - Se cierra al elegir una opción, con Escape, al pulsar fuera o al
//   desplazar la pantalla.
// - Con el teclado: las flechas arriba y abajo pasan de una opción a otra.
// - Se pinta con `position: fixed`, en el sitio calculado a partir del botón.
//   Así no lo recorta la columna, que corta todo lo que se sale de ella
//   (overflow). Por eso se cierra al desplazar: se quedaría flotando
//   lejos de su botón.
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";

type Props = {
  /** Nombre del botón y del menú para el lector de pantalla. */
  etiqueta: string;
  /** Las opciones: <OpcionMenu>, separadores y grupos. */
  children: ReactNode;
};

export function Menu({ etiqueta, children }: Props) {
  // Dónde se pinta el menú, o null si está cerrado.
  const [posicion, setPosicion] = useState<CSSProperties | null>(null);
  const abierto = posicion !== null;
  const boton = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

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

  // DELEGACIÓN DE EVENTOS: en vez de que cada opción cierre el menú, el menú
  // escucha los clics de todas. El clic "sube" desde la opción hasta aquí
  // después de que la opción haya hecho lo suyo.
  function alPulsarDentro(evento: MouseEvent) {
    if ((evento.target as HTMLElement).closest('[role="menuitem"]')) {
      cerrar();
    }
  }

  return (
    <>
      <button
        ref={boton}
        type="button"
        className="menu__boton"
        onClick={() => (abierto ? cerrar() : abrir())}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={etiqueta}
      >
        ⋮
      </button>

      {abierto && (
        <div
          ref={menu}
          className="menu"
          role="menu"
          aria-label={etiqueta}
          style={posicion}
          onKeyDown={alTeclear}
          onClick={alPulsarDentro}
        >
          {children}
        </div>
      )}
    </>
  );
}

type PropsOpcion = {
  onClick: () => void;
  /** En rojo, para acciones como eliminar. */
  peligro?: boolean;
  children: ReactNode;
};

/** Una opción del menú. */
export function OpcionMenu({ onClick, peligro = false, children }: PropsOpcion) {
  return (
    <button
      type="button"
      role="menuitem"
      className={peligro ? "menu__opcion menu__opcion--peligro" : "menu__opcion"}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
