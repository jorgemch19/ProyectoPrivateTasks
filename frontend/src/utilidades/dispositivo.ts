// "Dispositivos conectados" (fase 12E): cómo se llama cada dispositivo y
// cuándo se usó por última vez.
//
// El backend guarda el "User-Agent" de cada sesión: el texto con el que el
// navegador se presenta en cada petición. Es largo y difícil de leer:
//   Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML,
//   like Gecko) Chrome/142.0.0.0 Safari/537.36
// De ahí se saca "Chrome en Windows", buscando unas pocas palabras clave,
// sin librería: no hace falta saber la versión exacta, solo reconocerlo.
import i18n from "../traducciones/i18n";
import { zonaHoraria } from "./zona";

/**
 * Los navegadores, en el orden en que hay que buscarlos. El orden importa:
 * casi todos dicen "Chrome" y "Safari" para parecerse a ellos (Edge dice
 * "Chrome/… Edg/…"), así que primero se busca lo que es solo suyo.
 */
const NAVEGADORES: [RegExp, string][] = [
  [/\bEdg(A|iOS)?\//, "Edge"],
  [/\bOPR\/|\bOpera\b/, "Opera"],
  [/\bSamsungBrowser\//, "Samsung Internet"],
  [/\bFirefox\/|\bFxiOS\//, "Firefox"],
  [/\bChrome\/|\bCriOS\//, "Chrome"],
  [/\bVersion\/[\d.]+.*\bSafari\//, "Safari"],
];

/**
 * Los sistemas, también en orden: Android dice además "Linux", y el iPhone
 * dice "like Mac OS X". `movil` decide el icono.
 */
const SISTEMAS: [RegExp, string, boolean][] = [
  [/\bAndroid\b/, "Android", true],
  [/\biPhone\b/, "iPhone", true],
  [/\biPad\b/, "iPad", true],
  [/\bCrOS\b/, "ChromeOS", false],
  [/\bWindows\b/, "Windows", false],
  [/\bMac OS X\b|\bMacintosh\b/, "macOS", false],
  [/\bLinux\b/, "Linux", false],
];

export type DatosDispositivo = {
  /** "Chrome", "Firefox"... o null si no se reconoce. */
  navegador: string | null;
  /** "Windows", "Android"... o null si no se reconoce. */
  sistema: string | null;
  /** Móvil o tableta: para el icono. */
  movil: boolean;
};

/** Qué navegador y qué sistema dice ser un User-Agent. */
export function leerDispositivo(userAgent: string): DatosDispositivo {
  const navegador = NAVEGADORES.find(([patron]) => patron.test(userAgent))?.[1] ?? null;
  const sistema = SISTEMAS.find(([patron]) => patron.test(userAgent));
  return { navegador, sistema: sistema?.[1] ?? null, movil: sistema?.[2] ?? false };
}

/** "Chrome en Windows" ("Chrome on Windows"); si falta una parte, la otra; si no, "Dispositivo desconocido". */
export function nombreDispositivo({ navegador, sistema }: DatosDispositivo): string {
  if (navegador && sistema) {
    return i18n.t("dispositivos.nombre", { navegador, sistema });
  }
  return navegador ?? sistema ?? i18n.t("dispositivos.desconocido");
}

/** Menos de esto desde el último uso es "Activo ahora". */
const ACTIVO = 5 * 60 * 1000;

/**
 * Cuándo se usó por última vez: "Activo ahora" o "Último uso: 27 nov 2026,
 * 10:00", en la zona horaria de la app. `ultimoUso` es un instante en UTC
 * (como lo da el backend), no una fecha "de reloj" como las de las tareas.
 */
export function textoUltimoUso(ultimoUso: string, ahora: Date = new Date()): string {
  const instante = new Date(ultimoUso);
  if (ahora.getTime() - instante.getTime() < ACTIVO) {
    return i18n.t("dispositivos.activoAhora");
  }
  const cuando = new Intl.DateTimeFormat(i18n.language, {
    timeZone: zonaHoraria(),
    dateStyle: "medium",
    timeStyle: "short",
  }).format(instante);
  return i18n.t("dispositivos.ultimoUso", { cuando });
}
