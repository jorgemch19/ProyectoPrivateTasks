// Ventana para elegir la fecha y la hora de una tarea, en el centro de la
// pantalla y con el fondo borroso. Sustituye a los selectores del navegador,
// que cada uno pinta a su manera.
//
// - Arriba, atajos: Hoy, Mañana y Próxima semana (el lunes que viene).
// - En medio, el calendario del mes: la semana empieza en lunes, hoy va
//   resaltado y el día elegido, en verde. ‹ y › cambian de mes.
// - Abajo, la hora: Sin hora, 9:00, 12:00, 18:00 u "Otra hora" escrita a
//   mano. Sin fecha no se puede poner hora (como en el backend).
//
// Cada elección se guarda al momento y cierra la ventana. Escape, la X o
// pulsar fuera la cierran sin cambiar nada.
//
// Teclado: el calendario es UNA parada del tabulador (como la rejilla de
// iconos): dentro, las flechas mueven un día (← →) o una semana (↑ ↓),
// Inicio y Fin van al lunes y al domingo, y Re Pág / Av Pág cambian de mes.
// Tab no sale de la ventana ("trampa de foco").
//
// Se pinta con un "portal" directamente en <body>, fuera de la columna: así
// ninguna columna ni ninguna tarea puede quedar por encima de la ventana.
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";

import type { CambiosTarea } from "../api/tareas";
import {
  diaCorto,
  diaDeLaSemana,
  diasDeLaSemana,
  leerHora,
  nombreDia,
  nombreMes,
  proximoLunes,
  semanasDelMes,
  sumarDias,
  sumarMeses,
} from "../utilidades/calendario";
import { formatearHora } from "../utilidades/fechas";

/** Las horas que se ofrecen con un solo clic. */
const HORAS_RAPIDAS = ["09:00", "12:00", "18:00"];

type Props = {
  /** La fecha de la tarea ("2026-11-27"), o null. */
  fecha: string | null;
  /** La hora de la tarea ("18:00:00"), o null. */
  hora: string | null;
  /** Qué día es hoy. */
  hoy: string;
  /** Desde qué pastilla se ha abierto: decide dónde empieza el foco. */
  desde: "fecha" | "hora";
  /** Se ha elegido algo distinto de lo que había: hay que guardarlo. */
  onElegir: (cambios: CambiosTarea) => void;
  onCerrar: () => void;
};

