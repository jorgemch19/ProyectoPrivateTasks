// Pantalla principal: las listas como columnas, una al lado de otra.
// Si no caben, se desplazan en horizontal (spec, apartado 3).
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useBorrarLista, useCrearLista, useListas } from "../api/listas";
import { useCerrarSesion } from "../api/sesion";
import { Columna } from "../componentes/Columna";

export function PantallaTareas() {
  const { t } = useTranslation();
  const listas = useListas();
  // Borrar una lista se hace aquí y no en su columna: la columna desaparece,
  // y lo que hace falta para deshacerlo tiene que seguir en pantalla.
  const borrar = useBorrarLista();

  return (
    <div className="pantalla">
      <header className="cabecera">
        <h1 className="cabecera__titulo">{t("app.titulo")}</h1>
        <div className="cabecera__acciones">
          <NuevaLista />
          <BotonCerrarSesion />
        </div>
      </header>

      <main className="columnas">
        {listas.isPending && <p className="mensaje">{t("app.cargando")}</p>}

        {listas.isError && (
          <p className="mensaje">
            {t("errores.cargar")}{" "}
            <button type="button" onClick={() => listas.refetch()}>
              {t("errores.reintentar")}
            </button>
          </p>
        )}

        {listas.data?.length === 0 && (
          <p className="mensaje">{t("listas.ninguna")}</p>
        )}

        {listas.data?.map((lista) => (
          <Columna
            key={lista.id}
            lista={lista}
            listas={listas.data}
            onEliminar={() => borrar.mutate(lista)}
          />
        ))}
      </main>
    </div>
  );
}

/** Cierra la sesión de este dispositivo y vuelve al inicio de sesión. */
function BotonCerrarSesion() {
  const { t } = useTranslation();
  const cerrar = useCerrarSesion();

  return (
    <button
      type="button"
      className="boton-secundario"
      onClick={() => cerrar.mutate()}
      disabled={cerrar.isPending}
    >
      {t("sesion.cerrar")}
    </button>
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
      <button type="button" className="boton-principal" onClick={() => setAbierto(true)}>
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
      <button type="submit" className="boton-principal">
        {t("listas.crear")}
      </button>
      <button type="button" className="boton-secundario" onClick={cerrar}>
        {t("listas.cancelar")}
      </button>
    </form>
  );
}
