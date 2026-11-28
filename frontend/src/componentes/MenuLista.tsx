// Menú de tres puntos (⋮) de una lista, en la cabecera de su columna:
// Cambiar nombre y Eliminar lista. Cómo funciona el menú: ver Menu.tsx.
import { useTranslation } from "react-i18next";

import { Menu, OpcionMenu } from "./Menu";

type Props = {
  nombre: string;
  onRenombrar: () => void;
  onEliminar: () => void;
};

export function MenuLista({ nombre, onRenombrar, onEliminar }: Props) {
  const { t } = useTranslation();
  return (
    <Menu etiqueta={t("listas.opciones", { nombre })}>
      <OpcionMenu onClick={onRenombrar}>{t("listas.renombrar")}</OpcionMenu>
      <OpcionMenu peligro onClick={onEliminar}>
        {t("listas.eliminar")}
      </OpcionMenu>
    </Menu>
  );
}
