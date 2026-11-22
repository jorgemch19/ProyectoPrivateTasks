// Sección "Completadas (n)" al final de cada columna.
// Spec: plegable y cerrada por defecto. Si no hay completadas, no se muestra.
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

type Props = {
  cantidad: number;
  /** Las filas de las tareas completadas (se pintan solo si está abierta). */
  children: ReactNode;
};

export function Completadas({ cantidad, children }: Props) {
  const { t } = useTranslation();
  const [abierta, setAbierta] = useState(false);

  if (cantidad === 0) {
    return null;
  }

  return (
    <div className="completadas">
      <button
        type="button"
        className="completadas__boton"
        onClick={() => setAbierta(!abierta)}
        aria-expanded={abierta}
      >
        <span className="completadas__flecha" aria-hidden="true">
          {abierta ? "▾" : "▸"}
        </span>
        {t("tareas.completadas", { n: cantidad })}
      </button>
      {abierta && <ul className="columna__tareas">{children}</ul>}
    </div>
  );
}
