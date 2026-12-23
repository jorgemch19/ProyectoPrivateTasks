// La tarea desplegada: título, descripción, fecha y hora editables, sin botón
// de guardar.
//
// Guardado automático (spec: "se guarda sola"):
// - cuando dejas de escribir durante PAUSA_GUARDADO milisegundos, y
// - al salir de un campo (por ejemplo, al pulsar fuera o en "Plegar").
// Si borras el título, al salir del campo vuelve el anterior (spec, apartado 5).
//
// Subtareas (fase 5): en una tarea principal pendiente hay un campo
// "Añadir subtarea". No sale en una subtarea (solo hay un nivel) ni en una
// tarea completada (el backend no lo permite).
// Fase 8: las subtareas se ven aquí dentro, bajo el título "Subtareas" y
// encima de "Añadir subtarea", como en el boceto (las pinta GrupoTareas).
//
// Fase 8D: la fecha y la hora son "pastillas" como en el boceto ("Hoy",
// "10:00"). Al pulsar una, se abre la ventana "Fecha y hora" (SelectorFecha),
// en el centro de la pantalla, en lugar del selector del navegador.
//
// Retoques (15E): sin fecha, los botones "Hoy" y "Mañana" la ponen de un
// toque. De la descripción se quitan las líneas vacías del principio y del
// final. Y al pulsar fuera de la tarea, se pliega (lo avisa FilaTarea).
import { CalendarDays, Clock, Plus, X } from "lucide-react";
import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
  type Ref,
} from "react";
import { useTranslation } from "react-i18next";

import { useSinConexion } from "../api/conexion";
import {
  useCambiarTarea,
  useCrearTarea,
  type CambiosTarea,
  type Tarea,
} from "../api/tareas";
import { sumarDias } from "../utilidades/calendario";
import { estaVencida, formatearHora, textoFecha } from "../utilidades/fechas";
import { useAhora } from "../utilidades/reloj";
import { sinLineasVaciasAlrededor } from "../utilidades/texto";
import { SelectorFecha } from "./SelectorFecha";

/** Cuánto se espera desde la última tecla para guardar (milisegundos). */
export const PAUSA_GUARDADO = 1000;

/**
 * Al salir de la descripción, cuánto se espera para quitar del cuadro las
 * líneas vacías (milisegundos). Si encogiera al momento, el botón de debajo
 * que estás pulsando se movería antes de soltar el dedo, y el clic se perdería.
 */
const PAUSA_LIMPIAR = 300;

/** Lo que FilaTarea le puede pedir a la tarea desplegada. */
export type ControlDetalle = {
  /** Se ha pulsado fuera: guardar y plegar (si no hay nada a medias). */
  alPulsarFuera: () => void;
};

type Props = {
  tarea: Tarea;
  onPlegar: () => void;
  /** Las filas de sus subtareas, si tiene (ver GrupoTareas). */
  subtareas?: ReactNode;
  ref?: Ref<ControlDetalle>;
};

