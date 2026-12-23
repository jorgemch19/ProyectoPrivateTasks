// Enterarse de que se ha pulsado FUERA de algo: lo usa la tarea desplegada
// para plegarse (retoques de la fase 15E).
//
// Cuenta el CLIC, no el momento de apoyar el dedo. Deslizar, desplazar la
// lista o arrastrar otra tarea no son clics, así que no cuentan. Además, lo
// que pulsas fuera recibe su clic antes de que nada cambie de sitio.
//
// "Fuera" lo decide dónde se APOYÓ el dedo o el ratón: si seleccionas texto
// dentro y sueltas fuera, sigue siendo dentro.
//
// Para saber si fue dentro no basta con mirar el HTML: la ventana "Fecha y
// hora" es de la tarea, pero se pinta en <body> (un portal). Los eventos de
// React suben por los COMPONENTES padre, no por el HTML, así que un
// onPointerDown de React en la tarea también se entera de lo que se pulsa en
// su ventana. Después, el mismo evento llega al documento, y ahí se mira si
// había pasado por la tarea.
import { useEffect, useRef } from "react";

/**
 * Llama a `alPulsarFuera` con cada clic fuera, mientras `activo`. Lo que
 * devuelve se pone en el elemento que cuenta como "dentro": <div {...fuera}>.
 */
export function usePulsarFuera(activo: boolean, alPulsarFuera: () => void) {
  const dentro = useRef(false);
  // Siempre la última función, sin volver a suscribirse en cada redibujado.
  const accion = useRef(alPulsarFuera);
  useEffect(() => {
    accion.current = alPulsarFuera;
  });

  useEffect(() => {
    if (!activo) {
      return;
    }
    let empezoFuera = false;
    function alApoyar() {
      empezoFuera = !dentro.current;
      dentro.current = false;
    }
    function alHacerClic(evento: MouseEvent) {
      // detail = cuántos clics seguidos; 0 si viene del teclado (Intro en un
      // botón), que no se apoya en ningún sitio de la pantalla.
      if (empezoFuera && evento.detail > 0) {
        accion.current();
      }
      empezoFuera = false;
    }
    document.addEventListener("pointerdown", alApoyar);
    document.addEventListener("click", alHacerClic);
    return () => {
      document.removeEventListener("pointerdown", alApoyar);
      document.removeEventListener("click", alHacerClic);
    };
  }, [activo]);

  return {
    onPointerDown: activo
      ? () => {
          dentro.current = true;
        }
      : undefined,
  };
}
