// Lo que se ve cuando el buscador no deja ninguna tarea (fase 9D), en una
// columna o en Favoritas: la lupa y "Ninguna tarea contiene «xyz»".
import { useTranslation } from "react-i18next";

import { IlustracionSinResultados } from "./Ilustraciones";

export function SinCoincidencias({ buscado }: { buscado: string }) {
  const { t } = useTranslation();
  return (
    <div className="vacio">
      <IlustracionSinResultados />
      <p className="vacio__texto">{t("busqueda.ninguna", { texto: buscado })}</p>
      <p className="vacio__pista">{t("busqueda.ningunaPista")}</p>
    </div>
  );
}
