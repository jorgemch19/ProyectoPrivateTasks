// Una columna = una lista: su nombre y cuántas tareas pendientes tiene,
// "Añadir tarea" arriba, las pendientes (cada una con sus subtareas debajo)
// y al final la sección Completadas.
//
// La cabecera tiene el menú de la lista (fase 6): cambiar el nombre (en la
// propia cabecera) y eliminarla (con confirmación).
import { useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useCambiarLista, type Lista } from "../api/listas";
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
import { Confirmacion } from "./Confirmacion";
import { FilaTarea } from "./FilaTarea";
import { MenuLista } from "./MenuLista";

type Props = {
  lista: Lista;
  /** Todas las listas, para el menú "Mover a" de cada tarea. */
  listas: Lista[];
  /** Eliminar esta lista (ya confirmado). Lo hace PantallaTareas. */
  onEliminar: () => void;
};

export function Columna({ lista, listas, onEliminar }: Props) {
  const { t } = useTranslation();
  const [texto, setTexto] = useState("");
  // Qué tarea está desplegada (solo una por columna), o null si ninguna.
  const [abierta, setAbierta] = useState<string | null>(null);
  const [renombrando, setRenombrando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);

  const cambiarLista = useCambiarLista();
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

  /** Termina de cambiar el nombre: `nombre` es el nuevo, o null si no cambia. */
  function terminarRenombrar(nombre: string | null) {
    setRenombrando(false);
    if (nombre !== null && nombre !== lista.nombre) {
      cambiarLista.mutate({ id: lista.id, nombre });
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
        <div className="columna__titular">
          {renombrando ? (
            <CampoNombre nombre={lista.nombre} onTerminar={terminarRenombrar} />
          ) : (
            <h2 className="columna__nombre">{lista.nombre}</h2>
          )}
          <MenuLista
            nombre={lista.nombre}
            onRenombrar={() => setRenombrando(true)}
            onEliminar={() => setConfirmando(true)}
          />
        </div>
        {tareas.data && (
          <p className="columna__resumen">
            {t("listas.pendientes", { count: pendientes.length })}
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
