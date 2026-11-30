// La cabecera en el móvil (fase 14A), como en el boceto «Tareas · móvil»:
//
//   ☰      [icono] Universidad      🔍
//               ● ○ ○
//
// - ☰ abre el menú (el panel izquierdo, que en el móvil no cabe al lado).
// - En Tareas, el título es la lista que estás viendo, y los puntos dicen
//   cuál es de cuántas. Pulsar un punto lleva a esa lista.
// - La lupa abre el buscador de siempre a todo el ancho; la flecha ← lo
//   cierra y borra la búsqueda.
import { ArrowLeft, Menu, Search } from "lucide-react";
import { useState, type ReactNode, type Ref } from "react";
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import { Buscador } from "./Buscador";

type Props = {
  titulo: ReactNode;
  onAbrirMenu: () => void;
  /** El botón ☰: al cerrar el menú, el foco vuelve a él. */
  refMenu: Ref<HTMLButtonElement>;
  /** El buscador. Sin esto (en Ajustes), no hay lupa. */
  busqueda?: { texto: string; onCambiar: (texto: string) => void };
  /** Los puntos de las listas (solo en Tareas). */
  puntos?: { listas: Lista[]; actual: number; onIr: (indice: number) => void };
  /** Botones debajo del título (los del calendario). */
  acciones?: ReactNode;
};

export function CabeceraMovil({
  titulo,
  onAbrirMenu,
  refMenu,
  busqueda,
  puntos,
  acciones,
}: Props) {
  const { t } = useTranslation();
  const [buscando, setBuscando] = useState(false);
  // Si hay algo escrito, el buscador sigue abierto (por ejemplo, al volver
  // de otra pantalla con la misma búsqueda).
  const conBuscador = busqueda && (buscando || busqueda.texto !== "");

  function cerrarBuscador() {
    busqueda?.onCambiar("");
    setBuscando(false);
  }

  return (
    <header className="cabecera-movil">
      <div className="cabecera-movil__fila">
        {conBuscador ? (
          <>
            <button
              type="button"
              className="boton-icono"
              aria-label={t("busqueda.cerrar")}
              title={t("busqueda.cerrar")}
              onClick={cerrarBuscador}
            >
              <ArrowLeft size={22} aria-hidden="true" />
            </button>
            {/* El título sigue ahí para el lector de pantalla. */}
            <h1 className="solo-lector">{titulo}</h1>
            <Buscador texto={busqueda.texto} onCambiar={busqueda.onCambiar} autoFocus />
          </>
        ) : (
          <>
            <button
              ref={refMenu}
              type="button"
              className="boton-icono"
              aria-label={t("panel.abrirMenu")}
              title={t("panel.abrirMenu")}
              onClick={onAbrirMenu}
            >
              <Menu size={22} aria-hidden="true" />
            </button>
            <h1 className="cabecera-movil__titulo">{titulo}</h1>
            {busqueda ? (
              <button
                type="button"
                className="boton-icono"
                aria-label={t("busqueda.buscar")}
                title={t("busqueda.buscar")}
                onClick={() => setBuscando(true)}
              >
                <Search size={22} aria-hidden="true" />
              </button>
            ) : (
              // Un hueco del mismo ancho, para que el título siga centrado.
              <span className="cabecera-movil__hueco" aria-hidden="true" />
            )}
          </>
        )}
      </div>

      {puntos && puntos.listas.length > 1 && (
        <nav className="puntos" aria-label={t("panel.listas")}>
          {puntos.listas.map((lista, indice) => (
            <button
              key={lista.id}
              type="button"
              className="puntos__punto"
              aria-label={t("panel.irALista", { nombre: lista.nombre })}
              aria-current={indice === puntos.actual ? "true" : undefined}
              onClick={() => puntos.onIr(indice)}
            />
          ))}
        </nav>
      )}

      {acciones && <div className="cabecera-movil__acciones">{acciones}</div>}
    </header>
  );
}
