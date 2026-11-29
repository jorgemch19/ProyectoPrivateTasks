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
import { Plus } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import {
  useCambiarTarea,
  useCrearTarea,
  type CambiosTarea,
  type Tarea,
} from "../api/tareas";

/** Cuánto se espera desde la última tecla para guardar (milisegundos). */
export const PAUSA_GUARDADO = 1000;

type Props = {
  tarea: Tarea;
  onPlegar: () => void;
  /** Las filas de sus subtareas, si tiene (ver GrupoTareas). */
  subtareas?: ReactNode;
};

export function DetalleTarea({ tarea, onPlegar, subtareas }: Props) {
  const { t } = useTranslation();
  const idSubtareas = useId();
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
    if (descripcion !== enviado.current.descripcion) {
      cambios.descripcion = descripcion;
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
      />

      <label className="detalle__etiqueta">
        {t("tareas.descripcion")}
        <textarea
          className="detalle__descripcion"
          value={descripcion}
          onChange={(evento) => setDescripcion(evento.target.value)}
          onBlur={guardar}
          placeholder={t("tareas.descripcionPista")}
          maxLength={5000}
          rows={2}
        />
      </label>

      {/* Fecha y hora se guardan al momento (sin esperar): se eligen de una
          vez, no letra a letra. Sus valores salen de la tarea (la caché). */}
      <div className="detalle__fecha">
        <input
          type="date"
          className="pastilla"
          value={tarea.fecha ?? ""}
          onChange={(evento) => {
            // Mientras se escribe la fecha a medias, el campo vale "": eso no
            // es "quitar la fecha" (para eso está el botón), así que se ignora.
            if (evento.target.value) {
              cambiarAlMomento({ fecha: evento.target.value });
            }
          }}
          aria-label={t("tareas.fecha")}
        />
        <input
          type="time"
          className="pastilla"
          // "18:00:00" → "18:00", que es lo que entiende el campo.
          value={tarea.hora?.slice(0, 5) ?? ""}
          onChange={(evento) => cambiarAlMomento({ hora: evento.target.value || null })}
          disabled={!tarea.fecha} // solo puede haber hora si hay fecha
          aria-label={t("tareas.hora")}
        />
        {tarea.fecha && (
          <button
            type="button"
            className="detalle__quitar"
            onClick={() => cambiarAlMomento({ fecha: null })}
          >
            {t("tareas.quitarFecha")}
          </button>
        )}
      </div>

      {(subtareas || puedeTenerSubtareas) && (
        <section className="detalle__subtareas" aria-labelledby={idSubtareas}>
          <p id={idSubtareas} className="detalle__etiqueta">
            {t("tareas.subtareas")}
          </p>
          {subtareas}
          {puedeTenerSubtareas && (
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
          onClick={() => {
            guardar();
            onPlegar();
          }}
        >
          {t("tareas.plegar")}
        </button>
      </div>
    </div>
  );
}