export function SelectorFecha({ fecha, hora, hoy, desde, onElegir, onCerrar }: Props) {
  const { t } = useTranslation();
  const idTitulo = useId();
  const idError = useId();
  const calendario = useRef<HTMLTableSectionElement>(null);
  const campoHora = useRef<HTMLInputElement>(null);

  // El día con el foco del calendario. El mes que se ve es el suyo: si con
  // las flechas pasas del 30 al 1, el calendario cambia de mes solo.
  const [enfocado, setEnfocado] = useState(fecha ?? hoy);
  // ¿Hay que llevar el foco al día `enfocado`? Solo al moverse con el
  // teclado: con ‹ › el foco se queda en la flecha.
  const moverFoco = useRef(false);
  const [otraHora, setOtraHora] = useState("");
  const [horaNoValida, setHoraNoValida] = useState(false);

  const horaActual = hora?.slice(0, 5) ?? null; // "18:00:00" → "18:00"

  // Al abrir: el foco en el día elegido (o en hoy), o en "Otra hora" si se
  // ha abierto desde la pastilla de la hora.
  useEffect(() => {
    if (desde === "hora" && fecha) {
      campoHora.current?.focus();
    } else {
      calendario.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
    }
  }, []); // solo al abrir

  useEffect(() => {
    if (moverFoco.current) {
      moverFoco.current = false;
      calendario.current?.querySelector<HTMLButtonElement>(`[data-dia="${enfocado}"]`)?.focus();
    }
  }, [enfocado]);

  /** Guarda (si cambia algo) y cierra. */
  function elegirFecha(dia: string) {
    if (dia === fecha) {
      onCerrar();
    } else {
      onElegir({ fecha: dia });
    }
  }

  function elegirHora(nueva: string | null) {
    if (nueva === horaActual) {
      onCerrar();
    } else {
      onElegir({ hora: nueva });
    }
  }

  function ponerOtraHora(evento: FormEvent) {
    evento.preventDefault();
    const leida = leerHora(otraHora);
    if (leida) {
      elegirHora(leida);
    } else {
      setHoraNoValida(true);
    }
  }

  function alTeclearCalendario(evento: KeyboardEvent) {
    const destinos: Record<string, () => string> = {
      ArrowLeft: () => sumarDias(enfocado, -1),
      ArrowRight: () => sumarDias(enfocado, 1),
      ArrowUp: () => sumarDias(enfocado, -7),
      ArrowDown: () => sumarDias(enfocado, 7),
      Home: () => sumarDias(enfocado, -diaDeLaSemana(enfocado)),
      End: () => sumarDias(enfocado, 6 - diaDeLaSemana(enfocado)),
      PageUp: () => sumarMeses(enfocado, -1),
      PageDown: () => sumarMeses(enfocado, 1),
    };
    if (evento.key in destinos) {
      evento.preventDefault();
      moverFoco.current = true;
      setEnfocado(destinos[evento.key]());
    }
  }

  /** Escape cierra; Tab no sale de la ventana ("trampa de foco"). */
  function alTeclear(evento: KeyboardEvent<HTMLDivElement>) {
    if (evento.key === "Escape") {
      evento.preventDefault();
      // Que no llegue a la tarea de debajo (los eventos de React suben por
      // los componentes padre aunque la ventana esté en un portal).
      evento.stopPropagation();
      onCerrar();
    } else if (evento.key === "Tab") {
      // Lo que se puede alcanzar con Tab: todo menos los días que no son la
      // parada del calendario (tabindex -1) y lo desactivado.
      const paradas = [
        ...evento.currentTarget.querySelectorAll<HTMLElement>(
          'input:not(:disabled), button:not([tabindex="-1"]):not(:disabled)',
        ),
      ];
      const actual = paradas.indexOf(document.activeElement as HTMLElement);
      const ultima = paradas.length - 1;
      if (evento.shiftKey && actual <= 0) {
        evento.preventDefault();
        paradas[ultima].focus();
      } else if (!evento.shiftKey && actual === ultima) {
        evento.preventDefault();
        paradas[0].focus();
      }
    }
  }

  const atajos = [
    { texto: t("selectorFecha.hoy"), dia: hoy },
    { texto: t("selectorFecha.manana"), dia: sumarDias(hoy, 1) },
    { texto: t("selectorFecha.proximaSemana"), dia: proximoLunes(hoy) },
  ];

  return createPortal(
    // El fondo borroso: pulsar en él (y no en la ventana) cierra.
    <div
      className="ventana-fondo"
      onPointerDown={(evento) => evento.target === evento.currentTarget && onCerrar()}
    >
      <div
        className="fecha-hora"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        onKeyDown={alTeclear}
      >
        <header className="fecha-hora__cabecera">
          <h2 id={idTitulo} className="fecha-hora__titulo">
            {t("selectorFecha.titulo")}
          </h2>
          <button
            type="button"
            className="fecha-hora__cerrar"
            onClick={onCerrar}
            aria-label={t("selectorFecha.cerrar")}
            title={t("selectorFecha.cerrar")}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="fecha-hora__atajos">
          {atajos.map(({ texto, dia }) => (
            <button
              key={texto}
              type="button"
              className="atajo"
              aria-pressed={dia === fecha}
              onClick={() => elegirFecha(dia)}
            >
              <span className="atajo__texto">{texto}</span>{" "}
              <span className="atajo__dia">{diaCorto(dia)}</span>
            </button>
          ))}
        </div>

        <div className="calendario">
          <div className="calendario__cabecera">
            <button
              type="button"
              className="calendario__flecha"
              onClick={() => setEnfocado(sumarMeses(enfocado, -1))}
              aria-label={t("selectorFecha.mesAnterior")}
              title={t("selectorFecha.mesAnterior")}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            {/* aria-live: al cambiar de mes, el lector de pantalla lo dice. */}
            <p className="calendario__mes" aria-live="polite">
              {nombreMes(enfocado)}
            </p>
            <button
              type="button"
              className="calendario__flecha"
              onClick={() => setEnfocado(sumarMeses(enfocado, 1))}
              aria-label={t("selectorFecha.mesSiguiente")}
              title={t("selectorFecha.mesSiguiente")}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>

          <table className="calendario__tabla">
            <thead>
              <tr>
                {diasDeLaSemana().map(({ inicial, nombre }) => (
                  <th key={nombre} scope="col" abbr={nombre}>
                    {inicial}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody ref={calendario} onKeyDown={alTeclearCalendario}>
              {semanasDelMes(enfocado).map((semana, numero) => (
                <tr key={numero}>
                  {semana.map((dia, columna) => (
                    <td key={columna}>
                      {dia && (
                        <button
                          type="button"
                          data-dia={dia}
                          className={[
                            "calendario__dia",
                            dia === hoy && "calendario__dia--hoy",
                            dia === fecha && "calendario__dia--elegido",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          // Solo el día con el foco entra en el orden del Tab.
                          tabIndex={dia === enfocado ? 0 : -1}
                          aria-label={nombreDia(dia)}
                          aria-current={dia === hoy ? "date" : undefined}
                          aria-pressed={dia === fecha}
                          onFocus={() => setEnfocado(dia)}
                          onClick={() => elegirFecha(dia)}
                        >
                          {Number(dia.slice(8))}
                        </button>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Un fieldset desactivado desactiva todo lo que lleva dentro. */}
        <fieldset className="fecha-hora__hora" disabled={!fecha}>
          <legend className="fecha-hora__etiqueta">{t("selectorFecha.hora")}</legend>
          {!fecha && <p className="fecha-hora__pista">{t("selectorFecha.primeroFecha")}</p>}

          <div className="fecha-hora__horas">
            <button
              type="button"
              className="atajo"
              aria-pressed={horaActual === null}
              onClick={() => elegirHora(null)}
            >
              {t("selectorFecha.sinHora")}
            </button>
            {HORAS_RAPIDAS.map((rapida) => (
              <button
                key={rapida}
                type="button"
                className="atajo"
                aria-pressed={horaActual === rapida}
                onClick={() => elegirHora(rapida)}
              >
                {formatearHora(rapida)}
              </button>
            ))}
          </div>

          <form className="fecha-hora__otra" onSubmit={ponerOtraHora}>
            <input
              ref={campoHora}
              className="fecha-hora__campo"
              value={otraHora}
              onChange={(evento) => {
                setOtraHora(evento.target.value);
                setHoraNoValida(false);
              }}
              placeholder={horaActual ?? "17:30"}
              aria-label={t("selectorFecha.otraHora")}
              aria-invalid={horaNoValida}
              aria-describedby={horaNoValida ? idError : undefined}
              inputMode="numeric"
              maxLength={5}
            />
            <button type="submit" className="boton-secundario">
              {t("selectorFecha.poner")}
            </button>
          </form>
          {horaNoValida && (
            <p id={idError} className="fecha-hora__error" role="alert">
              {t("selectorFecha.horaNoValida")}
            </p>
          )}
        </fieldset>
      </div>
    </div>,
    document.body,
  );
}
