// Sección "Completadas (n)" al final de cada columna.
// Spec: plegable y cerrada por defecto. Si no hay completadas, no se muestra.
// En los resultados de una búsqueda (fase 9C) empieza abierta, para que no
// se escondan resultados.
import { ChevronRight } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

type Props = {
  cantidad: number;
  /** Las filas de las tareas completadas (se pintan solo si está abierta). */
  children: ReactNode;
  /** ¿Empieza abierta? Por defecto, no (como en las columnas). */
  abiertaAlEmpezar?: boolean;
};

export function Completadas({ cantidad, children, abiertaAlEmpezar = false }: Props) {
  const { t } = useTranslation();
  const [abierta, setAbierta] = useState(abiertaAlEmpezar);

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
        {/* Apunta a la derecha; abierta, gira hacia abajo (estilos.css). */}
        <ChevronRight className="completadas__flecha" size={16} aria-hidden="true" />
        {t("tareas.completadas", { n: cantidad })}
      </button>
      {abierta && <ul className="columna__tareas">{children}</ul>}
    </div>
  );
}
