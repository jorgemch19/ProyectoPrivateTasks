// Ventana para confirmar algo que borra datos, por ejemplo eliminar una lista
// (spec: "Borrar una lista: se borran también sus tareas, previa confirmación
// que dice cuántas tiene").
//
// Es una ventana MODAL: tapa el resto de la pantalla y, mientras está abierta,
// solo se puede usar ella.
// - El foco empieza en "Cancelar": si pulsas Intro sin mirar, no se borra nada.
// - Tab y Mayús+Tab pasan de un botón al otro sin salir de la ventana
//   ("trampa de foco").
// - Escape o pulsar fuera de la ventana = Cancelar.
import { useEffect, useId, useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";

type Props = {
  titulo: string;
  texto: string;
  /** El texto del botón que confirma, por ejemplo "Eliminar". */
  confirmar: string;
  onConfirmar: () => void;
  onCancelar: () => void;
};

export function Confirmacion({ titulo, texto, confirmar, onConfirmar, onCancelar }: Props) {
  const { t } = useTranslation();
  const botonCancelar = useRef<HTMLButtonElement>(null);
  const idTitulo = useId();
  const idTexto = useId();

  useEffect(() => {
    botonCancelar.current?.focus();
  }, []);

  function alTeclear(evento: KeyboardEvent<HTMLDivElement>) {
    if (evento.key === "Escape") {
      evento.preventDefault();
      onCancelar();
    } else if (evento.key === "Tab") {
      evento.preventDefault();
      const botones = [...evento.currentTarget.querySelectorAll("button")];
      const actual = botones.indexOf(document.activeElement as HTMLButtonElement);
      const paso = evento.shiftKey ? -1 : 1;
      botones[(actual + paso + botones.length) % botones.length].focus();
    }
  }

  return (
    // El fondo oscuro: pulsar en él (y no en la ventana) cancela.
    <div
      className="confirmacion"
      onPointerDown={(evento) => evento.target === evento.currentTarget && onCancelar()}
    >
      <div
        className="confirmacion__ventana"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={idTexto}
        onKeyDown={alTeclear}
      >
        <h2 id={idTitulo} className="confirmacion__titulo">
          {titulo}
        </h2>
        <p id={idTexto} className="confirmacion__texto">
          {texto}
        </p>
        <div className="confirmacion__botones">
          <button
            ref={botonCancelar}
            type="button"
            className="boton-secundario"
            onClick={onCancelar}
          >
            {t("listas.cancelar")}
          </button>
          <button type="button" className="boton-peligro" onClick={onConfirmar}>
            {confirmar}
          </button>
        </div>
      </div>
    </div>
  );
}
