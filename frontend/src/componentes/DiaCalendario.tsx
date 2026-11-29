// Una casilla del calendario (fase 10): el número del día. Hoy, en un círculo
// verde, como en el boceto; los días de los meses de al lado, en gris.
// En la 10B llevará también las tareas de ese día.
//
// Se ve solo el número ("13"); el lector de pantalla oye el día entero
// ("viernes, 13 de noviembre de 2026") y, si es hoy, "fecha actual"
// (aria-current="date").
import { nombreDia } from "../utilidades/calendario";

type Props = {
  /** El día de esta casilla, como "2026-11-13". */
  dia: string;
  /** Qué día es hoy (del reloj de la app). */
  hoy: string;
  /** false si es de un mes de al lado (en noviembre, el 30 de octubre). */
  delMes: boolean;
};

export function DiaCalendario({ dia, hoy, delMes }: Props) {
  const esHoy = dia === hoy;
  let clases = "dia";
  if (!delMes) clases += " dia--otro-mes";
  if (esHoy) clases += " dia--hoy";

  return (
    <td className={clases} aria-current={esHoy ? "date" : undefined}>
      {/* "2026-11-03" → 3: sin el cero de delante. */}
      <span className="dia__numero" aria-hidden="true">
        {Number(dia.slice(8))}
      </span>
      <span className="solo-lector">{nombreDia(dia)}</span>
    </td>
  );
}
