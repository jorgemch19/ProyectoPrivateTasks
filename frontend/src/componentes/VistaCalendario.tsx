// La pantalla Calendario (fase 10), como en el boceto: el título ("Noviembre
// de 2026" o, en la vista de semana, "9–15 nov 2026"), los botones ‹ Hoy ›,
// el selector Mes | Semana y la rejilla, de lunes a domingo, con las tareas
// de cada día (10B). La vista de semana llega en la 10C.
//
// Qué se ve lo guarda PantallaTareas (`EstadoCalendario`), porque lo
// necesitan dos partes de la pantalla: la cabecera (el título y los botones)
// y la rejilla de debajo. Es "subir el estado": se guarda en el componente
// que contiene a las dos, y él se lo pasa a cada una.
//
// El estado es el modo (mes o semana) y un día de referencia: se ve el mes
// o la semana en la que está ese día. El día es null hasta que pulsas ‹ o ›:
// entonces es hoy. Así, si la app está abierta a medianoche, el calendario
// pasa solo al mes (o a la semana) siguiente. "Hoy" vuelve a null.
//
// Al cambiar de Mes a Semana, el día de referencia no cambia: se ve la
// semana de hoy (si estabas en el mes de hoy) o la que contiene el día 1 del
// mes que veías. Y al volver a Mes, el mes de esa semana.
//
// Fase 11B: al pulsar un día se abre su vista de día, un panel a la derecha
// de la rejilla (PanelDia). Qué día está abierto también va en el estado
// (`abierto`), y cambiar de mes o de semana no lo cierra: se cierra con la X.
// 11C: desde el panel se crean tareas para ese día. La lista elegida también
// va en el estado (`lista`), para recordar la última mientras no recargues.
//
// Fase 14B: en el móvil, el mes no tiene sitio para etiquetas con texto:
// cada día enseña solo los iconos de colores y "+N" (ETIQUETAS_MOVIL). La
// semana va en filas, un día debajo de otro, con su nombre delante ("LUN
// 30"), y la vista de día ocupa toda la pantalla (PanelDia).
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import { useTareasDeListas } from "../api/tareas";
import {
  diasDeLaSemana,
  ETIQUETAS_MES,
  ETIQUETAS_MOVIL,
  ETIQUETAS_SEMANA,
  nombreMes,
  nombreSemana,
  primeroDelMes,
  rejillaDelMes,
  semanaDe,
  sumarDias,
  sumarMeses,
  tareasPorDia,
  tituloMes,
  tituloSemana,
} from "../utilidades/calendario";
import { useEsMovil } from "../utilidades/pantalla";
import { useAhora } from "../utilidades/reloj";
import { DiaCalendario } from "./DiaCalendario";
import { PanelDia } from "./PanelDia";

export type ModoCalendario = "mes" | "semana";

/**
 * Lo que se ve en el calendario: el modo, el día de referencia (null = hoy),
 * el día abierto en el panel de la derecha (null = ninguno; 11B) y la última
 * lista elegida para crear tareas (null = la primera visible; 11C).
 */
export type EstadoCalendario = {
  modo: ModoCalendario;
  dia: string | null;
  abierto: string | null;
  lista: string | null;
};

/** Cómo empieza el calendario: el mes de hoy, sin ningún día abierto. */
export const CALENDARIO_INICIAL: EstadoCalendario = {
  modo: "mes",
  dia: null,
  abierto: null,
  lista: null,
};

/** El día de referencia: el elegido o, si no hay ninguno, hoy. */
function useDia(estado: EstadoCalendario): string {
  const { hoy } = useAhora();
  return estado.dia ?? hoy;
}

/** El título de la cabecera: "Noviembre de 2026" o "9–15 nov 2026". */
export function TituloCalendario({ estado }: { estado: EstadoCalendario }) {
  const dia = useDia(estado);
  return <>{estado.modo === "mes" ? tituloMes(dia) : tituloSemana(dia)}</>;
}

type PropsBotones = {
  estado: EstadoCalendario;
  onCambiar: (estado: EstadoCalendario) => void;
};

