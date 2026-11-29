// Panel izquierdo de la pantalla de Tareas (fase 8), como en el boceto:
// el nombre de la app, todas las listas (con su icono, su color, su contador
// y el botón para mostrarla u ocultarla), "Nueva lista" y, abajo, "Ajustes"
// (fase 12) y "Cerrar sesión".
//
// Solo tiene lo que ya funciona (decisión de la fase 8).
//
// Fase 9: arriba, las pantallas: Tareas y Favoritas (con cuántas favoritas
// pendientes hay). La pantalla elegida se guarda en la dirección
// (utilidades/navegacion.ts). Al pulsar una, se borra la búsqueda (9C).
// Fase 10: Tareas y Calendario van juntos en un selector, como en el boceto;
// Favoritas, debajo.
//
// Spec: una lista oculta deja de verse como columna, pero sigue aquí.
import {
  CalendarDays,
  Check,
  Eye,
  EyeOff,
  ListChecks,
  LogOut,
  Plus,
  Settings,
  Star,
  type LucideIcon,
} from "lucide-react";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useCambiarLista, useCrearLista, type Lista } from "../api/listas";
import { useCerrarSesion } from "../api/sesion";
import { useTareas } from "../api/tareas";
import { useFavoritas } from "../api/vistas";
import { irA, useVista, type Vista } from "../utilidades/navegacion";
import { contarPendientes } from "../utilidades/subtareas";
import { IconoLista } from "./IconoLista";

type Props = {
  /** Todas las listas, visibles y ocultas, de izquierda a derecha. */
  listas: Lista[];
  /** Se llama al pulsar Tareas o Favoritas (la pantalla borra la búsqueda). */
  onPantalla?: () => void;
};

export function PanelIzquierdo({ listas, onPantalla }: Props) {
  const { t } = useTranslation();
  const idTitulo = useId();

  return (
    <aside className="panel">
      <div className="panel__marca">
        <span className="panel__logo" aria-hidden="true">
          <Check size={18} strokeWidth={3} />
        </span>
        {t("app.titulo")}
      </div>

      <nav className="panel__navegacion" aria-label={t("panel.pantallas")}>
        {/* Fase 10: arriba, el selector Tareas | Calendario, como en el
            boceto: dos botones juntos, el de la pantalla actual en blanco. */}
        <div className="panel__selector">
          <BotonSelector
            vista="tareas"
            Icono={ListChecks}
            texto={t("panel.tareas")}
            onPulsar={onPantalla}
          />
          <BotonSelector
            vista="calendario"
            Icono={CalendarDays}
            texto={t("panel.calendario")}
            onPulsar={onPantalla}
          />
        </div>
        <BotonPantalla
          vista="favoritas"
          Icono={Star}
          texto={t("panel.favoritas")}
          contador={<ContadorFavoritas />}
          onPulsar={onPantalla}
        />
      </nav>

      <nav className="panel__seccion" aria-labelledby={idTitulo}>
        <p id={idTitulo} className="panel__titulo">
          {t("panel.listas")}
        </p>
        <ul className="panel__listas">
          {listas.map((lista) => (
            <FilaLista key={lista.id} lista={lista} />
          ))}
        </ul>
        <NuevaLista />
      </nav>

      <div className="panel__pie">
        <BotonAjustes onPulsar={onPantalla} />
        <BotonCerrarSesion />
      </div>
    </aside>
  );
}

type PropsBotonPantalla = {
  vista: Vista;
  Icono: LucideIcon;
  texto: string;
  contador?: ReactNode;
  onPulsar?: () => void;
};

/**
 * Un botón que lleva a una pantalla. El de la pantalla en la que estás va
 * marcado: se ve resaltado y el lector de pantalla dice "página actual"
 * (aria-current="page").
 */
function BotonPantalla({ vista, Icono, texto, contador, onPulsar }: PropsBotonPantalla) {
  const actual = useVista() === vista;
  return (
    <button
      type="button"
      className={`panel__pantalla panel__pantalla--${vista}`}
      aria-current={actual ? "page" : undefined}
      onClick={() => {
        onPulsar?.();
        irA(vista);
      }}
    >
      <span className="panel__pantalla-icono" aria-hidden="true">
        <Icono size={16} strokeWidth={2.25} fill={vista === "favoritas" ? "currentColor" : "none"} />
      </span>
      <span className="panel__nombre">{texto}</span>
      {/* El espacio separa el nombre del contador para el lector de pantalla
          ("Favoritas 2 pendientes", no "Favoritas2 pendientes"). En un
          flex, un espacio suelto no ocupa sitio. */}{" "}
      {contador}
    </button>
  );
}

type PropsBotonSelector = {
  vista: Vista;
  Icono: LucideIcon;
  texto: string;
  onPulsar?: () => void;
};

/**
 * Un botón del selector Tareas | Calendario (fase 10). Hace lo mismo que
 * BotonPantalla, pero se ve como una de las dos mitades del selector.
 */
function BotonSelector({ vista, Icono, texto, onPulsar }: PropsBotonSelector) {
  const actual = useVista() === vista;
  return (
    <button
      type="button"
      className="panel__selector-boton"
      aria-current={actual ? "page" : undefined}
      onClick={() => {
        onPulsar?.();
        irA(vista);
      }}
    >
      <Icono size={16} aria-hidden="true" />
      {texto}
    </button>
  );
}

