// Una columna = una lista: su nombre y cuántas tareas pendientes tiene,
// "Añadir tarea" arriba, las pendientes (cada una con sus subtareas debajo)
// y al final la sección Completadas.
//
// La cabecera tiene el menú de la lista (fase 6): cambiar el nombre (en la
// propia cabecera) y eliminarla (con confirmación).
//
// Fase 8: el icono de la lista, con su color, delante del nombre; y en el
// menú ⋮, "Icono y color", que abre SelectorIconoColor.
//
// Fase 7: el botón ⇅ elige el orden (Mi orden o Fecha), y las tareas
// pendientes se ordenan arrastrándolas. Cada tarea solo se mueve entre sus
// "hermanas": las tareas, entre las tareas; las subtareas, dentro de su tarea.
// La columna entera también se arrastra, desde su cabecera (7C): la zona de
// arrastre de las columnas está en PantallaTareas, y la de sus tareas, aquí
// dentro (dnd-kit permite una zona dentro de otra).
//
// Fase 9D: con algo escrito en el buscador de la cabecera, solo se ven las
// tareas que lo contienen (utilidades/filtro.ts). Mientras, las tareas no se
// arrastran: con tareas escondidas, soltar una "entre otras dos" no dice
// dónde va de verdad.
//
// Fase 14A: en el móvil se ve una columna cada vez, y su icono y su nombre
// van en la cabecera de la pantalla (CabeceraMovil), así que aquí se
// esconden (estilos.css). La columna no se arrastra (decisión 39): deslizar
// el dedo de lado cambia de lista. Las tareas sí se arrastran.
//
// Fase 14D: sin conexión, solo lectura: sin «Añadir tarea», sin menús ⇅
// ni ⋮ y sin arrastrar. Completadas se sigue abriendo.
import { DndContext, type DragEndEvent, type UniqueIdentifier } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useSinConexion } from "../api/conexion";
import { useCambiarLista, type Lista } from "../api/listas";
import { useReordenarTarea } from "../api/orden";
import {
  useCambiarTarea,
  useCrearTarea,
  useEliminarTarea,
  useMoverTarea,
  useTareas,
  type Tarea,
} from "../api/tareas";
import {
  masCercana,
  soloVertical,
  useAccesibilidadArrastre,
  useControlesArrastre,
  useSensoresArrastre,
} from "../utilidades/arrastre";
import { filtrarGrupos } from "../utilidades/filtro";
import { useEsMovil } from "../utilidades/pantalla";
import { reordenar } from "../utilidades/reordenar";
import { agruparTareas, type Grupo } from "../utilidades/subtareas";
import { Completadas } from "./Completadas";
import { Confirmacion } from "./Confirmacion";
import { FilaTarea } from "./FilaTarea";
import { GrupoTareas, type OpcionesFila } from "./GrupoTareas";
import { IlustracionListaVacia, IlustracionTodoHecho } from "./Ilustraciones";
import { IconoLista } from "./IconoLista";
import { MenuLista } from "./MenuLista";
import { MenuOrden } from "./MenuOrden";
import { SelectorIconoColor } from "./SelectorIconoColor";
import { SinCoincidencias } from "./SinCoincidencias";

type Props = {
  lista: Lista;
  /** Todas las listas (también las ocultas), para el menú "Mover a". */
  listas: Lista[];
  /** Eliminar esta lista (ya confirmado). Lo hace PantallaTareas. */
  onEliminar: () => void;
  /** Lo escrito en el buscador de la cabecera ("" si nada). */
  buscado?: string;
};

