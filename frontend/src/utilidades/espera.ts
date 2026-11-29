// Esperar a que dejes de escribir (fase 9C), lo que en inglés se llama
// "debounce".
//
// Mientras escribes "examen", el texto cambia seis veces. Si cada cambio
// preguntara al servidor, serían seis peticiones, y las cinco primeras no le
// interesan a nadie. Con la espera, cada tecla vuelve a poner el
// temporizador a cero: solo cuando pasan 300 ms sin teclear, el texto
// "cuenta" y se busca.
import { useEffect, useState } from "react";

/** Lo que se espera desde la última tecla antes de buscar. */
export const ESPERA_BUSQUEDA = 300;

/**
 * El texto, pero con retraso: cambia cuando `texto` lleva `ms` milisegundos
 * sin cambiar.
 *
 * Borrar es la excepción: con el texto vacío devuelve "" al momento. Así, la
 * X y Escape te devuelven a donde estabas sin esperar, y si vuelves a
 * escribir no reaparecen un instante los resultados de la búsqueda anterior.
 */
export function useTextoConEspera(texto: string, ms = ESPERA_BUSQUEDA): string {
  const [conEspera, setConEspera] = useState(texto);

  useEffect(() => {
    // El vacío se guarda enseguida (0 ms); lo demás, tras la espera.
    const temporizador = setTimeout(() => setConEspera(texto), texto === "" ? 0 : ms);
    // Si el texto cambia antes de tiempo, React llama a esto: se anula el
    // temporizador viejo y el efecto pone uno nuevo.
    return () => clearTimeout(temporizador);
  }, [texto, ms]);

  return texto === "" ? "" : conEspera;
}
