// Pantalla principal: el panel izquierdo (fase 8) y, a su derecha, las listas
// VISIBLES como columnas, una al lado de otra. Si no caben, se desplazan en
// horizontal (spec, apartado 3). Las ocultas solo están en el panel.
// Arriba, como en el boceto: "Tareas" y "Viernes, 30 de octubre · 2 tareas
// para hoy". Sin ninguna lista, el mensaje de primera vez (PrimeraVez).
// Las columnas se reordenan arrastrándolas a izquierda y derecha (fase 7C).
//
// Fase 9: según la dirección (utilidades/navegacion.ts), en lugar de las
// columnas se ve la vista Favoritas. El panel izquierdo sigue igual.
// 9D: con algo escrito en el buscador (arriba a la derecha), en la misma
// pantalla solo se ven las tareas que lo contienen: en Tareas, las columnas;
// en Favoritas, las favoritas. Con la X o Escape se ven todas otra vez.
// Fase 10: con #calendario, el calendario del mes o de la semana
// (componentes/VistaCalendario.tsx), con ‹ Hoy › y Mes | Semana en la
// cabecera.
// Fase 12: con #ajustes, los ajustes (componentes/VistaAjustes.tsx). Ahí no
// hay tareas que buscar, así que la cabecera no tiene buscador.
import { DndContext, type DragEndEvent } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useBorrarLista, useListas, type Lista } from "../api/listas";
import { useReordenarLista } from "../api/orden";
import { useTareasDeListas } from "../api/tareas";
import { Buscador } from "../componentes/Buscador";
import { Columna } from "../componentes/Columna";
import { PanelIzquierdo } from "../componentes/PanelIzquierdo";
import { PrimeraVez } from "../componentes/PrimeraVez";
import { VistaAjustes } from "../componentes/VistaAjustes";
import {
  BotonesCalendario,
  CALENDARIO_INICIAL,
  TituloCalendario,
  VistaCalendario,
} from "../componentes/VistaCalendario";
import { VistaFavoritas } from "../componentes/VistaFavoritas";
import {
  masCercana,
  soloHorizontal,
  useAccesibilidadArrastre,
  useSensoresArrastre,
} from "../utilidades/arrastre";
import { contarParaHoy, textoHoy } from "../utilidades/fechas";
import { useVista } from "../utilidades/navegacion";
import { colocarDespues, reordenar } from "../utilidades/reordenar";
import { useAhora } from "../utilidades/reloj";

