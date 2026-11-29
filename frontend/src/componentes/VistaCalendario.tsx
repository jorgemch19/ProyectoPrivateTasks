// La pantalla Calendario (fase 10), como en el boceto: el título del mes
// ("Noviembre de 2026"), los botones ‹ Hoy › y la rejilla del mes, de lunes
// a domingo. En la 10B llegan las tareas; en la 10C, la vista de semana.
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

import {
  diasDeLaSemana,
  nombreMes,
  primeroDelMes,
  rejillaDelMes,
  sumarMeses,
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

/**
 * La rejilla del mes: una tabla, con los días de la semana como columnas.
 * Una tabla de verdad (<table>) y no un montón de <div>: el lector de
 * pantalla sabe así que cada casilla es "lunes", "martes"…
 */
export function VistaCalendario({ mesVisto }: { mesVisto: string | null }) {
  const { hoy } = useAhora();
  const mes = mesVisto ?? primeroDelMes(hoy);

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
        {rejillaDelMes(mes).map((semana) => (
          <tr key={semana[0]}>
            {semana.map((dia) => (
              <DiaCalendario
                key={dia}
                dia={dia}
                hoy={hoy}
                // Los días se comparan como texto: "2026-11" es el mes.
                delMes={dia.slice(0, 7) === mes.slice(0, 7)}
              />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