export function Columna({ lista, listas, onEliminar, buscado = "" }: Props) {
  const { t } = useTranslation();
  const [texto, setTexto] = useState("");
  // Qué tarea está desplegada (solo una por columna), o null si ninguna.
  const [abierta, setAbierta] = useState<string | null>(null);
  const [renombrando, setRenombrando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [eligiendoIcono, setEligiendoIcono] = useState(false);

  const cambiarLista = useCambiarLista();
  const tareas = useTareas(lista.id);
  const crear = useCrearTarea(lista.id);
  const cambiar = useCambiarTarea(lista.id);
  const eliminar = useEliminarTarea(lista.id);
  const mover = useMoverTarea(lista.id);
  const reordenarTarea = useReordenarTarea();
  const otrasListas = listas.filter((otra) => otra.id !== lista.id);

  // El backend manda tareas y subtareas mezcladas: aquí se agrupan.
  // `agrupadas.pendientes` solo tiene tareas principales, así que su número
  // es el del contador de la cabecera (spec: sin contar subtareas).
  const todas = tareas.data ?? [];
  const agrupadas = agruparTareas(todas, lista.modo_orden);
  // Lo que se ve: con el buscador, solo lo que coincide (el contador de la
  // cabecera sigue contando todas).
  const buscando = buscado.trim() !== "";
  const pendientes = filtrarGrupos(agrupadas.pendientes, buscado, abierta);
  const completadas = filtrarGrupos(agrupadas.completadas, buscado, abierta);

  // Las HERMANAS de cada tarea pendiente, en el orden en que se ven: entre
  // ellas se puede mover. Para una tarea, las demás tareas; para una
  // subtarea, las demás subtareas de su tarea.
  const hermanas = new Map<UniqueIdentifier, string[]>();
  const principales = pendientes.map((grupo) => grupo.tarea.id);
  for (const grupo of pendientes) {
    hermanas.set(grupo.tarea.id, principales);
    const ids = grupo.subtareas.map((subtarea) => subtarea.id);
    ids.forEach((id) => hermanas.set(id, ids));
  }

  // La columna se arrastra entre las demás columnas (7C). Este useSortable
  // pertenece a la zona de PantallaTareas, no a la de aquí dentro: la de aquí
  // dentro (el <DndContext> de abajo) todavía no existe en este punto.
  // Mientras se cambia el nombre, no se arrastra; en el móvil, nunca (14A).
  const esMovil = useEsMovil();
  const sinConexion = useSinConexion();
  const columnaArrastrable = !renombrando && !esMovil && !sinConexion;
  const columna = useSortable({ id: lista.id, disabled: !columnaArrastrable });
  const controlesColumna = useControlesArrastre(
    columna,
    t("arrastre.asaLista", { nombre: lista.nombre }),
  );

  const sensores = useSensoresArrastre();
  const accesibilidad = useAccesibilidadArrastre(
    (id) => todas.find((tarea) => tarea.id === id)?.titulo ?? "",
  );

  /** Al soltar: si ha cambiado de sitio, se guarda (cambio optimista). */
  function alSoltar({ active, over }: DragEndEvent) {
    const ids = hermanas.get(active.id);
    if (!over || !ids) {
      return;
    }
    const resultado = reordenar(ids, String(active.id), String(over.id));
    const tarea = todas.find((otra) => otra.id === active.id);
    if (resultado && tarea) {
      reordenarTarea.mutate({ lista, tarea, ...resultado });
    }
  }

  /** Termina de cambiar el nombre: `nombre` es el nuevo, o null si no cambia. */
  function terminarRenombrar(nombre: string | null) {
    setRenombrando(false);
    if (nombre !== null && nombre !== lista.nombre) {
      cambiarLista.mutate({ id: lista.id, cambios: { nombre } });
    }
  }

  /**
   * El texto de la confirmación. Spec: "previa confirmación que dice cuántas
   * tiene". Cuenta las tareas principales (pendientes y completadas), sin las
   * subtareas, como los contadores. Si aún no han llegado, no da un número.
   */
  function textoConfirmacion() {
    if (!tareas.data) {
      return t("listas.eliminarTextoSinNumero");
    }
    const principales = tareas.data.filter((tarea) => tarea.tarea_padre_id === null);
    return t("listas.eliminarTexto", { count: principales.length });
  }

  function anadirTarea(evento: FormEvent) {
    evento.preventDefault(); // que el formulario no recargue la página
    const titulo = texto.trim();
    if (!titulo) {
      return; // spec: título vacío → no se crea nada
    }
    crear.mutate({ titulo });
    setTexto("");
  }

  /**
   * ¿Es favorita esta tarea padre? Las subtareas de una favorita se pintan
   * también en amarillo. Una tarea principal (sin tarea padre): no.
   */
  function esFavorita(tareaPadreId: string | null) {
    return todas.some((otra) => otra.id === tareaPadreId && otra.favorita);
  }

  /** Una tarea y, dentro, sus subtareas con sangría. */
  function pintarGrupo(grupo: Grupo, arrastrable: boolean) {
    return (
      <GrupoTareas
        key={grupo.tarea.id}
        grupo={grupo}
        arrastrable={arrastrable}
        abierta={abierta}
        pintarFila={pintarFila}
      />
    );
  }

  function pintarFila(
    tarea: Tarea,
    { esSubtarea = false, padreTitulo, arrastre, subtareas }: OpcionesFila,
  ) {
    return (
      <FilaTarea
        tarea={tarea}
        esSubtarea={esSubtarea}
        padreTitulo={padreTitulo}
        padreFavorita={esFavorita(tarea.tarea_padre_id)}
        subtareas={subtareas}
        arrastre={arrastre}
        abierta={abierta === tarea.id}
        onAbrir={() => setAbierta(tarea.id)}
        // Solo si sigue siendo la abierta: al pulsar otra tarea, esa se abre
        // antes de que esta se entere de que has pulsado fuera.
        onPlegar={() => setAbierta((actual) => (actual === tarea.id ? null : actual))}
        onCambiar={(cambios) => cambiar.mutate({ id: tarea.id, cambios })}
        onEliminar={() => eliminar.mutate(tarea.id)}
        otrasListas={otrasListas}
        onMover={(destino) => mover.mutate({ tarea, destino })}
      />
    );
  }

  return (
    <section
      ref={columna.setNodeRef}
      className={columna.isDragging ? "columna columna--arrastrando" : "columna"}
      style={{
        transform: CSS.Translate.toString(columna.transform),
        transition: columna.transition,
      }}
      aria-label={lista.nombre}
    >
      {/* La cabecera es lo que se agarra (con el ratón o el dedo); el asa ⠿,
          para el teclado. */}
      <header
        className="columna__cabecera"
        {...(columnaArrastrable ? controlesColumna.propsFila : {})}
      >
        {columnaArrastrable && controlesColumna.asa}
        <div className="columna__titular">
          <IconoLista icono={lista.icono} color={lista.color} />
          {renombrando ? (
            <CampoNombre nombre={lista.nombre} onTerminar={terminarRenombrar} />
          ) : (
            <h2 className="columna__nombre">{lista.nombre}</h2>
          )}
          {!sinConexion && (
            <>
              <MenuOrden
                nombre={lista.nombre}
                modo={lista.modo_orden}
                onElegir={(modo_orden) =>
                  cambiarLista.mutate({ id: lista.id, cambios: { modo_orden } })
                }
              />
              <MenuLista
                nombre={lista.nombre}
                onRenombrar={() => setRenombrando(true)}
                onIconoColor={() => setEligiendoIcono(true)}
                onEliminar={() => setConfirmando(true)}
              />
            </>
          )}
        </div>
        {tareas.data && (
          // Como en el boceto: "4 pendientes · Orden manual".
          <p className="columna__resumen">
            <span>{t("listas.pendientes", { count: agrupadas.pendientes.length })}</span>
            {" · "}
            <span>{t(lista.modo_orden === "fecha" ? "orden.porFecha" : "orden.manual")}</span>
          </p>
        )}
      </header>

      {confirmando && (
        <Confirmacion
          titulo={t("listas.eliminarTitulo", { nombre: lista.nombre })}
          texto={textoConfirmacion()}
          confirmar={t("listas.eliminarConfirmar")}
          onCancelar={() => setConfirmando(false)}
          onConfirmar={() => {
            setConfirmando(false);
            onEliminar();
          }}
        />
      )}

      {eligiendoIcono && (
        <SelectorIconoColor
          lista={lista}
          onCambiar={(cambios) => cambiarLista.mutate({ id: lista.id, cambios })}
          onCerrar={() => setEligiendoIcono(false)}
        />
      )}

      {!sinConexion && (
        <form className="columna__nueva" onSubmit={anadirTarea}>
          <Plus className="columna__mas" size={18} aria-hidden="true" />
          <input
            value={texto}
            onChange={(evento) => setTexto(evento.target.value)}
            placeholder={t("tareas.anadir")}
            aria-label={t("tareas.anadir")}
            maxLength={500}
          />
        </form>
      )}

      <div className="columna__cuerpo">
        {/* Sin conexión y sin copia de esta lista, la petición queda "en
            pausa" hasta que vuelva la red: no está cargando (14D). */}
        {tareas.isPending && (
          <p className="columna__mensaje">
            {tareas.fetchStatus === "paused" ? t("conexion.sinCopia") : t("app.cargando")}
          </p>
        )}

        {/* Con las tareas de la copia, un fallo al recargarlas no se enseña
            aquí: ya lo dice el aviso «Sin conexión» (14D). */}
        {tareas.isError && !tareas.data && (
          <p className="columna__mensaje">
            {t("errores.cargar")}{" "}
            <button type="button" onClick={() => tareas.refetch()}>
              {t("errores.reintentar")}
            </button>
          </p>
        )}

        {/* Estados vacíos, con su ilustración (fase 8): una lista sin
            tareas, y una lista con todas sus tareas hechas. Buscando, en su
            lugar, "Ninguna tarea contiene…" (9D). */}
        {buscando && tareas.data && pendientes.length === 0 && completadas.length === 0 && (
          <SinCoincidencias buscado={buscado} />
        )}

        {!buscando && tareas.data?.length === 0 && (
          <div className="vacio">
            <IlustracionListaVacia />
            <p className="vacio__texto">{t("tareas.ninguna")}</p>
            <p className="vacio__pista">{t("tareas.ningunaPista")}</p>
          </div>
        )}

        {!buscando && tareas.data && tareas.data.length > 0 && pendientes.length === 0 && (
          <div className="vacio">
            <IlustracionTodoHecho />
            <p className="vacio__texto">{t("tareas.todoHecho")}</p>
          </div>
        )}

        {/* La zona de arrastre, solo en vertical. Cada tarea solo se puede
            soltar entre sus hermanas (ver GrupoTareas). */}
        <DndContext
          sensors={sensores}
          collisionDetection={masCercana}
          modifiers={[soloVertical]}
          onDragEnd={alSoltar}
          accessibility={accesibilidad}
        >
          <SortableContext items={principales} strategy={verticalListSortingStrategy}>
            <ul className="columna__tareas">
              {pendientes.map((grupo) => pintarGrupo(grupo, !buscando && !sinConexion))}
            </ul>
          </SortableContext>

          <Completadas cantidad={completadas.length}>
            {completadas.map((grupo) => pintarGrupo(grupo, false))}
          </Completadas>
        </DndContext>
      </div>
    </section>
  );
}

type PropsCampoNombre = {
  nombre: string;
  /** Se llama una sola vez: con el nombre nuevo, o con null si no cambia. */
  onTerminar: (nombre: string | null) => void;
};

/**
 * El nombre de la lista convertido en un campo de texto.
 * - Intro o pulsar fuera: guarda.
 * - Escape: deja el nombre como estaba.
 * - Si lo dejas vacío, se recupera el anterior (spec, apartado 5).
 */
function CampoNombre({ nombre, onTerminar }: PropsCampoNombre) {
  const { t } = useTranslation();
  const [texto, setTexto] = useState(nombre);
  // Al terminar, el campo desaparece y el navegador puede avisar también de
  // que ha perdido el foco (blur). Esto evita terminar dos veces.
  const terminado = useRef(false);

  function terminar(guardar: boolean) {
    if (terminado.current) {
      return;
    }
    terminado.current = true;
    const limpio = texto.trim();
    onTerminar(guardar && limpio ? limpio : null);
  }

  return (
    <form
      className="columna__renombrar"
      onSubmit={(evento) => {
        evento.preventDefault();
        terminar(true);
      }}
    >
      <input
        autoFocus
        className="columna__campo-nombre"
        value={texto}
        onChange={(evento) => setTexto(evento.target.value)}
        onFocus={(evento) => evento.currentTarget.select()}
        onBlur={() => terminar(true)}
        onKeyDown={(evento) => evento.key === "Escape" && terminar(false)}
        aria-label={t("listas.nombre")}
        maxLength={100}
      />
    </form>
  );
}