export function PantallaTareas() {
  const { t } = useTranslation();
  const listas = useListas();
  // Borrar una lista se hace aquí y no en su columna: la columna desaparece,
  // y lo que hace falta para deshacerlo tiene que seguir en pantalla.
  const borrar = useBorrarLista();
  const reordenarLista = useReordenarLista();
  const vista = useVista();

  // Lo escrito en el buscador. Va con la pantalla en la que lo escribiste:
  // si cambias de pantalla (o pulsas Atrás), la búsqueda se borra sola, sin
  // necesidad de un efecto, porque ya no es "de" la pantalla actual.
  const [busqueda, setBusqueda] = useState({ vista, texto: "" });
  const texto = busqueda.vista === vista ? busqueda.texto : "";
  // Lo que se busca, sin espacios a los lados. Se filtra en el navegador,
  // al instante: no hace falta esperar a que dejes de teclear.
  const buscado = texto.trim();

  function buscar(nuevo: string) {
    setBusqueda({ vista, texto: nuevo });
  }

  // Fase 10: qué se ve en el calendario (Mes o Semana, y cuál). Va aquí
  // porque lo usan la cabecera y la rejilla (ver componentes/
  // VistaCalendario.tsx). Si sales del calendario y vuelves, sigue igual;
  // al recargar, vuelve al mes de hoy.
  const [calendario, setCalendario] = useState(CALENDARIO_INICIAL);

  const todas = listas.data ?? [];
  const visibles = todas.filter((lista) => lista.visible);
  const ids = visibles.map((lista) => lista.id);
  const sensores = useSensoresArrastre();
  const accesibilidad = useAccesibilidadArrastre(
    (id) => todas.find((lista) => lista.id === id)?.nombre ?? "",
  );

  /**
   * Al soltar una columna: si ha cambiado de sitio, se guarda (optimista).
   * Solo se arrastra entre las visibles, pero el nuevo orden se calcula con
   * TODAS (colocarDespues), como en el backend: si no, las ocultas se
   * desordenarían en el panel hasta que respondiera el servidor.
   */
  function alSoltar({ active, over }: DragEndEvent) {
    const lista = todas.find((otra) => otra.id === active.id);
    const resultado = over && reordenar(ids, String(active.id), String(over.id));
    if (lista && resultado) {
      const orden = colocarDespues(
        todas.map((otra) => otra.id),
        lista.id,
        resultado.despuesDe,
      );
      reordenarLista.mutate({ lista, orden, despuesDe: resultado.despuesDe });
    }
  }

  // Mientras llegan las listas, o si no se han podido cargar. Lo comparten
  // las dos pantallas: Favoritas también necesita las listas (para la
  // etiqueta de cada tarea).
  const estadoListas = (
    <>
      {listas.isPending && <p className="mensaje">{t("app.cargando")}</p>}

      {listas.isError && (
        <p className="mensaje">
          {t("errores.cargar")}{" "}
          <button type="button" onClick={() => listas.refetch()}>
            {t("errores.reintentar")}
          </button>
        </p>
      )}
    </>
  );

  // Qué se ve debajo de la cabecera: Favoritas, el calendario o las columnas.
  let titulo: ReactNode;
  let subtitulo: ReactNode = null;
  // Botones de la cabecera, a la izquierda del buscador (los del calendario).
  let acciones: ReactNode = null;
  let contenido: ReactNode;

  if (vista === "ajustes") {
    titulo = t("ajustes.titulo");
    subtitulo = <p className="cabecera__subtitulo">{t("ajustes.subtitulo")}</p>;
    contenido = (
      <main className="vistas">
        <VistaAjustes />
      </main>
    );
  } else if (vista === "calendario") {
    titulo = <TituloCalendario estado={calendario} />;
    acciones = <BotonesCalendario estado={calendario} onCambiar={setCalendario} />;
    contenido = (
      <main className="calendario">
        {estadoListas}
        {listas.data && (
          <VistaCalendario
            estado={calendario}
            onCambiar={setCalendario}
            listas={todas}
            buscado={buscado}
          />
        )}
      </main>
    );
  } else if (vista === "favoritas") {
    titulo = t("panel.favoritas");
    subtitulo = <p className="cabecera__subtitulo">{t("favoritas.subtitulo")}</p>;
    contenido = (
      <main className="vistas">
        {estadoListas}
        {listas.data && <VistaFavoritas listas={todas} buscado={buscado} />}
      </main>
    );
  } else {
    titulo = t("panel.tareas");
    subtitulo = <Subtitulo visibles={visibles} />;
    contenido = (
      <main className="columnas">
        {estadoListas}

        {listas.data?.length === 0 && <PrimeraVez />}

        {todas.length > 0 && visibles.length === 0 && (
          <p className="mensaje">{t("listas.todasOcultas")}</p>
        )}

        {/* La zona de arrastre de las columnas, solo en horizontal. Si
            llevas una al borde, la fila de columnas se desplaza sola. */}
        <DndContext
          sensors={sensores}
          collisionDetection={masCercana}
          modifiers={[soloHorizontal]}
          onDragEnd={alSoltar}
          accessibility={accesibilidad}
        >
          <SortableContext items={ids} strategy={horizontalListSortingStrategy}>
            {visibles.map((lista) => (
              <Columna
                key={lista.id}
                lista={lista}
                listas={todas}
                onEliminar={() => borrar.mutate(lista)}
                buscado={buscado}
              />
            ))}
          </SortableContext>
        </DndContext>
      </main>
    );
  }

  return (
    <div className="app">
      {/* Al pulsar una pantalla en el panel, se borra la búsqueda: así,
          "Tareas" te lleva a las columnas aunque ya estuvieras en Tareas. */}
      <PanelIzquierdo listas={todas} onPantalla={() => buscar("")} />

      <div className="pantalla">
        {/* La cabecera es la misma en todas las pantallas: solo cambian sus
            textos y, en el calendario, los botones ‹ Hoy ›. Así el buscador
            está siempre en el mismo sitio y no se vuelve a crear. */}
        <header className="cabecera">
          <div>
            <h1 className="cabecera__titulo">{titulo}</h1>
            {subtitulo}
          </div>
          <div className="cabecera__acciones">
            {acciones}
            {vista !== "ajustes" && <Buscador texto={texto} onCambiar={buscar} />}
          </div>
        </header>

        {contenido}
      </div>
    </div>
  );
}

/**
 * "Viernes, 30 de octubre · 2 tareas para hoy". Cuenta las tareas de las
 * listas visibles, las mismas que se ven en las columnas (useTareasDeListas
 * comparte la caché con ellas, así que no hay más peticiones).
 */
function Subtitulo({ visibles }: { visibles: Lista[] }) {
  const { t } = useTranslation();
  // El reloj de la app: a medianoche, la cabecera pasa sola al día siguiente.
  const { hoy } = useAhora();
  const paraHoy = contarParaHoy(useTareasDeListas(visibles), hoy);

  return (
    <p className="cabecera__subtitulo">
      {textoHoy(hoy)}
      {visibles.length > 0 && <> · {t("cabecera.paraHoy", { count: paraHoy })}</>}
    </p>
  );
}
