// Una casilla del calendario (fase 10): el número del día y sus tareas. Hoy,
// con el número en un círculo verde, como en el boceto; los días de los
// meses de al lado, en gris.
//
// Las tareas van como etiquetas (EtiquetaCalendario). Si no caben todas, se
// ven las que caben y el resto como iconos de colores con "+N", como el 13
// del boceto (repartirDia, en utilidades/calendario.ts).
//
// Se ve solo el número ("13"); el lector de pantalla oye el día entero
// ("viernes, 13 de noviembre de 2026") y, si es hoy, "fecha actual"
// (aria-current="date").
//
// Fase 11B: al pulsar el día se abre su panel (PanelDia). El número es un
// botón, para llegar con el teclado (Tab y Enter); con el ratón vale toda
// la casilla, también las etiquetas y el "+N". El día abierto, con un borde
// verde.
//
// Fase 14B: `nombreCorto` ("LUN") va dentro del botón, escondido salvo en la
// semana del móvil, donde los días van en filas y no hay cabecera encima.
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { nombreDia, repartirDia } from "../utilidades/calendario";
import { estaVencida } from "../utilidades/fechas";
import { iconoDe } from "../utilidades/iconos";
import { estiloColor } from "../utilidades/paleta";
import { EtiquetaCalendario } from "./EtiquetaCalendario";

/**
 * Cuántos iconos se ven, como mucho, en la fila del "+N". Con más, no
 * cabrían en la casilla; el "+N" sigue contándolas todas.
 */
const MAXIMO_ICONOS = 4;

type Props = {
  /** El día de esta casilla, como "2026-11-13". */
  dia: string;
  /** "LUN", "MAR"…: solo se ve en la semana del móvil (14B). */
  nombreCorto: string;
  /** Qué día y qué hora es ahora (del reloj de la app), para las vencidas. */
  hoy: string;
  hora: string;
  /** false si es de un mes de al lado (en noviembre, el 30 de octubre). */
  delMes: boolean;
  /** Las tareas de este día, ya ordenadas (tareasPorDia). */
  tareas: Tarea[];
  /** Las listas por su id, para el icono y el color de cada tarea. */
  listas: Map<string, Lista>;
  /** Cuántas etiquetas caben (más en la vista de semana, 10C). */
  caben: number;
  /** ¿Es el día abierto en el panel? (11B) */
  abierto: boolean;
  /** Abre este día en el panel. */
  onAbrir: () => void;
};

export function DiaCalendario({
  dia,
  nombreCorto,
  hoy,
  hora,
  delMes,
  tareas,
  listas,
  caben,
  abierto,
  onAbrir,
}: Props) {
  const { t } = useTranslation();
  const esHoy = dia === hoy;
  let clases = "dia";
  if (!delMes) clases += " dia--otro-mes";
  if (esHoy) clases += " dia--hoy";
  if (abierto) clases += " dia--abierto";

  const { etiquetas, resto } = repartirDia(tareas, caben);

  return (
    // El clic "sube": un clic en el botón del número, en una etiqueta o en
    // el "+N" llega también a la casilla (<td>), que es la que abre el día.
    // Por eso el botón no necesita su propio onClick. Con el teclado, Enter
    // en el botón también produce un clic, que sube igual.
    <td className={clases} aria-current={esHoy ? "date" : undefined} onClick={onAbrir}>
      {/* aria-expanded: el lector de pantalla oye si el día está abierto. */}
      <button
        type="button"
        className="dia__numero"
        aria-expanded={abierto}
        aria-controls={abierto ? "panel-dia" : undefined}
      >
        <span className="dia__semana" aria-hidden="true">
          {nombreCorto}
        </span>
        {/* "2026-11-03" → 3: sin el cero de delante. */}
        <span className="dia__cifra" aria-hidden="true">
          {Number(dia.slice(8))}
        </span>
        <span className="solo-lector">{nombreDia(dia)}</span>
      </button>

      {etiquetas.length > 0 && (
        <ul className="dia__tareas">
          {etiquetas.map((tarea) => (
            <EtiquetaCalendario
              key={tarea.id}
              tarea={tarea}
              lista={listas.get(tarea.lista_id)!}
              vencida={estaVencida(tarea, hoy, hora)}
            />
          ))}
        </ul>
      )}

      {resto.length > 0 && (
        // Al pasar el ratón, los títulos de las que no se ven. El lector de
        // pantalla los oye también: «3 tareas más: Recoger el paquete, …».
        <div className="dia__mas" title={resto.map((tarea) => tarea.titulo).join("\n")}>
          {resto.slice(0, MAXIMO_ICONOS).map((tarea) => {
            const lista = listas.get(tarea.lista_id)!;
            const { Componente } = iconoDe(lista.icono);
            return (
              <Componente
                key={tarea.id}
                size={13}
                strokeWidth={2.5}
                aria-hidden="true"
                style={{ color: estiloColor(lista.color).color }}
              />
            );
          })}
          <span className="dia__contador" aria-hidden="true">
            +{resto.length}
          </span>
          <span className="solo-lector">
            {t("calendario.mas", {
              count: resto.length,
              titulos: resto.map((tarea) => tarea.titulo).join(", "),
            })}
          </span>
        </div>
      )}
    </td>
  );
}
