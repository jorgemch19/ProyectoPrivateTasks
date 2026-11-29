// La pantalla Calendario (fase 10), como en el boceto: el título del mes
// ("Noviembre de 2026"), los botones ‹ Hoy › y la rejilla del mes, de lunes
// a domingo, con las tareas de cada día (10B). En la 10C, la vista de semana.
//
// Qué mes se ve lo guarda PantallaTareas (`mesVisto`), porque lo necesitan
// dos partes de la pantalla: la cabecera (el título y los botones) y la
// rejilla de debajo. Es "subir el estado": se guarda en el componente que
// contiene a las dos, y él se lo pasa a cada una.
//
// `mesVisto` es null hasta que pulsas ‹ o ›: entonces se ve el mes de hoy.
// Así, si la app está abierta a medianoche del último día del mes, pasa
// sola al mes siguiente. "Hoy" vuelve a null.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import { useTareasDeListas } from "../api/tareas";
import {
  diasDeLaSemana,
  nombreMes,
  primeroDelMes,
  rejillaDelMes,
  sumarMeses,
  tareasPorDia,
  tituloMes,
} from "../utilidades/calendario";
import { useAhora } from "../utilidades/reloj";
import { DiaCalendario } from "./DiaCalendario";

/** El mes que se ve, como su día 1 ("2026-11-01"). */
function useMes(mesVisto: string | null): string {
  const { hoy } = useAhora();
  return mesVisto ?? primeroDelMes(hoy);
}

/** El título de la cabecera: "Noviembre de 2026". */
export function TituloCalendario({ mesVisto }: { mesVisto: string | null }) {
  return <>{tituloMes(useMes(mesVisto))}</>;
}

type PropsBotones = {
  mesVisto: string | null;
  /** Se llama con el mes que hay que ver, o null para volver al de hoy. */
  onCambiar: (mes: string | null) => void;
};

/** ‹ Hoy ›: mes anterior, el mes de hoy y mes siguiente. */
export function BotonesCalendario({ mesVisto, onCambiar }: PropsBotones) {
  const { t } = useTranslation();
  const mes = useMes(mesVisto);

  return (
    <div className="calendario-botones">
      <button
        type="button"
        className="calendario-botones__flecha"
        aria-label={t("calendario.mesAnterior")}
        title={t("calendario.mesAnterior")}
        onClick={() => onCambiar(sumarMeses(mes, -1))}
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <button type="button" onClick={() => onCambiar(null)}>
        {t("calendario.hoy")}
      </button>
      <button
        type="button"
        className="calendario-botones__flecha"
        aria-label={t("calendario.mesSiguiente")}
        title={t("calendario.mesSiguiente")}
        onClick={() => onCambiar(sumarMeses(mes, 1))}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

type PropsVista = {
  mesVisto: string | null;
  /** Todas las listas, visibles y ocultas, de izquierda a derecha. */
  listas: Lista[];
  /** Lo escrito en el buscador: solo salen las tareas que lo contienen. */
  buscado: string;
};

/**
 * La rejilla del mes: una tabla, con los días de la semana como columnas.
 * Una tabla de verdad (<table>) y no un montón de <div>: el lector de
 * pantalla sabe así que cada casilla es "lunes", "martes"…
 *
 * Las tareas (10B) salen de la caché, las mismas que las columnas
 * (useTareasDeListas): solo se piden las de las listas visibles. Por eso,
 * al ocultar una lista sus tareas desaparecen al momento, y al completar una
 * tarea en cualquier pantalla, también.
 */
export function VistaCalendario({ mesVisto, listas, buscado }: PropsVista) {
  const { hoy, hora } = useAhora();
  const mes = mesVisto ?? primeroDelMes(hoy);
  const semanas = rejillaDelMes(mes);

  const visibles = listas.filter((lista) => lista.visible);
  const tareas = useTareasDeListas(visibles);
  // Del primer lunes al último domingo de la rejilla: también salen las
  // tareas de los días de los meses de al lado, como en el boceto.
  const porDia = tareasPorDia(tareas, visibles, semanas[0][0], semanas.at(-1)![6], buscado);
  const porId = new Map(visibles.map((lista) => [lista.id, lista]));

  return (
    <table className="mes" aria-label={nombreMes(mes)}>
      <thead>
        <tr>
          {diasDeLaSemana().map((dia) => (
            <th key={dia.nombre} scope="col">
              {/* Se ve "LUN" (en mayúsculas por CSS); se oye "lunes". */}
              <span aria-hidden="true">{dia.corto}</span>
              <span className="solo-lector">{dia.nombre}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {semanas.map((semana) => (
          <tr key={semana[0]}>
            {semana.map((dia) => (
              <DiaCalendario
                key={dia}
                dia={dia}
                hoy={hoy}
                hora={hora}
                // Los días se comparan como texto: "2026-11" es el mes.
                delMes={dia.slice(0, 7) === mes.slice(0, 7)}
                tareas={porDia.get(dia) ?? []}
                listas={porId}
              />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
