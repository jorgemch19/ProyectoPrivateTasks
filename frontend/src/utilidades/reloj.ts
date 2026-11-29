// El reloj de la app (fase 8D): qué día y qué hora es ahora, en la zona
// horaria de la app, y que la pantalla se entere cuando cambian.
//
// Sin esto, "hoy" y "ahora" se calculaban solo al pintar. Si dejabas la app
// abierta, una tarea de hoy a las 10:00 no se ponía en rojo a las 10:01, ni
// "Mañana" pasaba a ser "Hoy" a medianoche, hasta que algo la redibujaba.
//
// Un solo reloj para toda la app: un único temporizador avisa a todos los
// componentes que usan useAhora(). Funciona con useSyncExternalStore, la
// forma que tiene React de "suscribirse" a algo de fuera de React.
import { useSyncExternalStore } from "react";

import { horaEn, hoyEn } from "./fechas";
import { alCambiarZona, zonaHoraria } from "./zona";

/** Cada cuánto se mira el reloj. Menos de un minuto: el cambio se nota a tiempo. */
const CADA = 15_000;

const oyentes = new Set<() => void>();
let temporizador: ReturnType<typeof setInterval> | undefined;

/**
 * Un componente empieza a escuchar; con el primero, arranca el reloj.
 *
 * Fase 12D: también escucha los cambios de zona horaria. Al cambiarla en
 * Ajustes, el día y la hora de "ahora" cambian al momento, sin esperar a
 * la siguiente vuelta del temporizador.
 */
function suscribir(avisar: () => void) {
  oyentes.add(avisar);
  const dejarDeEscucharZona = alCambiarZona(avisar);
  if (oyentes.size === 1) {
    temporizador = setInterval(() => oyentes.forEach((oyente) => oyente()), CADA);
  }
  // Lo que React llama cuando el componente deja de escuchar.
  return () => {
    oyentes.delete(avisar);
    dejarDeEscucharZona();
    if (oyentes.size === 0) {
      clearInterval(temporizador);
    }
  };
}

/**
 * "2026-10-30 09:05": el día y la hora de ahora. Es un texto, y no un objeto,
 * a propósito: React compara lo que devuelve con lo de la vez anterior, y
 * solo redibuja si ha cambiado. Dos textos iguales son iguales; dos objetos
 * con lo mismo dentro, no.
 */
function instantanea(): string {
  const zona = zonaHoraria();
  return `${hoyEn(zona)} ${horaEn(zona)}`;
}

/** Qué día ("2026-10-30") y qué hora ("09:05") es ahora. Se actualiza solo. */
export function useAhora(): { hoy: string; hora: string } {
  const ahora = useSyncExternalStore(suscribir, instantanea);
  const [hoy, hora] = ahora.split(" ");
  return { hoy, hora };
}
