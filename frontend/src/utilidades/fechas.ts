// Fechas de las tareas: qué día es hoy, cómo se muestran ("Hoy", "Viernes",
// "Hace 3 días"...) y cuándo una tarea está vencida.
//
// Las fechas de las tareas son "de reloj": un día ("2026-11-27") y, si acaso,
// una hora ("18:00:00"), sin zona horaria. Lo único que depende de la zona
// horaria es saber qué día es HOY. Por eso todas estas funciones reciben `hoy`
// en vez de mirarlo ellas: así son fáciles de probar con cualquier fecha.
//
// Para los nombres de días y meses se usa Intl, que viene con el navegador
// y ya sabe español e inglés (fase 12).
import type { Tarea } from "../api/tareas";
import i18n from "../traducciones/i18n";

const MILISEGUNDOS_DIA = 24 * 60 * 60 * 1000;

/**
 * La zona horaria con la que se decide qué día es hoy.
 * PROVISIONAL: la del navegador. En la fase 12 será la de Ajustes.
 */
export function zonaHoraria(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Qué día es hoy en una zona horaria, como "2026-11-22".
 * El mismo instante puede ser un día distinto según la zona: las 23:30 UTC
 * del 3 de noviembre ya son el 4 en Madrid.
 */
export function hoyEn(zona: string, ahora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: zona,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(ahora);
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)?.value;
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}

/** Un día "de reloj" ("2026-11-27") como fecha a las 00:00 UTC. */
export function comoFechaUtc(dia: string): Date {
  const [anio, mes, diaMes] = dia.split("-").map(Number);
  return new Date(Date.UTC(anio, mes - 1, diaMes));
}

/** Cuántos días hay de `desde` a `hasta` (negativo si `hasta` es antes). */
export function diasEntre(desde: string, hasta: string): number {
  // En UTC no hay cambios de hora, así que cada día dura exactamente 24 h.
  return Math.round(
    (comoFechaUtc(hasta).getTime() - comoFechaUtc(desde).getTime()) / MILISEGUNDOS_DIA,
  );
}

/** Formatea un día con Intl, en el idioma de la app. */
function formatearDia(dia: string, opciones: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(i18n.language, { ...opciones, timeZone: "UTC" }).format(
    comoFechaUtc(dia),
  );
}

/** "18:00:00" → "18:00"; "09:30:00" → "9:30". */
export function formatearHora(hora: string): string {
  const [horas, minutos] = hora.split(":").map(Number);
  return new Intl.DateTimeFormat(i18n.language, {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2000, 0, 1, horas, minutos)));
}

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/**
 * El texto de la fecha de una tarea (spec, "Fechas relativas"):
 *
 * | Fecha                   | Texto                                   |
 * | ----------------------- | --------------------------------------- |
 * | Hoy                     | "Hoy" (con hora: "Hoy, 18:00")          |
 * | Mañana                  | "Mañana"                                |
 * | En los próximos 6 días  | "Viernes"                               |
 * | Más adelante            | "lun, 3 nov" (con el año si es de otro) |
 * | Ayer                    | "Hace un día"                           |
 * | Antes                   | "Hace 3 días"                           |
 *
 * La hora se añade a las de hoy y a las futuras ("Viernes, 9:30"),
 * como en el boceto. En las pasadas no aporta nada.
 */
export function textoFecha(fecha: string, hora: string | null, hoy: string): string {
  const dias = diasEntre(hoy, fecha);

  if (dias === -1) {
    return i18n.t("fechas.haceUnDia");
  }
  if (dias < -1) {
    return i18n.t("fechas.haceDias", { n: -dias });
  }

  let dia: string;
  if (dias === 0) {
    dia = i18n.t("fechas.hoy");
  } else if (dias === 1) {
    dia = i18n.t("fechas.manana");
  } else if (dias <= 6) {
    dia = conMayuscula(formatearDia(fecha, { weekday: "long" }));
  } else {
    const mismoAnio = fecha.slice(0, 4) === hoy.slice(0, 4);
    dia = formatearDia(fecha, {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: mismoAnio ? undefined : "numeric",
    });
  }

  if (!hora) {
    return dia;
  }
  return i18n.t("fechas.conHora", { dia, hora: formatearHora(hora) });
}

/**
 * Qué hora es ahora en una zona horaria, como "09:05" (24 horas). Junto con
 * hoyEn, sirve para saber si una tarea de hoy ya ha pasado su hora.
 */
export function horaEn(zona: string, ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: zona,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23", // de 00 a 23 (sin "24:00" a medianoche)
  }).format(ahora);
}

/**
 * Spec: una tarea está vencida si está pendiente y su fecha es anterior a
 * hoy, o si es de hoy y su hora ya ha pasado (fase 8D). Una tarea de hoy a
 * las 10:00 está vencida desde las 10:01; una de hoy sin hora, no.
 *
 * `hoy` es "AAAA-MM-DD" y `hora`, "HH:MM": los dos se pueden comparar como
 * texto, porque el orden alfabético es el mismo que el del tiempo.
 */
export function estaVencida(tarea: Tarea, hoy: string, hora: string): boolean {
  if (tarea.completada || tarea.fecha === null) {
    return false;
  }
  if (tarea.fecha < hoy) {
    return true;
  }
  // La hora de la tarea viene como "10:00:00": se comparan "HH:MM".
  return tarea.fecha === hoy && tarea.hora !== null && tarea.hora.slice(0, 5) < hora;
}

/**
 * El día de hoy para la cabecera de la pantalla, como en el boceto:
 * "Viernes, 30 de octubre" (sin año).
 */
export function textoHoy(hoy: string): string {
  return conMayuscula(formatearDia(hoy, { weekday: "long", day: "numeric", month: "long" }));
}

/**
 * Cuántas tareas pendientes son para hoy (cabecera de la pantalla). Cuenta
 * también las subtareas: una subtarea con fecha de hoy también es algo que
 * hacer hoy. Las vencidas no cuentan: son de otros días.
 */
export function contarParaHoy(tareas: readonly Tarea[], hoy: string): number {
  return tareas.filter((tarea) => !tarea.completada && tarea.fecha === hoy).length;
}
