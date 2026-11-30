// «Hay una versión nueva · Actualizar» (fase 14C, decisión 38).
//
// El service worker (vite.config.ts) guarda en el móvil los archivos de la
// app. Cuando subes una versión nueva al servidor, el navegador la descarga
// por su cuenta, pero no la usa hasta que se lo digan: así no se recarga la
// app en mitad de algo. Este aviso, arriba, dice que está lista; «Actualizar»
// la activa y recarga la página. «Ahora no» lo esconde hasta la próxima vez
// que abras la app.
//
// El navegador busca versiones nuevas cada vez que se abre la app. Como una
// app instalada puede quedarse abierta días, además se pregunta cada hora.
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useRegisterSW } from "virtual:pwa-register/react";

/** Cada cuánto se pregunta al servidor si hay una versión nueva. */
const CADA_HORA = 60 * 60 * 1000;

export function AvisoActualizar() {
  const { t } = useTranslation();
  const {
    needRefresh: [hayNueva, setHayNueva],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_direccion, registro) {
      if (registro) {
        setInterval(() => void registro.update(), CADA_HORA);
      }
    },
  });

  if (!hayNueva) {
    return null;
  }

  return (
    <div className="aviso-actualizar" role="status">
      <span>{t("actualizacion.nueva")}</span>
      {/* true: activa la versión nueva y recarga la página. */}
      <button
        type="button"
        className="aviso-actualizar__boton"
        onClick={() => void updateServiceWorker(true)}
      >
        {t("actualizacion.actualizar")}
      </button>
      <button
        type="button"
        className="aviso-actualizar__cerrar"
        aria-label={t("actualizacion.ahoraNo")}
        title={t("actualizacion.ahoraNo")}
        onClick={() => setHayNueva(false)}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
