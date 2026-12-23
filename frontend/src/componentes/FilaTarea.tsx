// Una tarea: casilla de hecha, título (al pulsarlo se despliega), estrella de
// favorita y menú de tres puntos (Eliminar y Mover a otra lista).
// No habla con el backend: avisa a su columna con onCambiar, onEliminar y
// onMover. (La tarea desplegada sí guarda sola: ver DetalleTarea.)
//
// Fase 8: al completar, una animación breve (el círculo se llena de verde y
// la fila se desvanece) y DESPUÉS la tarea pasa a Completadas. Si el sistema
// pide menos movimiento, se completa al momento, sin animación.
//
// Fase 9: en Favoritas y en la búsqueda, la fila lleva además una etiqueta
// con el icono, el color y el nombre de su lista (`lista`).
//
// Fase 7: si se puede arrastrar, lleva el asa ⠿ y los "escuchadores" de
// arrastre (ver GrupoTareas y utilidades/arrastre.tsx). El <li> lo pone el
// grupo, que es lo que se mueve: la tarea junto con sus subtareas.
//
// Retoques (15E): desplegada, se pliega al pulsar fuera de la fila.
import { CalendarDays, Star } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useSinConexion } from "../api/conexion";
import type { Lista } from "../api/listas";
import type { CambiosTarea, Tarea } from "../api/tareas";
import type { ControlesArrastre } from "../utilidades/arrastre";
import { estaVencida, textoFecha } from "../utilidades/fechas";
import { iconoDe } from "../utilidades/iconos";
import { prefiereMenosMovimiento } from "../utilidades/movimiento";
import { estiloColor } from "../utilidades/paleta";
import { usePulsarFuera } from "../utilidades/pulsarFuera";
import { useAhora } from "../utilidades/reloj";
import { sinLineasVaciasAlrededor } from "../utilidades/texto";
import { DetalleTarea, type ControlDetalle } from "./DetalleTarea";
import { MenuTarea } from "./MenuTarea";

/** Lo que dura la animación al completar, en milisegundos (ver estilos.css). */
export const DURACION_COMPLETAR = 350;

type Props = {
  tarea: Tarea;
  /** Se pinta con sangría, debajo de su tarea padre. */
  esSubtarea?: boolean;
  /** Subtarea completada sola: se muestra "de: <título de la tarea padre>". */
  padreTitulo?: string;
  /**
   * Subtarea cuya tarea padre es favorita: lleva también el fondo amarillo,
   * aunque ella no sea favorita (su estrella sigue como esté).
   */
  padreFavorita?: boolean;
  /** Desplegada: sus subtareas, que se pintan dentro (ver GrupoTareas). */
  subtareas?: ReactNode;
  abierta: boolean;
  onAbrir: () => void;
  onPlegar: () => void;
  onCambiar: (cambios: CambiosTarea) => void;
  onEliminar: () => void;
  /** Las listas a las que se puede mover (todas menos la suya). */
  otrasListas: Lista[];
  onMover: (destino: Lista) => void;
  /** Solo si se puede arrastrar (ni completada ni desplegada). */
  arrastre?: ControlesArrastre;
  /**
   * Fuera de su columna (Favoritas, búsqueda): su lista, para la etiqueta.
   * En las columnas no hace falta: ya se sabe de qué lista es.
   */
  lista?: Lista;
};

