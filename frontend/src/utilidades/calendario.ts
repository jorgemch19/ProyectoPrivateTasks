// Las cuentas del calendario (ventana "Fecha y hora" y, desde la fase 10, la
// pantalla Calendario): los días de un mes en semanas, sumar días y meses,
// el lunes que viene y leer una hora escrita a mano.
//
// Los días son "de reloj", como en utilidades/fechas.ts: "2026-11-27", sin
// zona horaria. Para contar se pasan a una fecha a las 00:00 UTC, porque en
// UTC no hay cambio de hora: todos los días duran 24 horas. Con la hora de
// Madrid, el 25 de octubre dura 25 horas, y sumar "24 horas" para ir al día
// siguiente fallaría.
//
// La semana empieza en lunes, como en España.
import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import i18n from "../traducciones/i18n";
import { comoFechaUtc } from "./fechas";
import { coincide } from "./filtro";
import { conMayuscula } from "./texto";

const MILISEGUNDOS_DIA = 24 * 60 * 60 * 1000;

/** Una fecha a las 00:00 UTC como día de reloj: "2026-11-27". */
function aDia(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

/** El día `n` días después (o antes, si `n` es negativo). */
export function sumarDias(dia: string, n: number): string {
  return aDia(new Date(comoFechaUtc(dia).getTime() + n * MILISEGUNDOS_DIA));
}

/** Qué día de la semana es: 0 el lunes… 6 el domingo. */
export function diaDeLaSemana(dia: string): number {
  // getUTCDay cuenta desde el domingo (0); se corre para empezar en lunes.
  return (comoFechaUtc(dia).getUTCDay() + 6) % 7;
}

/** El lunes que viene. Si hoy es lunes, el de la semana siguiente. */
export function proximoLunes(hoy: string): string {
  return sumarDias(hoy, 7 - diaDeLaSemana(hoy));
}

/**
 * El mismo día del mes, `n` meses después (o antes). Si ese día no existe,
 * el último del mes: un mes después del 31 de enero es el 28 de febrero.
 */
export function sumarMeses(dia: string, n: number): string {
  const [anio, mes, diaMes] = dia.split("-").map(Number);
  // Los meses contados desde el año 0, para pasar de año sin casos aparte.
  const total = anio * 12 + (mes - 1) + n;
  const nuevoAnio = Math.floor(total / 12);
  const nuevoMes = total - nuevoAnio * 12; // 0 = enero
  // El día 0 de un mes es el último del mes anterior.
  const ultimo = new Date(Date.UTC(nuevoAnio, nuevoMes + 1, 0)).getUTCDate();
  return aDia(new Date(Date.UTC(nuevoAnio, nuevoMes, Math.min(diaMes, ultimo))));
}

/**
 * Las semanas del mes en el que está `dia`, de lunes a domingo. Los huecos
 * de antes del día 1 y de después del último son `null`.
 *
 *   noviembre de 2026 (empieza en domingo):
 *   [null, null, null, null, null, null, "2026-11-01"], ["2026-11-02", …], …
 */
export function semanasDelMes(dia: string): (string | null)[][] {
  const primero = `${dia.slice(0, 7)}-01`;
  const ultimo = sumarDias(sumarMeses(primero, 1), -1);

  const celdas: (string | null)[] = Array(diaDeLaSemana(primero)).fill(null);
  // Los días se pueden comparar como texto: "2026-11-09" < "2026-11-10".
  for (let actual = primero; actual <= ultimo; actual = sumarDias(actual, 1)) {
    celdas.push(actual);
  }
  while (celdas.length % 7 !== 0) {
    celdas.push(null);
  }

  const semanas: (string | null)[][] = [];
  for (let inicio = 0; inicio < celdas.length; inicio += 7) {
    semanas.push(celdas.slice(inicio, inicio + 7));
  }
  return semanas;
}

/** El día 1 del mes en el que está `dia`: "2026-11-29" → "2026-11-01". */
export function primeroDelMes(dia: string): string {
  return `${dia.slice(0, 7)}-01`;
}

/**
 * Las semanas de la vista de mes (fase 10), de lunes a domingo. Son las
 * mismas que las de semanasDelMes, pero los huecos se rellenan con los días
 * de los meses de al lado, como en el boceto:
 *
 *   noviembre de 2026: del lunes 26 de octubre al domingo 6 de diciembre.
 */
export function rejillaDelMes(dia: string): string[][] {
  const primero = primeroDelMes(dia);
  const inicio = lunesDe(primero);
  // Cuántas semanas hacen falta (de 4 a 6): las mismas que semanasDelMes.
  const cuantas = semanasDelMes(primero).length;
  return Array.from({ length: cuantas }, (_, semana) =>
    Array.from({ length: 7 }, (_, diaSemana) => sumarDias(inicio, semana * 7 + diaSemana)),
  );
}

/** El lunes de la semana en la que está `dia` (si es lunes, él mismo). */
export function lunesDe(dia: string): string {
  return sumarDias(dia, -diaDeLaSemana(dia));
}

/** Los siete días de la semana en la que está `dia`, de lunes a domingo. */
export function semanaDe(dia: string): string[] {
  const lunes = lunesDe(dia);
  return Array.from({ length: 7 }, (_, n) => sumarDias(lunes, n));
}

/**
 * Las fechas de la semana de `dia`, de lunes a domingo, con
 * Intl.DateTimeFormat.formatRange, que ya sabe juntar lo que se repite:
 *
 *   corto:  "9–15 nov 2026", "30 nov – 6 dic 2026", "28 dic 2026 – 3 ene 2027"
 *   largo:  "9–15 de noviembre de 2026" (lo que oye el lector de pantalla)
 */
function rangoSemana(dia: string, mes: "short" | "long"): string {
  const semana = semanaDe(dia);
  return new Intl.DateTimeFormat(i18n.language, {
    day: "numeric",
    month: mes,
    year: "numeric",
    timeZone: "UTC",
  }).formatRange(comoFechaUtc(semana[0]), comoFechaUtc(semana[6]));
}

/** "9–15 nov 2026": el título de la vista de semana. */
export function tituloSemana(dia: string): string {
  return rangoSemana(dia, "short");
}

/** "9–15 de noviembre de 2026": el nombre de la semana, para el lector de pantalla. */
export function nombreSemana(dia: string): string {
  return rangoSemana(dia, "long");
}

/**
 * Las tareas que salen en el calendario (fase 10), agrupadas por día
 * ("2026-11-13" → sus tareas). Spec: solo las pendientes con fecha de las
 * listas visibles; también las subtareas (decisión 22). Solo los días de
 * `desde` a `hasta` (los de la rejilla), y solo las que contienen `buscado`
 * (decisión 23; sin texto, todas).
 *
 * `listas` son las listas visibles, de izquierda a derecha: una tarea de
 * otra lista (oculta, o que ya no existe) no sale.
 *
 * Dentro de un día, como en la vista de día del spec: primero las que tienen
 * hora, de menor a mayor, y las de todo el día al final. Si empatan, en el
 * orden de las listas y, dentro de una lista, por su posición.
 */
export function tareasPorDia(
  tareas: readonly Tarea[],
  listas: readonly Lista[],
  desde: string,
  hasta: string,
  buscado = "",
): Map<string, Tarea[]> {
  // El sitio de cada lista (0, 1, 2…), para desempatar.
  const sitio = new Map(listas.map((lista, n) => [lista.id, n]));

  const salen = tareas.filter(
    (tarea) =>
      !tarea.completada &&
      tarea.fecha !== null &&
      // Los días se comparan como texto: "2026-10-26" <= "2026-11-13".
      tarea.fecha >= desde &&
      tarea.fecha <= hasta &&
      sitio.has(tarea.lista_id) &&
      coincide(tarea.titulo, buscado),
  );

  salen.sort((a, b) => {
    if (a.hora !== b.hora) {
      if (a.hora === null) return 1; // sin hora, al final
      if (b.hora === null) return -1;
      return a.hora < b.hora ? -1 : 1; // "09:00:00" < "18:00:00"
    }
    return sitio.get(a.lista_id)! - sitio.get(b.lista_id)! || a.posicion - b.posicion;
  });

  const porDia = new Map<string, Tarea[]>();
  for (const tarea of salen) {
    const delDia = porDia.get(tarea.fecha!) ?? [];
    delDia.push(tarea);
    porDia.set(tarea.fecha!, delDia);
  }
  return porDia;
}

/**
 * Cuántas tareas caben como etiqueta en la casilla de un día. Con más, se
 * ven las que caben menos una, y el resto como iconos de colores con "+N"
 * (spec): así la casilla nunca crece.
 */
export const ETIQUETAS_MES = 3;

/** Lo mismo en la vista de semana (10C), donde las casillas son altas. */
export const ETIQUETAS_SEMANA = 10;

/**
 * En el mes del móvil (14B): ninguna. Una casilla mide unos 50 px de ancho,
 * y una etiqueta ahí no deja leer nada: solo se ven los iconos de colores y
 * "+N". Para leer las tareas, se abre el día.
 */
export const ETIQUETAS_MOVIL = 0;

/**
 * Reparte las tareas de un día entre etiquetas y "el resto" (spec: "si en
 * un día no caben todas, se ven las que caben y el resto como iconos de
 * colores con un indicador +N"). Con 5 tareas y sitio para 3, como el 13 del
 * boceto: 2 etiquetas y 3 en el resto ("+3"). Si caben todas, no hay resto.
 */
export function repartirDia<T>(tareas: readonly T[], caben: number) {
  if (tareas.length <= caben) {
    return { etiquetas: [...tareas], resto: [] as T[] };
  }
  // Una etiqueta menos: su sitio es para la fila de iconos y "+N". Si no
  // cabe ninguna (el mes del móvil), todas van al resto.
  const cuantas = Math.max(caben - 1, 0);
  return { etiquetas: tareas.slice(0, cuantas), resto: tareas.slice(cuantas) };
}

/** Formatea un día con Intl, en el idioma de la app. */
function formatear(dia: string, opciones: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(i18n.language, { ...opciones, timeZone: "UTC" }).format(
    comoFechaUtc(dia),
  );
}

/** "noviembre de 2026": el título del calendario. */
export function nombreMes(dia: string): string {
  return formatear(dia, { month: "long", year: "numeric" });
}

/** "Noviembre de 2026": el título de la pantalla Calendario (fase 10). */
export function tituloMes(dia: string): string {
  return conMayuscula(nombreMes(dia));
}

/** "domingo, 29 de noviembre de 2026": lo que lee el lector de pantalla. */
export function nombreDia(dia: string): string {
  return formatear(dia, { dateStyle: "full" });
}

/** "lun, 30 nov": la fecha corta, debajo de cada atajo. */
export function diaCorto(dia: string): string {
  return formatear(dia, { weekday: "short", day: "numeric", month: "short" });
}

/**
 * Los días de la semana, de lunes a domingo: la inicial ("L", "M", "X"…),
 * el nombre corto ("lun", "mar"…, para la vista de mes de la fase 10) y el
 * nombre entero ("lunes"…), para la cabecera del calendario.
 */
export function diasDeLaSemana(): { inicial: string; corto: string; nombre: string }[] {
  // El 1 de enero de 2024 fue lunes: sus siete días dan los nombres.
  return Array.from({ length: 7 }, (_, n) => {
    const dia = sumarDias("2024-01-01", n);
    return {
      inicial: formatear(dia, { weekday: "narrow" }).toUpperCase(),
      corto: formatear(dia, { weekday: "short" }),
      nombre: formatear(dia, { weekday: "long" }),
    };
  });
}

/**
 * Una hora escrita a mano, como la entiende el servidor ("17:30"), o null si
 * no es una hora válida. Acepta "17:30", "17.30", "17h30", "1730", "930" y
 * "9" (las 9 en punto).
 */
export function leerHora(texto: string): string | null {
  const limpio = texto.trim().toLowerCase();
  const separada = /^(\d{1,2})(?:[:.h](\d{2}))?$/.exec(limpio);
  const junta = /^(\d{1,2})(\d{2})$/.exec(limpio);
  const partes = separada ?? junta;
  if (!partes) {
    return null;
  }
  const horas = Number(partes[1]);
  const minutos = Number(partes[2] ?? 0);
  if (horas > 23 || minutos > 59) {
    return null;
  }
  return `${String(horas).padStart(2, "0")}:${String(minutos).padStart(2, "0")}`;
}
