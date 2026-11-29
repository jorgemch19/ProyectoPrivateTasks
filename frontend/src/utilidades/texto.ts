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