export function DetalleTarea({ tarea, onPlegar, subtareas, ref }: Props) {
  const { t } = useTranslation();
  const idSubtareas = useId();
  const { hoy, hora: horaActual } = useAhora();
  const vencida = estaVencida(tarea, hoy, horaActual);
  // Una mutación propia: así "Guardando…" y "Cambios guardados" se refieren
  // solo a lo que se escribe aquí, no a la casilla o la estrella.
  const cambiar = useCambiarTarea(tarea.lista_id);
  const crear = useCrearTarea(tarea.lista_id);
  const [subtarea, setSubtarea] = useState("");
  const puedeTenerSubtareas = tarea.tarea_padre_id === null && !tarea.completada;

  // ESTADO LOCAL: lo que hay escrito en los campos ahora mismo. Mientras
  // editas, manda esto y no la caché, para que una recarga de datos no te
  // cambie el texto a mitad de frase.
  const [titulo, setTitulo] = useState(tarea.titulo);
  const [descripcion, setDescripcion] = useState(tarea.descripcion);

  // Lo último que se ha enviado al servidor, para no enviar dos veces lo mismo.
  // Es un useRef y no un useState porque cambiarlo no debe redibujar nada.
  const enviado = useRef({ titulo: tarea.titulo, descripcion: tarea.descripcion });

  /** Envía lo que ha cambiado desde el último envío (si algo ha cambiado). */
  function guardar() {
    const cambios: CambiosTarea = {};
    const tituloLimpio = titulo.trim();
    // Un título vacío no se envía nunca.
    if (tituloLimpio && tituloLimpio !== enviado.current.titulo) {
      cambios.titulo = tituloLimpio;
    }
    // Sin líneas vacías alrededor. Si no la has tocado, no se envía aunque
    // las tenga de antes: abrir una tarea no es cambiarla.
    const descripcionLimpia = sinLineasVaciasAlrededor(descripcion);
    if (
      descripcion !== enviado.current.descripcion &&
      descripcionLimpia !== enviado.current.descripcion
    ) {
      cambios.descripcion = descripcionLimpia;
    }
    if (Object.keys(cambios).length === 0) {
      return;
    }

    const antes = enviado.current;
    enviado.current = { ...antes, ...cambios };
    cambiar.mutate(
      { id: tarea.id, cambios },
      {
        // Si falla, ese envío no cuenta: el siguiente guardado lo repetirá.
        // (Además sale el aviso con "Reintentar".)
        onError: () => {
          enviado.current = antes;
        },
      },
    );
  }

  // Guardar al dejar de escribir ("debounce"). Cada tecla cambia el título o
  // la descripción: React limpia el efecto anterior (cancela su temporizador)
  // y programa uno nuevo. Solo el último llega a cumplirse.
  useEffect(() => {
    const temporizador = setTimeout(guardar, PAUSA_GUARDADO);
    return () => clearTimeout(temporizador);
  }, [titulo, descripcion]); // solo se reprograma cuando cambia lo escrito

  /** Para la fecha y la hora: se envían en cuanto cambian. */
  function cambiarAlMomento(cambios: CambiosTarea) {
    cambiar.mutate({ id: tarea.id, cambios });
  }

  // Fase 14D: sin conexión, se lee pero no se cambia nada.
  const sinConexion = useSinConexion();

  // La ventana "Fecha y hora": cerrada (null) o abierta desde una pastilla.
  const [eligiendo, setEligiendo] = useState<"fecha" | "hora" | null>(null);
  const campoDescripcion = useRef<HTMLTextAreaElement>(null);
  const pastillaFecha = useRef<HTMLButtonElement>(null);
  const pastillaHora = useRef<HTMLButtonElement>(null);

  /** Cierra la ventana y devuelve el foco a la pastilla que la abrió. */
  function cerrarSelector() {
    const pastilla = eligiendo === "hora" ? pastillaHora : pastillaFecha;
    setEligiendo(null);
    pastilla.current?.focus();
  }

  function anadirSubtarea(evento: FormEvent) {
    evento.preventDefault(); // que el formulario no recargue la página
    const titulo = subtarea.trim();
    if (!titulo) {
      return; // título vacío → no se crea nada, como con las tareas
    }
    crear.mutate({ titulo, tareaPadreId: tarea.id });
    setSubtarea("");
  }

  function alSalirDelTitulo() {
    const tituloLimpio = titulo.trim();
    if (!tituloLimpio) {
      setTitulo(enviado.current.titulo); // spec: se recupera el título anterior
      return;
    }
    setTitulo(tituloLimpio);
    guardar();
  }

  /** Guarda y, un poco después, quita del cuadro las líneas vacías. */
  function alSalirDeLaDescripcion() {
    guardar();
    if (descripcion === enviado.current.descripcion) {
      return; // no la has tocado, o ya está limpia
    }
    setTimeout(() => {
      // Si mientras tanto has vuelto al cuadro, estás escribiendo: no se toca.
      if (document.activeElement !== campoDescripcion.current) {
        setDescripcion(sinLineasVaciasAlrededor);
      }
    }, PAUSA_LIMPIAR);
  }

  /** "Hoy" y "Mañana": el botón desaparece, así que el foco va a la pastilla. */
  function ponerFecha(fecha: string) {
    cambiarAlMomento({ fecha });
    pastillaFecha.current?.focus();
  }

  function plegar() {
    guardar();
    onPlegar();
  }

  // Lo que puede llamar FilaTarea con su ref (en vez de un elemento del HTML).
  useImperativeHandle(ref, () => ({
    alPulsarFuera() {
      // Una subtarea a medio escribir se perdería: entonces no se pliega.
      if (!subtarea.trim()) {
        plegar();
      }
    },
  }));

  let estado = "";
  if (cambiar.isPending) {
    estado = t("tareas.guardando");
  } else if (cambiar.isSuccess) {
    estado = t("tareas.guardado");
  }

  return (
    <div className="detalle">
      <input
        className="detalle__titulo"
        value={titulo}
        onChange={(evento) => setTitulo(evento.target.value)}
        onBlur={alSalirDelTitulo}
        aria-label={t("tareas.titulo")}
        maxLength={500}
        autoFocus
        readOnly={sinConexion}
      />

      <label className="detalle__etiqueta">
        {t("tareas.descripcion")}
        <textarea
          ref={campoDescripcion}
          className="detalle__descripcion"
          value={descripcion}
          onChange={(evento) => setDescripcion(evento.target.value)}
          onBlur={alSalirDeLaDescripcion}
          placeholder={t("tareas.descripcionPista")}
          maxLength={5000}
          rows={2}
          readOnly={sinConexion}
        />
      </label>

      {/* Fecha y hora se guardan al momento (sin esperar): se eligen de una
          vez, no letra a letra. Sus valores salen de la tarea (la caché). */}
      <div className="detalle__fecha">
        {/* Sin fecha: hoy o mañana, sin abrir la ventana. */}
        {!tarea.fecha && !sinConexion && (
          <>
            <button
              type="button"
              className="pastilla pastilla--vacia"
              onClick={() => ponerFecha(hoy)}
            >
              {t("fechas.hoy")}
            </button>
            <button
              type="button"
              className="pastilla pastilla--vacia"
              onClick={() => ponerFecha(sumarDias(hoy, 1))}
            >
              {t("fechas.manana")}
            </button>
          </>
        )}

        {/* La pastilla de la fecha: "Hoy", "Mañana", "Viernes"... o, sin
            fecha, "Añadir fecha". En rojo si la tarea está vencida. Abre la
            ventana "Fecha y hora". */}
        <button
          ref={pastillaFecha}
          type="button"
          className={[
            "pastilla",
            !tarea.fecha && "pastilla--vacia",
            vencida && "pastilla--vencida",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-haspopup="dialog"
          onClick={() => setEligiendo("fecha")}
          disabled={sinConexion}
        >
          <CalendarDays size={14} aria-hidden="true" />
          {tarea.fecha ? (
            <>
              {/* El lector de pantalla oye "Fecha: Hoy". El espacio va fuera
                  del span: dentro, al juntar los textos, se perdería. */}
              <span className="solo-lector">{t("tareas.fecha")}:</span>{" "}
              {textoFecha(tarea.fecha, null, hoy)}
            </>
          ) : (
            t("tareas.anadirFecha")
          )}
        </button>

        {/* La pastilla de la hora. Solo puede haber hora si hay fecha: sin
            fecha, se ve apagada y no se puede usar. */}
        <button
          ref={pastillaHora}
          type="button"
          className={[
            "pastilla",
            !tarea.hora && "pastilla--vacia",
            vencida && tarea.hora && "pastilla--vencida",
          ]
            .filter(Boolean)
            .join(" ")}
          aria-haspopup="dialog"
          onClick={() => setEligiendo("hora")}
          disabled={!tarea.fecha || sinConexion}
        >
          <Clock size={14} aria-hidden="true" />
          {tarea.hora ? (
            <>
              <span className="solo-lector">{t("tareas.hora")}:</span>{" "}
              {formatearHora(tarea.hora)}
            </>
          ) : (
            t("tareas.anadirHora")
          )}
        </button>

        {tarea.fecha && !sinConexion && (
          <button
            type="button"
            className="detalle__quitar"
            onClick={() => cambiarAlMomento({ fecha: null })}
            aria-label={t("tareas.quitarFecha")}
            title={t("tareas.quitarFecha")}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {eligiendo && (
        <SelectorFecha
          fecha={tarea.fecha}
          hora={tarea.hora}
          hoy={hoy}
          desde={eligiendo}
          onElegir={(cambios) => {
            cambiarAlMomento(cambios);
            cerrarSelector();
          }}
          onCerrar={cerrarSelector}
        />
      )}

      {(subtareas || puedeTenerSubtareas) && (
        <section className="detalle__subtareas" aria-labelledby={idSubtareas}>
          <p id={idSubtareas} className="detalle__etiqueta">
            {t("tareas.subtareas")}
          </p>
          {subtareas}
          {puedeTenerSubtareas && !sinConexion && (
            <form className="detalle__subtarea" onSubmit={anadirSubtarea}>
              <Plus className="columna__mas" size={16} aria-hidden="true" />
              <input
                value={subtarea}
                onChange={(evento) => setSubtarea(evento.target.value)}
                placeholder={t("tareas.anadirSubtarea")}
                aria-label={t("tareas.anadirSubtarea")}
                maxLength={500}
              />
            </form>
          )}
        </section>
      )}

      <div className="detalle__pie">
        <span className="detalle__estado" role="status">
          {estado}
        </span>
        <button
          type="button"
          className="detalle__plegar"
          onClick={plegar}
        >
          {t("tareas.plegar")}
        </button>
      </div>
    </div>
  );
}
