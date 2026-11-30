// La pantalla Ajustes (fase 12), con #ajustes en la dirección.
//
// 12B: Apariencia (tema claro, oscuro o automático). 12C: Idioma (español o
// inglés). 12D: Zona horaria. 12E: Dispositivos conectados
// (componentes/DispositivosConectados.tsx).
//
// Cada elección se guarda al momento en el servidor (useCambiarAjustes, con
// cambio optimista), sin botón de guardar, como las tareas.
import { Moon, Sun, SunMoon, type LucideIcon } from "lucide-react";
import { useId, useMemo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useSinConexion } from "../api/conexion";
import { TEMAS, useAjustes, useCambiarAjustes, type Tema } from "../api/ajustes";
import { formatearHora, textoHoy } from "../utilidades/fechas";
import { DispositivosConectados } from "./DispositivosConectados";
import { IDIOMAS, NOMBRES_IDIOMA, type Idioma } from "../utilidades/idioma";
import { useAhora } from "../utilidades/reloj";
import { listaDeZonas, nombreDeZona, zonaDelNavegador } from "../utilidades/zona";

const ICONOS_TEMA: Record<Tema, LucideIcon> = {
  claro: Sun,
  oscuro: Moon,
  automatico: SunMoon,
};

export function VistaAjustes() {
  const { t, i18n } = useTranslation();
  const ajustes = useAjustes();
  const cambiar = useCambiarAjustes();
  // Fase 14D: sin conexión, los ajustes se ven pero no se cambian.
  const sinConexion = useSinConexion();

  if (ajustes.isPending) {
    return <p className="mensaje">{t("app.cargando")}</p>;
  }

  if (!ajustes.data) {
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
    // Un fieldset desactivado desactiva todo lo que lleva dentro: opciones,
    // desplegable y botones, también los de Dispositivos conectados.
    <fieldset className="ajustes" disabled={sinConexion}>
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
          // El título de la sección ya dice "Idioma": aquí, solo para el lector.
          etiquetaOculta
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

      <Seccion titulo={t("ajustes.zona")}>
        <SelectorZona
          // Sin elegir todavía (decisión 33): la de este dispositivo.
          elegida={ajustes.data.zona_horaria ?? zonaDelNavegador()}
          onElegir={(zona) => cambiar.mutate({ zona_horaria: zona })}
        />
      </Seccion>

      <Seccion titulo={t("dispositivos.titulo")}>
        <p className="ajustes__pista ajustes__pista--arriba">{t("dispositivos.pista")}</p>
        <DispositivosConectados />
      </Seccion>
    </fieldset>
  );
}

type PropsZona = {
  elegida: string;
  onElegir: (zona: string) => void;
};

/**
 * La zona horaria (12D): un desplegable con todas las zonas y, si no es la
 * de este dispositivo, un botón para ponerla (decisión 34). Debajo, qué día
 * y qué hora es ahora en la zona elegida, para comprobar que es la buena.
 */
function SelectorZona({ elegida, onElegir }: PropsZona) {
  const { t } = useTranslation();
  const id = useId();
  // El reloj de la app ya va con la zona elegida: al cambiarla, cambia.
  const { hoy, hora } = useAhora();
  const dispositivo = zonaDelNavegador();

  // Unas 420 zonas, cada una con su desfase ("GMT+01:00"). Calcularlas
  // cuesta un poco, así que useMemo las guarda y solo las vuelve a calcular
  // si cambia la zona elegida o el día (el desfase cambia con el horario de
  // verano, que siempre empieza de madrugada).
  const zonas = useMemo(
    () =>
      listaDeZonas([elegida, dispositivo]).map((zona) => ({
        zona,
        nombre: nombreDeZona(zona),
      })),
    // `hoy` no se usa dentro, pero sí decide cuándo volver a calcular.
    [elegida, dispositivo, hoy],
  );

  return (
    <div className="ajustes__zona">
      <label htmlFor={id} className="solo-lector">
        {t("ajustes.zona")}
      </label>
      <div className="ajustes__fila">
        <select
          id={id}
          className="ajustes__desplegable"
          value={elegida}
          onChange={(evento) => onElegir(evento.target.value)}
        >
          {zonas.map(({ zona, nombre }) => (
            <option key={zona} value={zona}>
              {nombre}
            </option>
          ))}
        </select>
        {elegida !== dispositivo && (
          <button type="button" className="boton-secundario" onClick={() => onElegir(dispositivo)}>
            {t("ajustes.usarDispositivo", { zona: dispositivo })}
          </button>
        )}
      </div>
      <p className="ajustes__pista">
        {elegida === dispositivo && <>{t("ajustes.esDelDispositivo")} </>}
        {t("ajustes.zonaAhora", { dia: textoHoy(hoy), hora: formatearHora(hora) })}
      </p>
      <p className="ajustes__pista">{t("ajustes.zonaPista")}</p>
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
  /** true: la etiqueta no se ve, pero el lector de pantalla la sigue diciendo. */
  etiquetaOculta?: boolean;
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
  etiquetaOculta = false,
  opciones,
  elegida,
  onElegir,
}: PropsGrupo<T>) {
  return (
    <fieldset className="ajustes__grupo">
      <legend className={etiquetaOculta ? "solo-lector" : "ajustes__etiqueta"}>{etiqueta}</legend>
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
