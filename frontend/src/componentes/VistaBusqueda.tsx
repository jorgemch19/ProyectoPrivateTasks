// Los resultados de una búsqueda (fase 9C; spec: "busca por título en todas
// las listas, también en las ocultas y en las completadas. Cada resultado
// indica su lista").
//
// - Cada tarea, con la etiqueta de su lista (VistaTareas).
// - Las completadas, en "Completadas (n)", pero abierta: si no, una tarea
//   encontrada podría quedar escondida.
// - Se edita igual que en Favoritas: se despliega ahí mismo.
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import { useBusqueda } from "../api/vistas";
import { IlustracionSinResultados } from "./Ilustraciones";
import { VistaTareas } from "./VistaTareas";

type Props = {
  /** Lo que se busca, ya sin espacios al principio ni al final. */
  texto: string;
  /** Todas las listas, visibles y ocultas. */
  listas: Lista[];
};

export function VistaBusqueda({ texto, listas }: Props) {
  const { t } = useTranslation();
  const busqueda = useBusqueda(texto);

  // Solo la primera vez: después, mientras llega una búsqueda nueva, se
  // siguen viendo los resultados anteriores (keepPreviousData).
  if (busqueda.isPending) {
    return <p className="mensaje">{t("busqueda.buscando")}</p>;
  }

  if (busqueda.isError) {
    return (
      <p className="mensaje">
        {t("errores.cargar")}{" "}
        <button type="button" onClick={() => busqueda.refetch()}>
          {t("errores.reintentar")}
        </button>
      </p>
    );
  }

  return (
    <VistaTareas
      nombre={t("busqueda.resultados")}
      tareas={busqueda.data}
      listas={listas}
      completadasAbiertas
      vacio={
        <div className="vacio">
          <IlustracionSinResultados />
          <p className="vacio__texto">{t("busqueda.ninguna", { texto })}</p>
          <p className="vacio__pista">{t("busqueda.ningunaPista")}</p>
        </div>
      }
    />
  );
}
