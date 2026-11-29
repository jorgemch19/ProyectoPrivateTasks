// La pantalla Ajustes (fase 12), con #ajustes en la dirección.
//
// 12B: Apariencia (tema claro, oscuro o automático). 12C: Idioma (español o
// inglés). Llegarán Zona horaria (12D) y Dispositivos conectados (12E);
// Importar y Exportar, en la fase 13.
//
// Cada elección se guarda al momento en el servidor (useCambiarAjustes, con
// cambio optimista), sin botón de guardar, como las tareas.
import { Moon, Sun, SunMoon, type LucideIcon } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { TEMAS, useAjustes, useCambiarAjustes, type Tema } from "../api/ajustes";
import { IDIOMAS, NOMBRES_IDIOMA, type Idioma } from "../utilidades/idioma";

const ICONOS_TEMA: Record<Tema, LucideIcon> = {
  claro: Sun,
  oscuro: Moon,
  automatico: SunMoon,
};

export function VistaAjustes() {
  const { t, i18n } = useTranslation();
  const ajustes = useAjustes();
  const cambiar = useCambiarAjustes();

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
  // Sin elegir todavía (decisión 33): el que se está usando.
  const idioma = ajustes.data.idioma ?? (i18n.language as Idioma);

  return (
    <div className="ajustes">
      <Seccion titulo={t("ajustes.apariencia")}>
        <GrupoOpciones
          nombre="tema"
          etiqueta={t("ajustes.tema")}
          opciones={TEMAS.map((opcion) => {
            const Icono = ICONOS_TEMA[opcion];
            return {
              valor: opcion,
              texto: (
                <>
                  <Icono size={18} aria-hidden="true" />
                  {t(`ajustes.temas.${opcion}`)}
                </>
              ),
            };
          })}
          elegida={tema}
          onElegir={(nuevo) => cambiar.mutate({ tema: nuevo })}
        />
        <p className="ajustes__pista">{t("ajustes.temaPista")}</p>
      </Seccion>

      <Seccion titulo={t("ajustes.idioma")}>
        <GrupoOpciones
          nombre="idioma"
          etiqueta={t("ajustes.idioma")}
          opciones={IDIOMAS.map((opcion) => ({
            valor: opcion,
            // Cada nombre, en su idioma ("English" también en español), y
            // con su lang: el lector de pantalla lo lee con la voz correcta.
            texto: <span lang={opcion}>{NOMBRES_IDIOMA[opcion]}</span>,
          }))}
          elegida={idioma}
          onElegir={(nuevo) => cambiar.mutate({ idioma: nuevo })}
        />
        <p className="ajustes__pista">{t("ajustes.idiomaPista")}</p>
      </Seccion>
    </div>
  );
}

/** Una tarjeta con su título (Apariencia, Idioma...). */
function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="ajustes__seccion" aria-labelledby={id}>
      <h2 id={id} className="ajustes__titulo">
        {titulo}
      </h2>
      {children}
    </section>
  );
}

type PropsGrupo<T extends string> = {
  /** El `name` de los radios: los de un mismo grupo comparten nombre. */
  nombre: string;
  etiqueta: string;
  opciones: { valor: T; texto: ReactNode }[];
  elegida: T;
  onElegir: (valor: T) => void;
};

/**
 * Unas opciones de las que se elige una (Claro | Oscuro | Automático...).
 * Son botones de opción (radio): solo uno puede estar elegido, y con las
 * flechas del teclado se pasa de uno a otro. El <fieldset> los agrupa y su
 * <legend> es el nombre del grupo para el lector de pantalla ("Tema, grupo").
 *
 * `<T extends string>`: el componente sirve para cualquier tipo de valor
 * (Tema, Idioma...), y TypeScript comprueba que `elegida` y `onElegir` usan
 * el mismo tipo que las opciones.
 */
function GrupoOpciones<T extends string>({
  nombre,
  etiqueta,
  opciones,
  elegida,
  onElegir,
}: PropsGrupo<T>) {
  return (
    <fieldset className="ajustes__grupo">
      <legend className="ajustes__etiqueta">{etiqueta}</legend>
      <div className="ajustes__opciones">
        {opciones.map(({ valor, texto }) => (
          <label key={valor} className="ajustes__opcion">
            <input
              type="radio"
              name={nombre}
              value={valor}
              checked={elegida === valor}
              onChange={() => onElegir(valor)}
            />
            {texto}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
