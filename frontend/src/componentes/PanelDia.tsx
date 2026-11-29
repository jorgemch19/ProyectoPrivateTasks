// La vista de día del calendario (fase 11B; spec: "al pulsar un día se abre
// su vista de día, con solo las tareas de ese día"). Como en el boceto, es
// un panel a la derecha de la rejilla: "Viernes, 13 de noviembre", cuántas
// tareas tiene y las tareas.
//
// - Las mismas que en la casilla y en el mismo orden (tareasPorDia): las
//   pendientes de las listas visibles, primero las que tienen hora y las de
//   todo el día al final. Subtareas incluidas, con "de: …".
// - Cada tarea es como en Favoritas (TareaSuelta): casilla, estrella, menú ⋮
//   y desplegar para editar. Al completarla, se va del panel y de la casilla.
// - El buscador también lo filtra. La tarea desplegada se sigue viendo
//   aunque no coincida, para que no desaparezca mientras la editas.
// - Se cierra con la X.
//
// 11C: debajo del título, la caja «Nueva tarea para este día»
// (NuevaTareaDia).
import { X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import type { Tarea } from "../api/tareas";
import { tareasPorDia } from "../utilidades/calendario";
import { textoHoy } from "../utilidades/fechas";
import { coincide } from "../utilidades/filtro";
import { NuevaTareaDia } from "./NuevaTareaDia";
import { TareaSuelta } from "./TareaSuelta";

type Props = {
  /** El día abierto, como "2026-11-13". */
  dia: string;
  /** Las tareas de las listas visibles (las mismas que la rejilla). */
  tareas: Tarea[];
  /** Las listas visibles, de izquierda a derecha. */
  visibles: Lista[];
  /** Todas las listas, también las ocultas, para "Mover a". */
  listas: Lista[];
  /** Lo escrito en el buscador ("" si nada). */
  buscado: string;
  /** La última lista elegida para crear tareas (null = la primera visible). */
  elegida: string | null;
  onElegir: (lista: string) => void;
  onCerrar: () => void;
};

export function PanelDia({
  dia,
  tareas,
  visibles,
  listas,
  buscado,
  elegida,
  onElegir,
  onCerrar,
}: Props) {
  const { t } = useTranslation();
  // Qué tarea está desplegada (solo una a la vez, como en una columna).
  const [abierta, setAbierta] = useState<string | null>(null);

  // Del día `dia` al día `dia`: solo ese. Sin el texto buscado, para poder
  // dejar a la vista la desplegada; se filtra justo después.
  const delDia = tareasPorDia(tareas, visibles, dia, dia).get(dia) ?? [];
  const seVen = delDia.filter((tarea) => tarea.id === abierta || coincide(tarea.titulo, buscado));

  const porId = new Map(visibles.map((lista) => [lista.id, lista]));
  // El título de cada tarea, para el "de: …" de las subtareas.
  const titulos = new Map(tareas.map((tarea) => [tarea.id, tarea.titulo]));

  let vacio: string | null = null;
  if (delDia.length === 0) {
    vacio = t("calendario.nada");
  } else if (seVen.length === 0) {
    vacio = t("busqueda.ninguna", { texto: buscado });
  }

  return (
    <aside id="panel-dia" className="panel-dia" aria-labelledby="panel-dia-titulo">
      <header className="panel-dia__cabecera">
        <div>
          <h2 id="panel-dia-titulo" className="panel-dia__titulo">
            {textoHoy(dia)}
          </h2>
          {seVen.length > 0 && (
            <p className="panel-dia__cuantas">{t("calendario.tareas", { count: seVen.length })}</p>
          )}
        </div>
        <button
          type="button"
          className="panel-dia__cerrar"
          aria-label={t("calendario.cerrarDia")}
          title={t("calendario.cerrarDia")}
          onClick={onCerrar}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <NuevaTareaDia dia={dia} visibles={visibles} elegida={elegida} onElegir={onElegir} />

      {vacio ? (
        <p className="panel-dia__vacio">{vacio}</p>
      ) : (
        <ul className="columna__tareas">
          {seVen.map((tarea) => (
            <li key={tarea.id}>
              <TareaSuelta
                tarea={{
                  ...tarea,
                  padre_titulo: tarea.tarea_padre_id
                    ? (titulos.get(tarea.tarea_padre_id) ?? null)
                    : null,
                }}
                lista={porId.get(tarea.lista_id)!}
                listas={listas}
                abierta={abierta}
                onAbrir={setAbierta}
                onPlegar={() => setAbierta(null)}
              />
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
