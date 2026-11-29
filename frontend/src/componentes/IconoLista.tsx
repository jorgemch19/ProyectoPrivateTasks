// El icono de una lista dentro de su cuadradito de color (fase 8), como en el
// boceto. Lo usan el panel izquierdo, la cabecera de cada columna y el
// selector de icono (y lo usará el calendario en la fase 10).
//
// Es decorativo (aria-hidden): al lado siempre está el nombre de la lista.
import { iconoDe } from "../utilidades/iconos";
import { estiloColor } from "../utilidades/paleta";

type Props = {
  icono: string;
  color: string;
  /** "normal" (columna) o "pequeno" (panel izquierdo). */
  tamano?: "normal" | "pequeno";
};

export function IconoLista({ icono, color, tamano = "normal" }: Props) {
  const { Componente } = iconoDe(icono);
  return (
    <span
      className={`icono-lista icono-lista--${tamano}`}
      style={estiloColor(color)}
      aria-hidden="true"
    >
      <Componente size={tamano === "pequeno" ? 16 : 18} strokeWidth={2} />
    </span>
  );
}
