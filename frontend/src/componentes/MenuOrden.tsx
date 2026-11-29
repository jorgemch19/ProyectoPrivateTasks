// Botón ⇅ de la cabecera de cada columna (como en el boceto): elegir cómo se
// ordenan las tareas, "Mi orden" (manual, arrastrando) o "Fecha".
// Cómo funciona el menú: ver Menu.tsx.
import { ArrowUpDown } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { ModoOrden } from "../api/listas";
import { Menu, OpcionMenu } from "./Menu";

type Props = {
  nombre: string;
  modo: ModoOrden;
  /** Solo se llama si eliges el modo que no estaba. */
  onElegir: (modo: ModoOrden) => void;
};

export function MenuOrden({ nombre, modo, onElegir }: Props) {
  const { t } = useTranslation();

  function elegir(nuevo: ModoOrden) {
    if (nuevo !== modo) {
      onElegir(nuevo);
    }
  }

  return (
    <Menu
      etiqueta={t("orden.menu", { nombre })}
      icono={<ArrowUpDown size={18} aria-hidden="true" />}
    >
      <OpcionMenu marcada={modo === "manual"} onClick={() => elegir("manual")}>
        {t("orden.miOrden")}
      </OpcionMenu>
      <OpcionMenu marcada={modo === "fecha"} onClick={() => elegir("fecha")}>
        {t("orden.fecha")}
      </OpcionMenu>
    </Menu>
  );
}
