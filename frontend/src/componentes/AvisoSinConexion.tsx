// «Sin conexión · Solo puedes ver tus tareas» (fase 14D; spec, apartado 5:
// "Sin conexión → aviso; tareas en solo lectura y edición desactivada").
//
// Una franja encima de la cabecera, mientras no haya conexión
// (api/conexion.ts). Se va sola en cuanto vuelve la red y una petición sale
// bien. «Reintentar» vuelve a pedir lo que se está viendo: sirve cuando hay
// red pero el servidor no contestaba (wifi sin internet, VPS reiniciándose).
import { useQueryClient } from "@tanstack/react-query";
import { CloudOff } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useSinConexion } from "../api/conexion";

export function AvisoSinConexion() {
  const { t } = useTranslation();
  const sinConexion = useSinConexion();
  const clienteQuery = useQueryClient();

  if (!sinConexion) {
    return null;
  }

  return (
    <div className="sin-conexion" role="status">
      <CloudOff size={18} aria-hidden="true" />
      <p className="sin-conexion__texto">
        <strong>{t("conexion.sinConexion")}</strong> · {t("conexion.soloLectura")}
      </p>
      <button
        type="button"
        className="sin-conexion__reintentar"
        // Vuelve a pedir lo que está en pantalla; si contesta, el aviso se va.
        onClick={() => void clienteQuery.refetchQueries({ type: "active" })}
      >
        {t("errores.reintentar")}
      </button>
    </div>
  );
}
