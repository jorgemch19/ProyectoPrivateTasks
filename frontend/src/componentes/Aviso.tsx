// Aviso de error con "Reintentar" (spec, apartado 5:
// "No se puede guardar un cambio → el cambio se deshace en pantalla y sale un
// aviso con Reintentar").
//
// Usa un CONTEXTO de React: el proveedor envuelve toda la app y cualquier
// componente o hook puede pedir que se muestre el aviso con useAvisos().
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";

type ContextoAvisos = {
  /** Muestra el aviso. `reintentar` se ejecuta al pulsar "Reintentar". */
  avisarError: (reintentar: () => void) => void;
};

const Contexto = createContext<ContextoAvisos | null>(null);

export function useAvisos(): ContextoAvisos {
  const contexto = useContext(Contexto);
  if (!contexto) {
    throw new Error("useAvisos debe usarse dentro de <ProveedorAvisos>");
  }
  return contexto;
}

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  // Si hay un error pendiente, guardamos qué hacer al pulsar "Reintentar".
  const [aviso, setAviso] = useState<{ reintentar: () => void } | null>(null);

  const avisarError = useCallback((reintentar: () => void) => {
    setAviso({ reintentar });
  }, []);

  const valor = useMemo(() => ({ avisarError }), [avisarError]);

  return (
    <Contexto.Provider value={valor}>
      {children}
      {aviso && (
        <div className="aviso" role="alert">
          <span>{t("errores.guardar")}</span>
          <button
            type="button"
            className="aviso__accion"
            onClick={() => {
              setAviso(null);
              aviso.reintentar();
            }}
          >
            {t("errores.reintentar")}
          </button>
          <button
            type="button"
            className="aviso__cerrar"
            aria-label={t("errores.cerrar")}
            onClick={() => setAviso(null)}
          >
            ×
          </button>
        </div>
      )}
    </Contexto.Provider>
  );
}
