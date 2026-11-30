// La vista Favoritas (fase 9; spec: "una vista que se abre desde el panel
// izquierdo y reúne las tareas con estrella de todas las listas").
//
// - También las de las listas ocultas (spec, apartado 2).
// - La marcada más recientemente, primero; las completadas, en
//   "Completadas (n)" (decisión 15).
// - Desde aquí no se crean tareas (spec): no hay "Añadir tarea".
// - Con algo en el buscador, solo las que lo contienen (fase 9D).
import { useTranslation } from "react-i18next";

import type { Lista } from "../api/listas";
import { useFavoritas } from "../api/vistas";
import { IlustracionSinFavoritas } from "./Ilustraciones";
import { VistaTareas } from "./VistaTareas";

type Props = {
  /** Todas las listas, visibles y ocultas. */
  listas: Lista[];
  /** Lo escrito en el buscador ("" si nada). */
  buscado: string;
};

export function VistaFavoritas({ listas, buscado }: Props) {
  const { t } = useTranslation();
  const favoritas = useFavoritas();

  if (favoritas.isPending) {
    return <p className="mensaje">{t("app.cargando")}</p>;
  }

  // Con las favoritas de la copia, un fallo al recargarlas no se enseña aquí:
  // ya lo dice el aviso «Sin conexión» (fase 14D).
  if (!favoritas.data) {
    return (
      <p className="mensaje">
        {t("errores.cargar")}{" "}
        <button type="button" onClick={() => favoritas.refetch()}>
          {t("errores.reintentar")}
        </button>
      </p>
    );
  }

  return (
    <VistaTareas
      nombre={t("panel.favoritas")}
      tareas={favoritas.data}
      listas={listas}
      buscado={buscado}
      vacio={
        <div className="vacio">
          <IlustracionSinFavoritas />
          <p className="vacio__texto">{t("favoritas.ninguna")}</p>
          <p className="vacio__pista">{t("favoritas.ningunaPista")}</p>
        </div>
      }
    />
  );
}
