// El tema de la app (fase 12): claro, oscuro o automático (el del sistema).
//
// Cómo se pinta: en <html> se pone data-tema="claro" o data-tema="oscuro",
// y estilos.css cambia sus variables de color con :root[data-tema="oscuro"].
// "Automático" no es un tercer tema: se convierte en claro u oscuro según
// lo que diga el sistema, y se vuelve a calcular si el sistema cambia (por
// ejemplo, el móvil pasa a oscuro al anochecer).
//
// El sistema lo cuenta con la "media query" prefers-color-scheme, que se
// pregunta desde JavaScript con matchMedia (como prefers-reduced-motion en
// utilidades/movimiento.ts).
//
// Este navegador recuerda el último tema (localStorage, decisión 35), porque
// los ajustes del servidor necesitan sesión: así la pantalla de inicio de
// sesión también sale con tu tema. El script de index.html lo aplica antes
// de que cargue la app, para que no haya un destello blanco al abrir.
import { useEffect } from "react";

import { TEMAS, type Tema } from "../api/ajustes";

/** Dónde se recuerda el tema en este navegador. index.html usa la misma. */
export const CLAVE_TEMA = "private-tasks.tema";

const CONSULTA_OSCURO = "(prefers-color-scheme: dark)";

/**
 * El tema que recuerda este navegador; si no hay ninguno, automático.
 * localStorage puede fallar (navegación privada estricta, almacenamiento
 * bloqueado): entonces, como si no hubiera nada.
 */
export function temaRecordado(): Tema {
  try {
    const guardado = window.localStorage.getItem(CLAVE_TEMA);
    return (TEMAS as readonly (string | null)[]).includes(guardado)
      ? (guardado as Tema)
      : "automatico";
  } catch {
    return "automatico";
  }
}

/** Recuerda el tema en este navegador (si se puede; si no, no pasa nada). */
export function recordarTema(tema: Tema) {
  try {
    window.localStorage.setItem(CLAVE_TEMA, tema);
  } catch {
    // Sin almacenamiento: la próxima vez saldrá automático. No es grave.
  }
}

/** Claro u oscuro: "automatico" se decide con lo que diga el sistema. */
export function temaResuelto(tema: Tema, sistemaOscuro: boolean): "claro" | "oscuro" {
  if (tema === "automatico") {
    return sistemaOscuro ? "oscuro" : "claro";
  }
  return tema;
}

/** La pregunta "¿el sistema está en oscuro?", o null si el navegador no sabe. */
function consultaOscuro(): MediaQueryList | null {
  return typeof window.matchMedia === "function" ? window.matchMedia(CONSULTA_OSCURO) : null;
}

/** Pinta la app con ese tema (pone data-tema en <html>). */
export function aplicarTema(tema: Tema) {
  const sistemaOscuro = consultaOscuro()?.matches ?? false;
  document.documentElement.dataset.tema = temaResuelto(tema, sistemaOscuro);
}

/**
 * Aplica el tema y lo recuerda. En automático, además, escucha al sistema:
 * si pasa de claro a oscuro (o al revés), la app cambia sola.
 */
export function useTema(tema: Tema) {
  useEffect(() => {
    recordarTema(tema);
    aplicarTema(tema);
    const consulta = tema === "automatico" ? consultaOscuro() : null;
    if (!consulta) {
      return;
    }
    const alCambiar = () => aplicarTema(tema);
    consulta.addEventListener("change", alCambiar);
    // Al cambiar de tema (o al cerrar la app), deja de escuchar.
    return () => consulta.removeEventListener("change", alCambiar);
  }, [tema]);
}
