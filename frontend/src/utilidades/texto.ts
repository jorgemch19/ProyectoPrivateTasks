// Ayudas para textos. `normalizar` compara sin que importen las tildes ni las
// mayúsculas: la usan el buscador de iconos (utilidades/iconos.ts) y el
// buscador de tareas (utilidades/filtro.ts, fase 9D).

/** La primera letra, en mayúscula: "viernes" → "Viernes". */
export function conMayuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Quita tildes y mayúsculas: "Árbol" → "arbol". */
export function normalizar(texto: string): string {
  // NFD separa cada letra de su tilde ("á" → "a" + "´"); después se quitan
  // las tildes sueltas (los "signos diacríticos", \p{Diacritic}).
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/**
 * Quita las líneas vacías del principio y del final (también las que solo
 * tienen espacios). Las de en medio se quedan: separan párrafos. Un texto
 * con solo líneas vacías queda vacío.
 */
export function sinLineasVaciasAlrededor(texto: string): string {
  const lineas = texto.split("\n");
  const tieneAlgo = (linea: string) => linea.trim() !== "";
  const primera = lineas.findIndex(tieneAlgo);
  const ultima = lineas.findLastIndex(tieneAlgo);
  // Sin ninguna línea con texto, los dos son -1: slice(-1, 0) no coge nada.
  return lineas.slice(primera, ultima + 1).join("\n");
}
