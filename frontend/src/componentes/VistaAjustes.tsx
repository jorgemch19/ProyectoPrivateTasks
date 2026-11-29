// La pantalla Ajustes (fase 12), con #ajustes en la dirección.
//
// 12B: Apariencia (tema claro, oscuro o automático). Llegarán Idioma (12C),
// Zona horaria (12D) y Dispositivos conectados (12E); Importar y Exportar,
// en la fase 13.
//
// Cada elección se guarda al momento en el servidor (useCambiarAjustes, con
// cambio optimista), sin botón de guardar, como las tareas.
import { Moon, Sun, SunMoon, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { TEMAS, useAjustes, useCambiarAjustes, type Tema } from "../api/ajustes";

const ICONOS_TEMA: Record<Tema, LucideIcon> = {
  claro: Sun,
  oscuro: Moon,
  automatico: SunMoon,
};

export function VistaAjustes() {
  const { t } = useTranslation();
  const ajustes = useAjustes();
  const cambiar = useCambiarAjustes();
  const idApariencia = useId();

  if (ajustes.isPending) {
    return <p className="mensaje">{t("app.cargando")}</p>;
  }

  if (ajustes.isError) {
    return (
      <p className="mensaje">
        {t("errores.cargar")}{" "}
        <button type="button" onClick={() => ajustes.refetch()}>
          {t("errores.reintentar")}
        </button>
      </p>
    );
  }

  const { tema } = ajustes.data;

  return (
    <div className="ajustes">
      <section className="ajustes__seccion" aria-labelledby={idApariencia}>
        <h2 id={idApariencia} className="ajustes__titulo">
          {t("ajustes.apariencia")}
        </h2>

        {/* Tres botones de opción (radio): solo uno puede estar elegido.
            El <fieldset> los agrupa y su <legend> es el nombre del grupo
            para el lector de pantalla ("Tema, grupo"). */}
        <fieldset className="ajustes__grupo">
          <legend className="ajustes__etiqueta">{t("ajustes.tema")}</legend>
          <div className="ajustes__opciones">
            {TEMAS.map((opcion) => {
              const Icono = ICONOS_TEMA[opcion];
              return (
                <label key={opcion} className="ajustes__opcion">
                  <input
                    type="radio"
                    name="tema"
                    value={opcion}
                    checked={tema === opcion}
                    onChange={() => cambiar.mutate({ tema: opcion })}
                  />
                  <Icono size={18} aria-hidden="true" />
                  {t(`ajustes.temas.${opcion}`)}
                </label>
              );
            })}
          </div>
        </fieldset>
        <p className="ajustes__pista">{t("ajustes.temaPista")}</p>
      </section>
    </div>
  );
}
