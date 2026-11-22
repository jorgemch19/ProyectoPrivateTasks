// Una columna = una lista: su nombre y cuántas tareas pendientes tiene,
// "Añadir tarea" arriba, las pendientes y al final la sección Completadas.
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import {
  useCambiarTarea,
  useCrearTarea,
  useEliminarTarea,
  useTareas,
  type Tarea,
} from "../api/tareas";
import { Completadas } from "./Completadas";
import { FilaTarea } from "./FilaTarea";

export function Columna({ lista }: { lista: Lista }) {
  const { t } = useTranslation();
  const [texto, setTexto] = useState("");
  // Qué tarea está desplegada (solo una por columna), o null si ninguna.
  const [abierta, setAbierta] = useState<string | null>(null);

  const tareas = useTareas(lista.id);
  const crear = useCrearTarea(lista.id);
  const cambiar = useCambiarTarea(lista.id);
  const eliminar = useEliminarTarea(lista.id);

  // Las tareas ya llegan ordenadas: pendientes primero, completadas al final.
  const todas = tareas.data ?? [];
  const pendientes = todas.filter((tarea) => !tarea.completada);
  const completadas = todas.filter((tarea) => tarea.completada);

  function anadirTarea(evento: FormEvent) {
    evento.preventDefault(); // que el formulario no recargue la página
    const titulo = texto.trim();
    if (!titulo) {
      return; // spec: título vacío → no se crea nada
    }
    crear.mutate(titulo);
    setTexto("");
  }

  function pintarFila(tarea: Tarea) {
    return (
      <FilaTarea
        key={tarea.id}
        tarea={tarea}
        abierta={abierta === tarea.id}
        onAbrir={() => setAbierta(tarea.id)}
        onPlegar={() => setAbierta(null)}
        onCambiar={(cambios) => cambiar.mutate({ id: tarea.id, cambios })}
        onEliminar={() => eliminar.mutate(tarea.id)}
      />
    );
  }

  return (
    <section className="columna" aria-label={lista.nombre}>
      <header className="columna__cabecera">
        <h2 className="columna__nombre">{lista.nombre}</h2>
        {tareas.data && (
          <p className="columna__resumen">
            {t("listas.pendientes", { count: pendientes.length })}
          </p>
        )}
      </header>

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

      <div className="columna__cuerpo">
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

        <ul className="columna__tareas">{pendientes.map(pintarFila)}</ul>

        <Completadas cantidad={completadas.length}>
          {completadas.map(pintarFila)}
        </Completadas>
      </div>
    </section>
  );
}
