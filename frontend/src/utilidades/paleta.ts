// La paleta fija de colores de las listas (fase 8).
//
// Son los mismos nombres que en el backend (backend/app/servicios/paleta.py),
// en el mismo orden. El backend guarda el NOMBRE ("azul"); el tono lo ponen
// las variables de estilos.css (--lista-azul y --lista-azul-fondo). Así, el
// tema oscuro (fase 12) solo tendrá que cambiar esas variables.

export const COLORES = [
  "azul",
  "morado",
  "naranja",
  "verde",
  "rosa",
  "turquesa",
  "amarillo",
  "rojo",
  "lima",
  "gris",
] as const;

/** Uno de los nombres de COLORES: "azul" | "morado" | ... */
export type ColorLista = (typeof COLORES)[number];

/** El color que se pinta si llega uno que no está en la paleta. */
export const COLOR_POR_DEFECTO: ColorLista = "gris";

/**
 * El color con el que se pinta una lista. Si el servidor manda uno que no
 * conocemos (por ejemplo, de una versión antigua de la paleta), gris.
 */
export function colorDe(color: string): ColorLista {
  return (COLORES as readonly string[]).includes(color)
    ? (color as ColorLista)
    : COLOR_POR_DEFECTO;
}

/** Las variables CSS del color: el del icono y el del fondo de su cuadradito. */
export function estiloColor(color: string) {
  const nombre = colorDe(color);
  return {
    color: `var(--lista-${nombre})`,
    backgroundColor: `var(--lista-${nombre}-fondo)`,
  };
}
