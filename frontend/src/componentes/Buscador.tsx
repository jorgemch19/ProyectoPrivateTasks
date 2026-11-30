// El campo "Buscar tareas" de la cabecera (fase 9C), arriba a la derecha como
// en el boceto: una lupa, el texto y, si hay algo escrito, una X para
// borrarlo. Escape también lo borra.
//
// Solo guarda y enseña el texto: la espera de 300 ms antes de buscar
// (utilidades/espera.ts) y los resultados están en PantallaTareas.
import { Search, X } from "lucide-react";
import { useRef } from "react";
import { useTranslation } from "react-i18next";

type Props = {
  texto: string;
  onCambiar: (texto: string) => void;
  /** Fase 14A: en el móvil se abre con la lupa, y el cursor ya está dentro. */
  autoFocus?: boolean;
};

export function Buscador({ texto, onCambiar, autoFocus = false }: Props) {
  const { t } = useTranslation();
  const campo = useRef<HTMLInputElement>(null);

  /** Borra el texto y deja el cursor en el campo, listo para otra búsqueda. */
  function borrar() {
    onCambiar("");
    campo.current?.focus();
  }

  return (
    // role="search": el lector de pantalla lo anuncia como "búsqueda" y
    // permite saltar directamente a él.
    <div className="buscador" role="search">
      <Search className="buscador__lupa" size={16} aria-hidden="true" />
      <input
        ref={campo}
        autoFocus={autoFocus}
        type="search"
        className="buscador__campo"
        value={texto}
        onChange={(evento) => onCambiar(evento.target.value)}
        onKeyDown={(evento) => {
          if (evento.key === "Escape") {
            // Sin esto, algunos navegadores borran el campo por su cuenta.
            evento.preventDefault();
            borrar();
          }
        }}
        placeholder={t("busqueda.buscar")}
        aria-label={t("busqueda.buscar")}
        // Como en el backend (Query(max_length=500)).
        maxLength={500}
      />
      {texto && (
        <button
          type="button"
          className="buscador__borrar"
          aria-label={t("busqueda.borrar")}
          title={t("busqueda.borrar")}
          onClick={borrar}
        >
          <X size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
