// Ilustraciones de los estados vacíos (fase 8; spec: "ilustraciones en los
// estados vacíos"). Son dibujos SVG hechos para la app, sin archivos de fuera.
//
// Los colores no están escritos en el dibujo: cada forma lleva una clase
// (ilustracion__fondo, ilustracion__papel...) y estilos.css le da el color
// con las variables de siempre (--verde, --borde...). Así, en el tema oscuro
// (fase 12), los dibujos cambian de color solos.
//
// Son decorativos (aria-hidden): al lado siempre hay un texto que dice lo mismo.
import type { ReactNode } from "react";

type PropsDibujo = { ancho: number; alto: number; children: ReactNode };

function Dibujo({ ancho, alto, children }: PropsDibujo) {
  return (
    <svg
      className="ilustracion"
      viewBox={`0 0 ${ancho} ${alto}`}
      width={ancho}
      height={alto}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** Una estrellita de cuatro puntas, centrada en (x, y). */
function Destello({ x, y, tamano = 6 }: { x: number; y: number; tamano?: number }) {
  const t = tamano;
  const p = t / 4;
  return (
    <path
      className="ilustracion__destello"
      d={`M${x} ${y - t} L${x + p} ${y - p} L${x + t} ${y} L${x + p} ${y + p} L${x} ${y + t} L${x - p} ${y + p} L${x - t} ${y} L${x - p} ${y - p} Z`}
    />
  );
}

/**
 * Primera vez, sin listas: un portapapeles con una lista de tareas (la
 * primera, hecha) y una planta que empieza a crecer.
 */
export function IlustracionPrimeraVez() {
  return (
    <Dibujo ancho={200} alto={150}>
      <circle className="ilustracion__fondo" cx="100" cy="80" r="64" />
      {/* El portapapeles y su pinza. */}
      <rect className="ilustracion__papel" x="58" y="32" width="84" height="98" rx="10" />
      <rect className="ilustracion__principal" x="84" y="24" width="32" height="14" rx="5" />
      {/* Tres tareas: la primera, hecha. */}
      <circle className="ilustracion__principal" cx="75" cy="60" r="7" />
      <path className="ilustracion__marca" d="M71.5 60 l2.5 2.5 l5 -5" />
      <rect className="ilustracion__linea" x="88" y="57" width="40" height="6" rx="3" />
      <circle className="ilustracion__casilla" cx="75" cy="84" r="6" />
      <rect className="ilustracion__linea" x="88" y="81" width="34" height="6" rx="3" />
      <circle className="ilustracion__casilla" cx="75" cy="108" r="6" />
      <rect className="ilustracion__linea" x="88" y="105" width="26" height="6" rx="3" />
      {/* Una planta que brota, abajo a la derecha. */}
      <path className="ilustracion__tallo" d="M160 132 C160 120 158 112 160 102" />
      <path className="ilustracion__principal" d="M160 112 C150 112 144 104 144 96 C154 96 160 102 160 112 Z" />
      <path className="ilustracion__principal" d="M160 106 C168 106 176 98 176 88 C166 88 160 96 160 106 Z" />
      <rect className="ilustracion__maceta" x="148" y="128" width="24" height="14" rx="3" />
      <Destello x={40} y={40} tamano={8} />
      <Destello x={166} y={46} tamano={5} />
    </Dibujo>
  );
}

/** Una lista sin tareas: una hoja en blanco y un botón de "más". */
export function IlustracionListaVacia() {
  return (
    <Dibujo ancho={140} alto={100}>
      <circle className="ilustracion__fondo" cx="70" cy="52" r="42" />
      <rect className="ilustracion__papel" x="44" y="22" width="52" height="60" rx="8" />
      <rect className="ilustracion__linea" x="54" y="36" width="32" height="5" rx="2.5" />
      <rect className="ilustracion__linea" x="54" y="48" width="24" height="5" rx="2.5" />
      <rect className="ilustracion__linea" x="54" y="60" width="28" height="5" rx="2.5" />
      <circle className="ilustracion__principal" cx="96" cy="78" r="13" />
      <path className="ilustracion__marca" d="M96 72 v12 M90 78 h12" />
    </Dibujo>
  );
}

/** Todas las tareas de la lista hechas: una marca grande y unos destellos. */
export function IlustracionTodoHecho() {
  return (
    <Dibujo ancho={140} alto={100}>
      <circle className="ilustracion__fondo" cx="70" cy="52" r="42" />
      <circle className="ilustracion__principal" cx="70" cy="52" r="24" />
      <path className="ilustracion__marca ilustracion__marca--gruesa" d="M59 52 l8 8 l15 -16" />
      <Destello x={32} y={26} tamano={7} />
      <Destello x={110} y={24} tamano={5} />
      <Destello x={112} y={82} tamano={6} />
    </Dibujo>
  );
}

/**
 * Sin favoritas (fase 9): una estrella grande, sin rellenar, que espera a
 * que marques alguna; y unos destellos.
 */
export function IlustracionSinFavoritas() {
  return (
    <Dibujo ancho={140} alto={100}>
      <circle className="ilustracion__fondo" cx="70" cy="52" r="42" />
      {/* Estrella de cinco puntas centrada en (70, 54). */}
      <path
        className="ilustracion__estrella"
        d="M70 26 L78.2 42.7 L96.6 45.4 L83.3 58.3 L86.4 76.6 L70 68 L53.6 76.6 L56.7 58.3 L43.4 45.4 L61.8 42.7 Z"
      />
      <Destello x={32} y={28} tamano={6} />
      <Destello x={110} y={30} tamano={7} />
      <Destello x={106} y={80} tamano={5} />
    </Dibujo>
  );
}

/**
 * Una búsqueda sin resultados (fase 9C): una hoja con renglones y una lupa
 * grande delante que no encuentra nada.
 */
export function IlustracionSinResultados() {
  return (
    <Dibujo ancho={140} alto={100}>
      <circle className="ilustracion__fondo" cx="70" cy="52" r="42" />
      <rect className="ilustracion__papel" x="38" y="20" width="50" height="60" rx="8" />
      <rect className="ilustracion__linea" x="48" y="34" width="30" height="5" rx="2.5" />
      <rect className="ilustracion__linea" x="48" y="46" width="22" height="5" rx="2.5" />
      <rect className="ilustracion__linea" x="48" y="58" width="26" height="5" rx="2.5" />
      {/* La lupa: el mango primero, para que el cristal quede por encima. */}
      <path className="ilustracion__mango" d="M99 70 L112 83" />
      <circle className="ilustracion__lupa" cx="88" cy="59" r="15" />
      <Destello x={28} y={30} tamano={6} />
      <Destello x={112} y={26} tamano={5} />
    </Dibujo>
  );
}

/**
 * Sin conexión con el servidor (fase 14D): un servidor y, encima, la señal
 * de red tachada.
 */
export function IlustracionSinServidor() {
  return (
    <Dibujo ancho={200} alto={150}>
      <circle className="ilustracion__fondo" cx="100" cy="80" r="64" />
      {/* El servidor: dos bandejas, cada una con su luz y su ranura. */}
      <rect className="ilustracion__papel" x="62" y="70" width="76" height="28" rx="6" />
      <rect className="ilustracion__papel" x="62" y="102" width="76" height="28" rx="6" />
      <circle className="ilustracion__casilla" cx="76" cy="84" r="4" />
      <circle className="ilustracion__casilla" cx="76" cy="116" r="4" />
      <rect className="ilustracion__linea" x="90" y="81" width="36" height="6" rx="3" />
      <rect className="ilustracion__linea" x="90" y="113" width="36" height="6" rx="3" />
      {/* La señal de red, tachada. */}
      <path className="ilustracion__tallo" d="M78 44 a32 32 0 0 1 44 0" />
      <path className="ilustracion__tallo" d="M87 53 a19 19 0 0 1 26 0" />
      <circle className="ilustracion__principal" cx="100" cy="61" r="4" />
      <path className="ilustracion__tachon" d="M76 30 L124 66" />
    </Dibujo>
  );
}