export function FilaTarea({
  tarea,
  esSubtarea = false,
  padreTitulo,
  padreFavorita = false,
  subtareas,
  abierta,
  onAbrir,
  onPlegar,
  onCambiar,
  onEliminar,
  otrasListas,
  onMover,
  arrastre,
  lista,
}: Props) {
  const { t } = useTranslation();
  const { titulo, fecha, hora, completada, favorita } = tarea;
  // Las descripciones guardadas antes de la 15E pueden tener líneas vacías
  // alrededor: en la fila no se ven.
  const descripcion = sinLineasVaciasAlrededor(tarea.descripcion);
  // El reloj de la app: al pasar la hora de una tarea de hoy, la fila se
  // redibuja sola y se pone en rojo (fase 8D).
  const { hoy, hora: horaActual } = useAhora();
  const vencida = estaVencida(tarea, hoy, horaActual);
  // Como en el boceto: la fecha de hoy, en verde; la vencida, en rojo (por
  // .tarea--vencida); las demás, en gris.
  const clasesFecha =
    fecha === hoy && !completada && !vencida ? "tarea__fecha tarea__fecha--hoy" : "tarea__fecha";

  // Mientras dura la animación de completar: la casilla ya sale marcada,
  // pero la tarea todavía no ha pasado a Completadas.
  const [completando, setCompletando] = useState(false);
  const temporizador = useRef<number | undefined>(undefined);
  // Si la fila desaparece antes de tiempo (por ejemplo, la borran desde
  // otro sitio), se cancela el temporizador.
  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  function alMarcar(marcada: boolean) {
    // Un segundo clic durante la animación (la casilla ya sale marcada, así
    // que ese clic la desmarca): te has arrepentido. Se cancela y no se
    // envía nada; la tarea sigue pendiente.
    if (completando) {
      window.clearTimeout(temporizador.current);
      setCompletando(false);
      return;
    }
    // Desmarcar no se anima, y con "menos movimiento" tampoco completar.
    if (!marcada || prefiereMenosMovimiento()) {
      onCambiar({ completada: marcada });
      return;
    }
    setCompletando(true);
    temporizador.current = window.setTimeout(() => {
      setCompletando(false);
      onCambiar({ completada: true });
    }, DURACION_COMPLETAR);
  }

  // Desplegada: un clic fuera de la fila (ni en su ventana "Fecha y hora") la
  // pliega. Lo hace DetalleTarea, que antes guarda lo escrito.
  const detalle = useRef<ControlDetalle>(null);
  const fuera = usePulsarFuera(abierta, () => detalle.current?.alPulsarFuera());

  // Las clases deciden los colores en estilos.css. Vencida y favorita a la
  // vez: manda el rojo, y la estrella sigue a la vista (spec, Diseño).
  // Fase 14D: sin conexión, la casilla y la estrella no se pueden pulsar y
  // no hay menú ⋮. La tarea se sigue pudiendo desplegar para leerla.
  const sinConexion = useSinConexion();
  const clases = ["tarea"];
  if (completada) clases.push("tarea--hecha");
  if (favorita) clases.push("tarea--favorita");
  // Una clase aparte, y no "tarea--favorita": la subtarea no ES favorita
  // (no saldrá en la vista Favoritas), solo se pinta como su tarea padre.
  if (padreFavorita && !favorita) clases.push("tarea--padre-favorita");
  if (vencida) clases.push("tarea--vencida");
  if (abierta) clases.push("tarea--abierta");
  if (esSubtarea) clases.push("tarea--subtarea");
  if (completando) clases.push("tarea--completando");

  return (
    <div className={clases.join(" ")} {...arrastre?.propsFila} {...fuera}>
      {arrastre?.asa}
      <input
        type="checkbox"
        className="tarea__casilla"
        checked={completada || completando}
        onChange={(evento) => alMarcar(evento.target.checked)}
        disabled={sinConexion}
        aria-label={
          completada
            ? t("tareas.marcarPendiente", { titulo })
            : t("tareas.marcarHecha", { titulo })
        }
      />

      <div className="tarea__contenido">
        {abierta ? (
          <DetalleTarea ref={detalle} tarea={tarea} onPlegar={onPlegar} subtareas={subtareas} />
        ) : (
          <button
            type="button"
            className="tarea__abrir"
            onClick={onAbrir}
            aria-expanded={false}
            // Con etiqueta de lista, el lector de pantalla también la oye:
            // el aria-label sustituye a lo que hay escrito dentro del botón.
            aria-label={
              lista
                ? t("tareas.abrirEnLista", { titulo, lista: lista.nombre })
                : t("tareas.abrir", { titulo })
            }
          >
            <span className="tarea__titulo">{titulo}</span>
            {padreTitulo && (
              <span className="tarea__de">{t("tareas.de", { titulo: padreTitulo })}</span>
            )}
            {descripcion && (
              // Entera: el CSS la corta a dos líneas, con "…" (fase 8D).
              <span className="tarea__descripcion">{descripcion}</span>
            )}
            {fecha && (
              <span className={clasesFecha}>
                <CalendarDays size={13} aria-hidden="true" />
                {textoFecha(fecha, hora, hoy)}
              </span>
            )}
            {lista && <EtiquetaLista lista={lista} />}
          </button>
        )}
      </div>

      <button
        type="button"
        className="tarea__estrella"
        onClick={() => onCambiar({ favorita: !favorita })}
        aria-pressed={favorita}
        disabled={sinConexion}
        aria-label={t("tareas.favorita", { titulo })}
      >
        {/* Rellena si es favorita; solo el contorno si no. */}
        <Star size={18} fill={favorita ? "currentColor" : "none"} aria-hidden="true" />
      </button>

      {!sinConexion && (
        <MenuTarea
          titulo={titulo}
          otrasListas={otrasListas}
          onEliminar={onEliminar}
          onMover={onMover}
        />
      )}
    </div>
  );
}

/** La lista de una tarea, como una pastilla: su icono y color, y su nombre. */
function EtiquetaLista({ lista }: { lista: Lista }) {
  const { Componente } = iconoDe(lista.icono);
  const { color, backgroundColor } = estiloColor(lista.color);
  return (
    <span className="tarea__lista" style={{ backgroundColor }}>
      <Componente size={12} strokeWidth={2.5} style={{ color }} aria-hidden="true" />
      {lista.nombre}
    </span>
  );
}
