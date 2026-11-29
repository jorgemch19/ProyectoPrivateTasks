// La zona horaria de la app (fase 12D).
//
// La zona solo sirve para una cosa: saber qué día y qué hora es AHORA (y,
// con eso, qué es "Hoy", "Mañana" y qué está vencido). Las fechas de las
// tareas son "de reloj" y no cambian con la zona (ARQUITECTURA.md, apartado 5).
//
// Es la de Ajustes. Mientras llegan, o si aún no hay ninguna elegida, la de
// este dispositivo. La primera vez, la app guarda esa en Ajustes
// (decisión 33, api/ajustes.ts).
//
// Se guarda aquí, fuera de React, porque la lee el reloj de la app
// (utilidades/reloj.ts), que también está fuera de React. Al cambiarla, se
// avisa a quien escucha (el reloj), y el reloj avisa a los componentes.
import { useEffect } from "react";

/** La zona de este dispositivo, como "Europe/Madrid". */
export function zonaDelNavegador(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

let zonaElegida: string | null = null;
const oyentes = new Set<() => void>();

/** La zona con la que se decide qué día es hoy: la de Ajustes o, si no, la de este dispositivo. */
export function zonaHoraria(): string {
  return zonaElegida ?? zonaDelNavegador();
}

/** Cambia la zona de la app (null = la de este dispositivo) y avisa a quien escucha. */
export function ponerZonaHoraria(zona: string | null) {
  if (zona === zonaElegida) {
    return;
  }
  zonaElegida = zona;
  oyentes.forEach((oyente) => oyente());
}

/** Escucha los cambios de zona. Devuelve la función para dejar de escuchar. */
export function alCambiarZona(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

/** Pone en la app la zona de Ajustes (o, con null, la de este dispositivo). */
export function useZonaHoraria(zona: string | null) {
  useEffect(() => {
    ponerZonaHoraria(zona);
  }, [zona]);
}

/**
 * Todas las zonas que conoce el navegador, por orden alfabético, para el
 * desplegable de Ajustes. Intl no incluye "UTC", y se añade. También se
 * añaden las de `ademas` si faltan (la elegida y la de este dispositivo):
 * así el desplegable siempre puede enseñarlas.
 */
export function listaDeZonas(ademas: readonly string[] = []): string[] {
  const zonas = new Set(Intl.supportedValuesOf("timeZone"));
  for (const zona of ["UTC", ...ademas]) {
    zonas.add(zona);
  }
  return [...zonas].sort();
}

/**
 * Cuánto se separa una zona de UTC ahora mismo, como "GMT+01:00". Cambia
 * con el horario de verano: en julio, Madrid es GMT+02:00.
 *
 * Para la propia UTC, unos navegadores escriben "GMT" y otros "GMT+00:00":
 * se deja siempre "GMT+00:00", para que todas las zonas se lean igual.
 */
export function desfaseDe(zona: string, ahora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: zona,
    timeZoneName: "longOffset",
  }).formatToParts(ahora);
  const desfase = partes.find((parte) => parte.type === "timeZoneName")?.value ?? "GMT";
  return desfase === "GMT" ? "GMT+00:00" : desfase;
}

/** "America/New_York" → "America/New York (GMT-05:00)": lo que se lee en el desplegable. */
export function nombreDeZona(zona: string, ahora: Date = new Date()): string {
  return `${zona.replaceAll("_", " ")} (${desfaseDe(zona, ahora)})`;
}