/** ‹ Hoy › y el selector Mes | Semana. */
export function BotonesCalendario({ estado, onCambiar }: PropsBotones) {
  const { t } = useTranslation();
  const dia = useDia(estado);
  const { modo } = estado;

  /** El día de referencia del mes o la semana anterior (-1) o siguiente (1). */
  function mover(n: number) {
    // En el mes, el día 1 del mes de al lado; en la semana, 7 días más allá.
    const nuevo = modo === "mes" ? sumarMeses(primeroDelMes(dia), n) : sumarDias(dia, 7 * n);
    // "...estado": lo demás (el día abierto) se queda como estaba.
    onCambiar({ ...estado, dia: nuevo });
  }

  const anterior = t(modo === "mes" ? "calendario.mesAnterior" : "calendario.semanaAnterior");
  const siguiente = t(modo === "mes" ? "calendario.mesSiguiente" : "calendario.semanaSiguiente");

  return (
    <div className="calendario-botones">
      <button
        type="button"
        className="calendario-botones__flecha"
        aria-label={anterior}
        title={anterior}
        onClick={() => mover(-1)}
      >
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <button type="button" onClick={() => onCambiar({ ...estado, dia: null })}>
        {t("calendario.hoy")}
      </button>
      <button
        type="button"
        className="calendario-botones__flecha"
        aria-label={siguiente}
        title={siguiente}
        onClick={() => mover(1)}
      >
        <ChevronRight size={18} aria-hidden="true" />
      </button>

      {/* Mes | Semana: dos botones juntos, como el selector del panel. El
          elegido lleva aria-pressed="true" ("pulsado"). */}
      <div className="calendario-modo" role="group" aria-label={t("calendario.vista")}>
        {(["mes", "semana"] as const).map((otro) => (
          <button
            key={otro}
            type="button"
            aria-pressed={modo === otro}
            onClick={() => onCambiar({ ...estado, modo: otro })}
          >
            {t(otro === "mes" ? "calendario.mes" : "calendario.semana")}
          </button>
        ))}
      </div>
    </div>
  );
}

type PropsVista = {
  estado: EstadoCalendario;
  /** Para abrir y cerrar un día (11B). */
  onCambiar: (estado: EstadoCalendario) => void;
  /** Todas las listas, visibles y ocultas, de izquierda a derecha. */
  listas: Lista[];
  /** Lo escrito en el buscador: solo salen las tareas que lo contienen. */
  buscado: string;
};

/**
 * La rejilla: una tabla, con los días de la semana como columnas. En el mes,
 * de 4 a 6 filas; en la semana, una sola fila de casillas altas.
 * Una tabla de verdad (<table>) y no un montón de <div>: el lector de
 * pantalla sabe así que cada casilla es "lunes", "martes"…
 *
 * Las tareas (10B) salen de la caché, las mismas que las columnas
 * (useTareasDeListas): solo se piden las de las listas visibles. Por eso,
 * al ocultar una lista sus tareas desaparecen al momento, y al completar una
 * tarea en cualquier pantalla, también.
 *
 * Con un día abierto (11B), su panel va a la derecha de la rejilla.
 */
export function VistaCalendario({ estado, onCambiar, listas, buscado }: PropsVista) {
  const { hoy, hora } = useAhora();
  const dia = estado.dia ?? hoy;
  const esMes = estado.modo === "mes";
  const semanas = esMes ? rejillaDelMes(dia) : [semanaDe(dia)];
  const esMovil = useEsMovil();
  let caben = ETIQUETAS_SEMANA;
  if (esMes) {
    caben = esMovil ? ETIQUETAS_MOVIL : ETIQUETAS_MES;
  }
  // "LUN", "MAR"…: en la semana del móvil, cada fila lleva el suyo (14B).
  const nombres = diasDeLaSemana();

  const visibles = listas.filter((lista) => lista.visible);
  const tareas = useTareasDeListas(visibles);
  // Del primer lunes al último domingo de la rejilla: en el mes, también
  // salen las tareas de los días de los meses de al lado, como en el boceto.
  const porDia = tareasPorDia(tareas, visibles, semanas[0][0], semanas.at(-1)![6], buscado);
  const porId = new Map(visibles.map((lista) => [lista.id, lista]));

  return (
    <div className="calendario__cuerpo">
      <div className="calendario__rejilla">
        <table
          className={esMes ? "mes" : "mes mes--semana"}
          aria-label={esMes ? nombreMes(dia) : nombreSemana(dia)}
        >
          <thead>
            <tr>
              {nombres.map((nombre) => (
                <th key={nombre.nombre} scope="col">
                  {/* Se ve "LUN" (en mayúsculas por CSS); se oye "lunes". */}
                  <span aria-hidden="true">{nombre.corto}</span>
                  <span className="solo-lector">{nombre.nombre}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {semanas.map((semana) => (
              <tr key={semana[0]}>
                {semana.map((otro, indice) => (
                  <DiaCalendario
                    key={otro}
                    dia={otro}
                    nombreCorto={nombres[indice].corto}
                    hoy={hoy}
                    hora={hora}
                    // En el mes, los días del mes de al lado van en gris. Los
                    // días se comparan como texto: "2026-11" es el mes. En la
                    // semana, todos los días cuentan igual.
                    delMes={!esMes || otro.slice(0, 7) === dia.slice(0, 7)}
                    tareas={porDia.get(otro) ?? []}
                    listas={porId}
                    caben={caben}
                    abierto={otro === estado.abierto}
                    onAbrir={() => onCambiar({ ...estado, abierto: otro })}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {estado.abierto && (
        <PanelDia
          // "key": al abrir otro día, el panel empieza de cero (sin ninguna
          // tarea desplegada).
          key={estado.abierto}
          dia={estado.abierto}
          tareas={tareas}
          visibles={visibles}
          listas={listas}
          buscado={buscado}
          elegida={estado.lista}
          onElegir={(lista) => onCambiar({ ...estado, lista })}
          onCerrar={() => onCambiar({ ...estado, abierto: null })}
        />
      )}
    </div>
  );
}
