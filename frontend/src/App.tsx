// Decide qué se ve: la pantalla de inicio de sesión o la app.
//
// "Volver a donde estaba" (spec, apartado 5): iniciar sesión no cambia la
// dirección de la página, así que al entrar se pinta la misma pantalla que
// había y sus datos se vuelven a pedir.
import { useIsRestoring, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useAjustes, useCompletarAjustes } from "./api/ajustes";
import { alCaducarSesion } from "./api/cliente";
import { olvidarSesion, useSesion } from "./api/sesion";
import { ProveedorAvisos } from "./componentes/Aviso";
import { PantallaInicioSesion } from "./pantallas/PantallaInicioSesion";
import { PantallaSinServidor } from "./pantallas/PantallaSinServidor";
import { PantallaTareas } from "./pantallas/PantallaTareas";
import { idiomaRecordado, useIdioma } from "./utilidades/idioma";
import { temaRecordado, useTema } from "./utilidades/tema";
import { useZonaHoraria } from "./utilidades/zona";

export function App() {
  const { t } = useTranslation();
  const clienteQuery = useQueryClient();
  const sesion = useSesion();
  // Fase 14D: ¿se está leyendo todavía la copia del aparato?
  const recuperando = useIsRestoring();
  const [caducada, setCaducada] = useState(false);

  // Fase 12: el tema, el idioma y la zona horaria de Ajustes. Los ajustes
  // necesitan sesión: antes de entrar (o mientras llegan, o si aún no se han
  // elegido), los de este navegador. La primera vez, se guardan en Ajustes.
  const ajustes = useAjustes(Boolean(sesion.data));
  useTema(ajustes.data?.tema ?? temaRecordado());
  useIdioma(ajustes.data?.idioma ?? idiomaRecordado());
  useZonaHoraria(ajustes.data?.zona_horaria ?? null);
  useCompletarAjustes(ajustes.data);

  // Si cualquier petición recibe un 401, la sesión ha caducado:
  // volvemos al inicio de sesión con su mensaje.
  useEffect(
    () =>
      alCaducarSesion(() => {
        setCaducada(true);
        olvidarSesion(clienteQuery);
      }),
    [clienteQuery],
  );

  // Cuando vuelve a haber sesión, el mensaje de "caducada" ya no hace falta.
  useEffect(() => {
    if (sesion.data) {
      setCaducada(false);
    }
  }, [sesion.data]);

  // Mientras se lee la copia, la sesión aún no ha llegado: no es que falte.
  if (recuperando) {
    return <p className="mensaje mensaje--centrado">{t("app.cargando")}</p>;
  }

  // Fase 14D: no se sabe si hay sesión porque el servidor no contesta
  // (error) o porque el aparato no tiene red (la pregunta queda "en pausa"
  // hasta que vuelva). Sin copia guardada no hay nada que enseñar: pantalla
  // completa con Reintentar. Con copia, la sesión ya viene de la copia y no
  // se llega aquí: se ven las tareas en solo lectura.
  if ((sesion.isError && !sesion.data) || (sesion.isPending && sesion.fetchStatus === "paused")) {
    return (
      <PantallaSinServidor
        onReintentar={() => void sesion.refetch()}
        reintentando={sesion.isFetching}
      />
    );
  }

  if (sesion.isPending) {
    return <p className="mensaje mensaje--centrado">{t("app.cargando")}</p>;
  }

  if (!sesion.data) {
    return <PantallaInicioSesion caducada={caducada} />;
  }

  // El aviso de "No se ha podido guardar" vive solo dentro de la app con
  // sesión: si la sesión caduca, desaparece junto con ella.
  return (
    <ProveedorAvisos>
      <PantallaTareas />
    </ProveedorAvisos>
  );
}
