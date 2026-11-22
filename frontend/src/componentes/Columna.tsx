// Una columna = una lista: su nombre, "Añadir tarea" arriba y sus tareas.
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import {
  useCompletarTarea,
  useCrearTarea,
  useEliminarTarea,
  useTareas,
} from "../api/tareas";
import { FilaTarea } from "./FilaTarea";

export function Columna({ lista }: { lista: Lista }) {
  const { t } = useTranslation();
  const [texto, setTexto] = useState("");

  const tareas = useTareas(lista.id);
  const crear = useCrearTarea(lista.id);
  const completar = useCompletarTarea(lista.id);
  const eliminar = useEliminarTarea(lista.id);

  function anadirTarea(evento: FormEvent) {
    evento.preventDefault(); // que el formulario no recargue la página
    const titulo = texto.trim();
    if (!titulo) {
      return; // spec: título vacío → no se crea nada
    }
    crear.mutate(titulo);
    setTexto("");
  }

  return (
    <section className="columna" aria-label={lista.nombre}>
      <h2 className="columna__nombre">{lista.nombre}</h2>

      <form className="columna__nueva" onSubmit={anadirTarea}>
        <span className="columna__mas" aria-hidden="true">
          +
        </span>
        <input
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
          placeholder={t("tareas.anadir")}
          aria-label={t("tareas.anadir")}
          maxLength={500}
        />
      </form>

      {tareas.isPending && <p className="columna__mensaje">{t("app.cargando")}</p>}

      {tareas.isError && (
        <p className="columna__mensaje">
          {t("errores.cargar")}{" "}
          <button type="button" onClick={() => tareas.refetch()}>
            {t("errores.reintentar")}
          </button>
        </p>
      )}

      {tareas.data?.length === 0 && (
        <p className="columna__mensaje">{t("tareas.ninguna")}</p>
      )}

      <ul className="columna__tareas">
        {tareas.data?.map((tarea) => (
          <FilaTarea
            key={tarea.id}
            tarea={tarea}
            onCompletar={(completada) =>
              completar.mutate({ id: tarea.id, completada })
            }
            onEliminar={() => eliminar.mutate(tarea.id)}
          />
        ))}
      </ul>
    </section>
  );
}
