// El idioma de la app (fase 12): español o inglés.
//
// Como el tema (utilidades/tema.ts):
// - El de verdad es el de Ajustes, en el servidor.
// - Este navegador recuerda el último (localStorage), para la pantalla de
//   inicio de sesión, que todavía no puede pedir los ajustes (decisión 35).
// - Si no recuerda ninguno, el del navegador: español si lo prefiere; si
//   no, inglés (decisión 33). La primera vez, la app guarda ese en Ajustes.
//
// Los textos cambian con i18n.changeLanguage: todos los componentes que usan
// useTranslation se vuelven a pintar en el idioma nuevo, y las fechas
// también, porque Intl recibe i18n.language (utilidades/fechas.ts).
import { useEffect } from "react";
import { useTranslation } from "react-i18next";

export const IDIOMAS = ["es", "en"] as const;
export type Idioma = (typeof IDIOMAS)[number];

/**
 * El nombre de cada idioma, en ese idioma: así lo reconoce quien no entiende
 * el otro. No se traduce.
 */
export const NOMBRES_IDIOMA: Record<Idioma, string> = {
  es: "Español",
  en: "English",
};

/** Dónde se recuerda el idioma en este navegador. index.html usa la misma. */
export const CLAVE_IDIOMA = "private-tasks.idioma";

function esIdioma(texto: string | null): texto is Idioma {
  return (IDIOMAS as readonly (string | null)[]).includes(texto);
}

/**
 * El idioma del navegador. `preferidos` son sus idiomas por orden de
 * preferencia, como "es-ES" o "en-GB": vale el primero que sea español o
 * inglés (de cualquier país). Si no hay ninguno, inglés.
 */
export function idiomaDelNavegador(
  preferidos: readonly string[] = window.navigator.languages,
): Idioma {
  for (const preferido of preferidos) {
    const base = preferido.split("-")[0].toLowerCase();
    if (esIdioma(base)) {
      return base;
    }
  }
  return "en";
}

/** El idioma que recuerda este navegador; si no hay ninguno, el del navegador. */
export function idiomaRecordado(): Idioma {
  try {
    const guardado = window.localStorage.getItem(CLAVE_IDIOMA);
    if (esIdioma(guardado)) {
      return guardado;
    }
  } catch {
    // Sin almacenamiento: como si no hubiera nada.
  }
  return idiomaDelNavegador();
}

/** Recuerda el idioma en este navegador (si se puede). */
export function recordarIdioma(idioma: Idioma) {
  try {
    window.localStorage.setItem(CLAVE_IDIOMA, idioma);
  } catch {
    // Sin almacenamiento: la próxima vez, el del navegador. No es grave.
  }
}

/**
 * Pone la app en ese idioma y lo recuerda. También cambia <html lang>, que
 * le dice al lector de pantalla con qué voz leer y al navegador cómo partir
 * las palabras.
 *
 * Usa el i18n que da useTranslation (y no importa traducciones/i18n.ts),
 * porque i18n.ts importa este archivo para saber el idioma con el que
 * empezar: si este lo importara a él, cada uno necesitaría al otro.
 */
export function useIdioma(idioma: Idioma) {
  const { i18n } = useTranslation();
  useEffect(() => {
    recordarIdioma(idioma);
    document.documentElement.lang = idioma;
    if (i18n.language !== idioma) {
      void i18n.changeLanguage(idioma);
    }
  }, [idioma, i18n]);
}