/**
 * Cuántas favoritas pendientes hay (decisión 15: las completadas no
 * cuentan). Se piden al servidor, porque también cuentan las de las listas
 * ocultas. Es la misma consulta que la vista Favoritas: si la abres, no hay
 * otra petición.
 */
function ContadorFavoritas() {
  const { t } = useTranslation();
  const favoritas = useFavoritas();
  if (!favoritas.data) {
    return null;
  }
  const cuantas = favoritas.data.filter((tarea) => !tarea.completada).length;
  return (
    <span className="panel__contador" title={t("listas.pendientes", { count: cuantas })}>
      <span aria-hidden="true">{cuantas}</span>
      <span className="solo-lector">{t("listas.pendientes", { count: cuantas })}</span>
    </span>
  );
}

/** Una lista en el panel: icono, nombre, contador y el ojo. */
function FilaLista({ lista }: { lista: Lista }) {
  const { t } = useTranslation();
  const cambiar = useCambiarLista();
  const Ojo = lista.visible ? Eye : EyeOff;

  return (
    <li className={lista.visible ? "panel__lista" : "panel__lista panel__lista--oculta"}>
      <IconoLista icono={lista.icono} color={lista.color} tamano="pequeno" />
      <span className="panel__nombre">{lista.nombre}</span>
      <ContadorLista lista={lista} />
      <button
        type="button"
        className="panel__ojo"
        // El nombre del botón dice lo que HARÁ: "Ocultar «Casa»".
        aria-label={t(lista.visible ? "panel.ocultar" : "panel.mostrar", {
          nombre: lista.nombre,
        })}
        title={t(lista.visible ? "panel.ocultar" : "panel.mostrar", { nombre: lista.nombre })}
        onClick={() => cambiar.mutate({ id: lista.id, cambios: { visible: !lista.visible } })}
      >
        <Ojo size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

/**
 * Cuántas tareas principales pendientes tiene la lista.
 *
 * - Lista visible: se cuentan sus tareas, las mismas que pinta su columna
 *   (useTareas comparte la caché, así que no hay otra petición). Así el
 *   número cambia al instante, a la vez que el de la cabecera de la columna.
 * - Lista oculta: sus tareas no se piden, y se usa el número que manda el
 *   servidor con la lista (`pendientes`).
 */
function ContadorLista({ lista }: { lista: Lista }) {
  const { t } = useTranslation();
  const tareas = useTareas(lista.id, lista.visible);
  const cuantas =
    lista.visible && tareas.data ? contarPendientes(tareas.data) : lista.pendientes;

  // Se ve solo el número; el lector de pantalla lee "4 pendientes".
  return (
    <span className="panel__contador" title={t("listas.pendientes", { count: cuantas })}>
      <span aria-hidden="true">{cuantas}</span>
      <span className="solo-lector">{t("listas.pendientes", { count: cuantas })}</span>
    </span>
  );
}

/** Botón "Nueva lista" que se convierte en un pequeño formulario. */
function NuevaLista() {
  const { t } = useTranslation();
  const crear = useCrearLista();
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");

  function cerrar() {
    setAbierto(false);
    setNombre("");
  }

  function crearLista(evento: FormEvent) {
    evento.preventDefault();
    const limpio = nombre.trim();
    if (!limpio) {
      return; // spec: nombre vacío → no se crea nada
    }
    crear.mutate(limpio);
    cerrar();
  }

  if (!abierto) {
    return (
      <button type="button" className="panel__nueva" onClick={() => setAbierto(true)}>
        <Plus size={18} aria-hidden="true" />
        {t("listas.nueva")}
      </button>
    );
  }

  return (
    <form className="nueva-lista" onSubmit={crearLista}>
      <input
        autoFocus
        value={nombre}
        onChange={(evento) => setNombre(evento.target.value)}
        onKeyDown={(evento) => evento.key === "Escape" && cerrar()}
        placeholder={t("listas.nombre")}
        aria-label={t("listas.nombre")}
        maxLength={100}
      />
      <div className="nueva-lista__botones">
        <button type="button" className="boton-secundario" onClick={cerrar}>
          {t("listas.cancelar")}
        </button>
        <button type="submit" className="boton-principal">
          {t("listas.crear")}
        </button>
      </div>
    </form>
  );
}

/**
 * Lleva a Ajustes (fase 12). Como los botones de arriba, en Ajustes va
 * marcado con aria-current="page".
 */
function BotonAjustes({ onPulsar }: { onPulsar?: () => void }) {
  const { t } = useTranslation();
  const actual = useVista() === "ajustes";

  return (
    <button
      type="button"
      className="panel__boton-pie"
      aria-current={actual ? "page" : undefined}
      onClick={() => {
        onPulsar?.();
        irA("ajustes");
      }}
    >
      <Settings size={18} aria-hidden="true" />
      {t("panel.ajustes")}
    </button>
  );
}

/** Cierra la sesión de este dispositivo y vuelve al inicio de sesión. */
function BotonCerrarSesion() {
  const { t } = useTranslation();
  const cerrar = useCerrarSesion();

  return (
    <button
      type="button"
      className="panel__boton-pie"
      onClick={() => cerrar.mutate()}
      disabled={cerrar.isPending}
    >
      <LogOut size={18} aria-hidden="true" />
      {t("sesion.cerrar")}
    </button>
  );
}
