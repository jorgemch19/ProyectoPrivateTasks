// Pantalla principal: las listas como columnas, una al lado de otra.
// Si no caben, se desplazan en horizontal (spec, apartado 3).
// Las columnas se reordenan arrastrándolas a izquierda y derecha (fase 7C).
import { DndContext, type DragEndEvent } from "@dnd-kit/core";
import { horizontalListSortingStrategy, SortableContext } from "@dnd-kit/sortable";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useBorrarLista, useCrearLista, useListas } from "../api/listas";
import { useReordenarLista } from "../api/orden";
import { useCerrarSesion } from "../api/sesion";
import { Columna } from "../componentes/Columna";
import {
  masCercana,
  soloHorizontal,
  useAccesibilidadArrastre,
  useSensoresArrastre,
} from "../utilidades/arrastre";
import { reordenar } from "../utilidades/reordenar";

export function PantallaTareas() {
  const { t } = useTranslation();
  const listas = useListas();
  // Borrar una lista se hace aquí y no en su columna: la columna desaparece,
  // y lo que hace falta para deshacerlo tiene que seguir en pantalla.
  const borrar = useBorrarLista();
  const reordenarLista = useReordenarLista();

  const ids = listas.data?.map((lista) => lista.id) ?? [];
  const sensores = useSensoresArrastre();
  const accesibilidad = useAccesibilidadArrastre(
    (id) => listas.data?.find((lista) => lista.id === id)?.nombre ?? "",
  );

  /** Al soltar una columna: si ha cambiado de sitio, se guarda (optimista). */
  function alSoltar({ active, over }: DragEndEvent) {
    const lista = listas.data?.find((otra) => otra.id === active.id);
    const resultado = over && reordenar(ids, String(active.id), String(over.id));
    if (lista && resultado) {
      reordenarLista.mutate({ lista, ...resultado });
    }
  }

  return (
    <div className="pantalla">
      <header className="cabecera">
        <h1 className="cabecera__titulo">{t("app.titulo")}</h1>
        <div className="cabecera__acciones">
          <NuevaLista />
          <BotonCerrarSesion />
        </div>
      </header>

      <main className="columnas">
        {listas.isPending && <p className="mensaje">{t("app.cargando")}</p>}

        {listas.isError && (
          <p className="mensaje">
            {t("errores.cargar")}{" "}
            <button type="button" onClick={() => listas.refetch()}>
              {t("errores.reintentar")}
            </button>
          </p>
        )}

        {listas.data?.length === 0 && (
          <p className="mensaje">{t("listas.ninguna")}</p>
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
            {listas.data?.map((lista) => (
              <Columna
                key={lista.id}
                lista={lista}
                listas={listas.data}
                onEliminar={() => borrar.mutate(lista)}
              />
            ))}
          </SortableContext>
        </DndContext>
      </main>
    </div>
  );
}

/** Cierra la sesión de este dispositivo y vuelve al inicio de sesión. */
function BotonCerrarSesion() {
  const { t } = useTranslation();
  const cerrar = useCerrarSesion();

  return (
    <button
      type="button"
      className="boton-secundario"
      onClick={() => cerrar.mutate()}
      disabled={cerrar.isPending}
    >
      {t("sesion.cerrar")}
    </button>
  );
}

/** Botón "Nueva lista" que se convierte en un pequeño formulario. */
function NuevaLista() {
  const { t } = useTranslation();
  const crear = useCrearLista();
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");

  function cerrar() {
    setAbierto(false);
    setNombre("");
  }

  function crearLista(evento: FormEvent) {
    evento.preventDefault();
    const limpio = nombre.trim();
    if (!limpio) {
      return; // spec: nombre vacío → no se crea nada
    }
    crear.mutate(limpio);
    cerrar();
  }

  if (!abierto) {
    return (
      <button type="button" className="boton-principal" onClick={() => setAbierto(true)}>
        {t("listas.nueva")}
      </button>
    );
  }

  return (
    <form className="nueva-lista" onSubmit={crearLista}>
      <input
        autoFocus
        value={nombre}
        onChange={(evento) => setNombre(evento.target.value)}
        onKeyDown={(evento) => evento.key === "Escape" && cerrar()}
        placeholder={t("listas.nombre")}
        aria-label={t("listas.nombre")}
        maxLength={100}
      />
      <button type="submit" className="boton-principal">
        {t("listas.crear")}
      </button>
      <button type="button" className="boton-secundario" onClick={cerrar}>
        {t("listas.cancelar")}
      </button>
    </form>
  );
}
