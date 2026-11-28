// Una columna = una lista: su nombre y cuántas tareas pendientes tiene,
// "Añadir tarea" arriba, las pendientes (cada una con sus subtareas debajo)
// y al final la sección Completadas.
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import {
  useCambiarTarea,
  useCrearTarea,
  useEliminarTarea,
  useMoverTarea,
  useTareas,
  type Tarea,
} from "../api/tareas";
import { agruparTareas, type Grupo } from "../utilidades/subtareas";
import { Completadas } from "./Completadas";
import { FilaTarea } from "./FilaTarea";

type Props = {
  lista: Lista;
  /** Todas las listas, para el menú "Mover a" de cada tarea. */
  listas: Lista[];
};

export function Columna({ lista, listas }: Props) {
  const { t } = useTranslation();
  const [texto, setTexto] = useState("");
  // Qué tarea está desplegada (solo una por columna), o null si ninguna.
  const [abierta, setAbierta] = useState<string | null>(null);

  const tareas = useTareas(lista.id);
  const crear = useCrearTarea(lista.id);
  const cambiar = useCambiarTarea(lista.id);
  const eliminar = useEliminarTarea(lista.id);
  const mover = useMoverTarea(lista.id);
  const otrasListas = listas.filter((otra) => otra.id !== lista.id);

  // El backend manda tareas y subtareas mezcladas: aquí se agrupan.
  // `pendientes` solo tiene tareas principales, así que su número es el del
  // contador de la cabecera (spec: sin contar subtareas).
  const todas = tareas.data ?? [];
  const { pendientes, completadas } = agruparTareas(todas);

  function anadirTarea(evento: FormEvent) {
    evento.preventDefault(); // que el formulario no recargue la página
    const titulo = texto.trim();
    if (!titulo) {
      return; // spec: título vacío → no se crea nada
    }
    crear.mutate({ titulo });
    setTexto("");
  }

  /** Una fila de primer nivel y, debajo, sus subtareas con sangría. */
  function pintarGrupo(grupo: Grupo) {
    return [
      pintarFila(grupo.tarea, { padreTitulo: grupo.padreTitulo }),
      ...grupo.subtareas.map((subtarea) => pintarFila(subtarea, { esSubtarea: true })),
    ];
  }

  function pintarFila(
    tarea: Tarea,
    { esSubtarea = false, padreTitulo }: { esSubtarea?: boolean; padreTitulo?: string },
  ) {
    return (
      <FilaTarea
        key={tarea.id}
        tarea={tarea}
        esSubtarea={esSubtarea}
        padreTitulo={padreTitulo}
        abierta={abierta === tarea.id}
        onAbrir={() => setAbierta(tarea.id)}
        onPlegar={() => setAbierta(null)}
        onCambiar={(cambios) => cambiar.mutate({ id: tarea.id, cambios })}
        onEliminar={() => eliminar.mutate(tarea.id)}
        otrasListas={otrasListas}
        onMover={(destino) => mover.mutate({ tarea, destino })}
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

        {/* flatMap: cada grupo da varias filas (la tarea y sus subtareas), y
            todas van seguidas en la misma lista. */}
        <ul className="columna__tareas">{pendientes.flatMap(pintarGrupo)}</ul>

        <Completadas cantidad={completadas.length}>
          {completadas.flatMap(pintarGrupo)}
        </Completadas>
      </div>
    </section>
  );
}
