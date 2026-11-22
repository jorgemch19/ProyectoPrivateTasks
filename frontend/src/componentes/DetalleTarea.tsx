// La tarea desplegada: título y descripción editables, sin botón de guardar.
//
// Guardado automático (spec: "se guarda sola"):
// - cuando dejas de escribir durante PAUSA_GUARDADO milisegundos, y
// - al salir de un campo (por ejemplo, al pulsar fuera o en "Plegar").
// Si borras el título, al salir del campo vuelve el anterior (spec, apartado 5).
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { useCambiarTarea, type CambiosTarea, type Tarea } from "../api/tareas";

/** Cuánto se espera desde la última tecla para guardar (milisegundos). */
export const PAUSA_GUARDADO = 1000;

type Props = {
  tarea: Tarea;
  onPlegar: () => void;
};

export function DetalleTarea({ tarea, onPlegar }: Props) {
  const { t } = useTranslation();
  // Una mutación propia: así "Guardando…" y "Cambios guardados" se refieren
  // solo a lo que se escribe aquí, no a la casilla o la estrella.
  const cambiar = useCambiarTarea(tarea.lista_id);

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
