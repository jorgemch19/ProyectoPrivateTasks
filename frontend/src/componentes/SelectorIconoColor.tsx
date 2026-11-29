// Ventana para elegir el icono y el color de una lista (fase 8).
// Se abre desde el menú ⋮ de la lista: "Icono y color".
//
// - Cada elección se guarda al momento (cambio optimista): la columna y el
//   panel cambian mientras la ventana sigue abierta. "Hecho" la cierra.
// - El buscador filtra los iconos por sus palabras en español, sin tener en
//   cuenta tildes ni mayúsculas. Intro elige el primero que se ve.
// - Es MODAL, como Confirmacion: Tab no sale de ella, y Escape o pulsar
//   fuera la cierran.
// - La rejilla de iconos es UNA SOLA parada del tabulador: dentro se pasa de
//   un icono a otro con las flechas ("roving tabindex"). Si no, llegar al
//   botón "Hecho" costaría más de 200 pulsaciones de Tab.
import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { useTranslation } from "react-i18next";

import type { CambiosLista, Lista } from "../api/listas";
import { buscarIconos, iconoDe } from "../utilidades/iconos";
import { colorDe, COLORES, estiloColor } from "../utilidades/paleta";
import { IconoLista } from "./IconoLista";

/** Iconos por fila en la rejilla. Tiene que coincidir con estilos.css. */
export const COLUMNAS = 8;

type Props = {
  lista: Lista;
  onCambiar: (cambios: CambiosLista) => void;
  onCerrar: () => void;
};

export function SelectorIconoColor({ lista, onCambiar, onCerrar }: Props) {
  const { t } = useTranslation();
  const idTitulo = useId();
  const [texto, setTexto] = useState("");
  const rejilla = useRef<HTMLDivElement>(null);
  const buscador = useRef<HTMLInputElement>(null);

  // Al abrir, el foco va al buscador.
  useEffect(() => {
    buscador.current?.focus();
  }, []);

  const iconos = buscarIconos(texto);
  const iconoActual = iconoDe(lista.icono).nombre;
  const colorActual = colorDe(lista.color);

  // Qué icono de la rejilla recibe el foco al llegar con Tab: el elegido si
  // se ve, y si no, el primero.
  const [activo, setActivo] = useState(() =>
    Math.max(0, iconos.findIndex((icono) => icono.nombre === iconoActual)),
  );
  // Si al buscar hay menos iconos, que no apunte a uno que ya no está.
  const parada = Math.min(activo, Math.max(0, iconos.length - 1));

  function elegirIcono(nombre: string) {
    if (nombre !== iconoActual) {
      onCambiar({ icono: nombre });
    }
  }

  function elegirColor(color: string) {
    if (color !== colorActual) {
      onCambiar({ color });
    }
  }

  /** Mueve el foco a otro icono de la rejilla. */
  function enfocar(indice: number) {
    const destino = Math.min(Math.max(indice, 0), iconos.length - 1);
    setActivo(destino);
    rejilla.current?.querySelectorAll("button")[destino]?.focus();
  }

  function alTeclearRejilla(evento: KeyboardEvent) {
    const pasos: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: COLUMNAS,
      ArrowUp: -COLUMNAS,
    };
    if (evento.key in pasos) {
      evento.preventDefault();
      enfocar(parada + pasos[evento.key]);
    } else if (evento.key === "Home") {
      evento.preventDefault();
      enfocar(0);
    } else if (evento.key === "End") {
      evento.preventDefault();
      enfocar(iconos.length - 1);
    }
  }

  /** Escape cierra; Tab no sale de la ventana ("trampa de foco"). */
  function alTeclear(evento: KeyboardEvent<HTMLDivElement>) {
    if (evento.key === "Escape") {
      evento.preventDefault();
      onCerrar();
    } else if (evento.key === "Tab") {
      // Lo que se puede alcanzar con Tab: todo menos los iconos que no son
      // la parada de la rejilla (tabindex -1).
      const paradas = [
        ...evento.currentTarget.querySelectorAll<HTMLElement>(
          'input, button:not([tabindex="-1"])',
        ),
      ];
      const actual = paradas.indexOf(document.activeElement as HTMLElement);
      const ultima = paradas.length - 1;
      if (evento.shiftKey && actual === 0) {
        evento.preventDefault();
        paradas[ultima].focus();
      } else if (!evento.shiftKey && actual === ultima) {
        evento.preventDefault();
        paradas[0].focus();
      }
    }
  }

  return (
    <div
      className="ventana-fondo"
      onPointerDown={(evento) => evento.target === evento.currentTarget && onCerrar()}
    >
      <div
        className="selector"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        onKeyDown={alTeclear}
      >
        <header className="selector__cabecera">
          <IconoLista icono={lista.icono} color={lista.color} />
          <h2 id={idTitulo} className="selector__titulo">
            {t("selector.titulo", { nombre: lista.nombre })}
          </h2>
        </header>

        <div className="selector__colores" role="group" aria-label={t("selector.color")}>
          {COLORES.map((color) => (
            <button
              key={color}
              type="button"
              className="selector__color"
              style={estiloColor(color)}
              aria-label={t(`colores.${color}`)}
              title={t(`colores.${color}`)}
              aria-pressed={color === colorActual}
              onClick={() => elegirColor(color)}
            />
          ))}
        </div>

        <input
          ref={buscador}
          type="search"
          className="selector__buscador"
          value={texto}
          onChange={(evento) => setTexto(evento.target.value)}
          onKeyDown={(evento) => {
            // Intro elige el primer icono que se ve (y no envía nada más).
            if (evento.key === "Enter") {
              evento.preventDefault();
              if (iconos.length > 0) {
                elegirIcono(iconos[0].nombre);
              }
            }
          }}
          placeholder={t("selector.buscar")}
          aria-label={t("selector.buscar")}
        />

        {iconos.length === 0 ? (
          <p className="selector__vacio">{t("selector.sinResultados", { texto })}</p>
        ) : (
          <div
            ref={rejilla}
            className="selector__iconos"
            role="group"
            aria-label={t("selector.iconos")}
            onKeyDown={alTeclearRejilla}
            // El color elegido también tiñe el icono elegido.
            style={{ "--color-elegido": estiloColor(colorActual).color } as CSSProperties}
          >
            {iconos.map(({ nombre, Componente, etiqueta }, indice) => (
              <button
                key={nombre}
                type="button"
                className="selector__icono"
                aria-label={etiqueta}
                title={etiqueta}
                aria-pressed={nombre === iconoActual}
                tabIndex={indice === parada ? 0 : -1}
                onFocus={() => setActivo(indice)}
                onClick={() => elegirIcono(nombre)}
              >
                <Componente size={20} aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        <footer className="selector__pie">
          <button type="button" className="boton-principal" onClick={onCerrar}>
            {t("selector.hecho")}
          </button>
        </footer>
      </div>
    </div>
  );
}
