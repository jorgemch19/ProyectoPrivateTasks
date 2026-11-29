// Ayudas para comparar textos sin que importen las tildes ni las mayúsculas.
// Las usan el buscador de iconos (utilidades/iconos.ts) y el buscador de
// tareas (utilidades/filtro.ts, fase 9D).

/** Quita tildes y mayúsculas: "Árbol" → "arbol". */
export function normalizar(texto: string): string {
  // NFD separa cada letra de su tilde ("á" → "a" + "´"); después se quitan
  // las tildes sueltas (los "signos diacríticos", \p{Diacritic}).
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}
