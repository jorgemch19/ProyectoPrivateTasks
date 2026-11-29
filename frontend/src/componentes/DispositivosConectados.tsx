// "Dispositivos conectados" (fase 12E), dentro de Ajustes: los dispositivos
// con la sesión iniciada, cada uno con su nombre ("Chrome en Windows") y su
// último uso. Se puede cerrar la sesión de uno, o la de todos los demás
// (decisión 32). Este no tiene botón: para salir de él está "Cerrar sesión",
// en el panel.
//
// El dispositivo que se cierra se entera en su siguiente petición: recibe
// un 401 y vuelve al inicio de sesión con "Tu sesión ha caducado" (fase 2).
import { Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import {
  useCerrarDispositivo,
  useCerrarOtrosDispositivos,
  useDispositivos,
} from "../api/dispositivos";
import { leerDispositivo, nombreDispositivo, textoUltimoUso } from "../utilidades/dispositivo";
import { useAhora } from "../utilidades/reloj";
import { Confirmacion } from "./Confirmacion";

export function DispositivosConectados() {
  const { t } = useTranslation();
  const dispositivos = useDispositivos();
  const cerrar = useCerrarDispositivo();
  const cerrarOtros = useCerrarOtrosDispositivos();
  const [confirmando, setConfirmando] = useState(false);
  // Solo para volver a pintar cada minuto: "Activo ahora" deja de serlo.
  useAhora();

  if (dispositivos.isPending) {
    return <p className="mensaje">{t("app.cargando")}</p>;
  }

  if (dispositivos.isError) {
    return (
      <p className="mensaje">
        {t("errores.cargar")}{" "}
        <button type="button" onClick={() => dispositivos.refetch()}>
          {t("errores.reintentar")}
        </button>
      </p>
    );
  }

  const otros = dispositivos.data.filter((dispositivo) => !dispositivo.actual).length;

  return (
    <>
      <ul className="dispositivos">
        {dispositivos.data.map((dispositivo) => {
          const datos = leerDispositivo(dispositivo.dispositivo);
          const nombre = nombreDispositivo(datos);
          const Icono = datos.movil ? Smartphone : Monitor;
          return (
            <li key={dispositivo.id} className="dispositivo">
              <span className="dispositivo__icono" aria-hidden="true">
                <Icono size={18} />
              </span>
              <div className="dispositivo__texto">
                {/* El User-Agent entero, al pasar el ratón, por si el
                    nombre no basta para reconocerlo. */}
                <span className="dispositivo__nombre" title={dispositivo.dispositivo}>
                  {nombre}
                  {dispositivo.actual && (
                    <span className="dispositivo__actual">{t("dispositivos.este")}</span>
                  )}
                </span>
                <span className="dispositivo__uso">{textoUltimoUso(dispositivo.ultimo_uso)}</span>
              </div>
              {!dispositivo.actual && (
                <button
                  type="button"
                  className="boton-secundario"
                  aria-label={t("dispositivos.cerrarUno", { nombre })}
                  onClick={() => cerrar.mutate(dispositivo.id)}
                >
                  {t("dispositivos.cerrar")}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {otros > 0 ? (
        <button
          type="button"
          className="boton-secundario dispositivos__otras"
          onClick={() => setConfirmando(true)}
        >
          {t("dispositivos.cerrarOtras")}
        </button>
      ) : (
        <p className="ajustes__pista">{t("dispositivos.soloEste")}</p>
      )}

      {confirmando && (
        <Confirmacion
          titulo={t("dispositivos.cerrarOtrasTitulo")}
          texto={t("dispositivos.cerrarOtrasTexto", { count: otros })}
          confirmar={t("dispositivos.cerrarOtrasConfirmar")}
          onConfirmar={() => {
            setConfirmando(false);
            cerrarOtros.mutate();
          }}
          onCancelar={() => setConfirmando(false)}
        />
      )}
    </>
  );
}
