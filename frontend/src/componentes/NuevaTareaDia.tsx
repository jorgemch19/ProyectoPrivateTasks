// «Nueva tarea para este día» (fase 11C), arriba del panel del día, como en
// el boceto: el título, la lista y Añadir. Spec: "desde la vista de día se
// pueden crear tareas con esa fecha, eligiendo antes la lista".
//
// - Solo se eligen listas visibles (decisión 30): la tarea sale así en la
//   casilla, en el panel y en su columna. Por defecto, la primera; después,
//   la última elegida (la recuerda el estado del calendario, hasta recargar).
//   Si la elegida deja de estar visible, vuelve a la primera.
// - La tarea nace con la fecha del día y sin hora (POST /api/tasks con
//   `fecha`, 11A).
// - Título vacío: no se crea nada. Si el servidor falla, el aviso de siempre
//   con Reintentar (useCrearTarea).
// - Tras añadirla, el campo se vacía y el cursor se queda en él, para
//   escribir otra.
import { Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useSinConexion } from "../api/conexion";
import type { Lista } from "../api/listas";
import { useCrearTarea } from "../api/tareas";

type Props = {
  /** El día del panel, como "2026-11-13". */
  dia: string;
  /** Las listas visibles, de izquierda a derecha. */
  visibles: Lista[];
  /** La última lista elegida (null = ninguna todavía). */
  elegida: string | null;
  onElegir: (lista: string) => void;
};

export function NuevaTareaDia({ dia, visibles, elegida, onElegir }: Props) {
  const { t } = useTranslation();
  const [texto, setTexto] = useState("");
  // Una "referencia" al campo de texto, para devolverle el cursor.
  const campo = useRef<HTMLInputElement>(null);

  // La elegida, si sigue visible; si no, la primera.
  const lista = visibles.find((otra) => otra.id === elegida) ?? visibles[0];
  // Los hooks no pueden ir dentro de un "if": sin listas se prepara con ""
  // y no se usa nunca.
  const crear = useCrearTarea(lista?.id ?? "");

  if (!lista) {
    return <p className="nueva-dia nueva-dia--sin-listas">{t("calendario.sinListas")}</p>;
  }

  function anadir(evento: FormEvent) {
    evento.preventDefault(); // que el formulario no recargue la página
    const titulo = texto.trim();
    if (titulo) {
      crear.mutate({ titulo, fecha: dia });
      setTexto("");
    }
    // Si has pulsado Añadir, el cursor estaba en el botón: vuelve al campo.
    campo.current?.focus();
  }

  const sinConexion = useSinConexion();

  return (
    <form className="nueva-dia" onSubmit={anadir}>
      {/* Fase 14D: sin conexión, todo desactivado (un fieldset desactiva
          de una vez todo lo que lleva dentro). */}
      <fieldset className="nueva-dia__campos" disabled={sinConexion}>
        <label className="nueva-dia__etiqueta" htmlFor="nueva-dia-titulo">
          {t("calendario.nuevaTarea")}
        </label>
        <input
          id="nueva-dia-titulo"
          ref={campo}
          className="nueva-dia__titulo"
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
          placeholder={t("calendario.escribeTitulo")}
          maxLength={500}
          autoComplete="off"
        />

        <label className="nueva-dia__etiqueta" htmlFor="nueva-dia-lista">
          {t("calendario.lista")}
        </label>
        <div className="nueva-dia__fila">
          <select
            id="nueva-dia-lista"
            className="nueva-dia__lista"
            value={lista.id}
            onChange={(evento) => onElegir(evento.target.value)}
          >
            {visibles.map((otra) => (
              <option key={otra.id} value={otra.id}>
                {otra.nombre}
              </option>
            ))}
          </select>
          <button type="submit" className="boton-principal nueva-dia__anadir">
            <Plus size={16} aria-hidden="true" />
            {t("calendario.anadir")}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
