// Avisos en la parte de abajo de la pantalla. Hay tres tipos:
//
// - ERROR con "Reintentar" (spec, apartado 5: "No se puede guardar un cambio →
//   el cambio se deshace en pantalla y sale un aviso con Reintentar").
//   Se queda hasta que lo cierras o reintentas.
// - DESHACER (spec: "al completar, eliminar o mover sale un aviso con Deshacer
//   durante 5 segundos"). Desaparece solo a los 5 segundos.
// - INFORMACIÓN, por ejemplo "No se ha podido deshacer". También desaparece
//   solo a los 5 segundos.
//
// Solo se ve un aviso a la vez: uno nuevo sustituye al anterior (y la acción
// del anterior ya no se puede deshacer).
//
// Usa un CONTEXTO de React: el proveedor envuelve toda la app y cualquier
// componente o hook puede pedir que se muestre un aviso con useAvisos().
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";

/** Cuánto dura el aviso con Deshacer (y el informativo), en milisegundos. */
export const DURACION_AVISO = 5000;

type Aviso =
  | { tipo: "error"; reintentar: () => void }
  | { tipo: "deshacer"; texto: string; deshacer: () => void }
  | { tipo: "info"; texto: string };

type ContextoAvisos = {
  /** Aviso de error. `reintentar` se ejecuta al pulsar "Reintentar". */
  avisarError: (reintentar: () => void) => void;
  /** Aviso con "Deshacer" durante 5 s. `deshacer` se ejecuta al pulsarlo. */
  avisarDeshacer: (texto: string, deshacer: () => void) => void;
  /** Aviso informativo durante 5 s. */
  avisarInfo: (texto: string) => void;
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
  const [aviso, setAviso] = useState<Aviso | null>(null);

  const avisarError = useCallback((reintentar: () => void) => {
    setAviso({ tipo: "error", reintentar });
  }, []);
  const avisarDeshacer = useCallback((texto: string, deshacer: () => void) => {
    setAviso({ tipo: "deshacer", texto, deshacer });
  }, []);
  const avisarInfo = useCallback((texto: string) => {
    setAviso({ tipo: "info", texto });
  }, []);

  // TEMPORIZADOR: cada vez que aparece un aviso nuevo (que no sea de error),
  // se programa que desaparezca a los 5 segundos. Si antes llega otro aviso,
  // la función de limpieza cancela el temporizador viejo y empieza uno nuevo.
  useEffect(() => {
    if (!aviso || aviso.tipo === "error") {
      return;
    }
    const temporizador = setTimeout(() => setAviso(null), DURACION_AVISO);
    return () => clearTimeout(temporizador);
  }, [aviso]);

  const valor = useMemo(
    () => ({ avisarError, avisarDeshacer, avisarInfo }),
    [avisarError, avisarDeshacer, avisarInfo],
  );

  /** Cierra el aviso y, después, hace lo que pide su botón. */
  function pulsar(accion: () => void) {
    setAviso(null);
    accion();
  }

  return (
    <Contexto.Provider value={valor}>
      {children}
      {aviso && (
        // "alert" interrumpe al lector de pantalla (un error es urgente);
        // "status" lo lee cuando termina lo que estaba diciendo.
        <div className="aviso" role={aviso.tipo === "error" ? "alert" : "status"}>
          <span>{aviso.tipo === "error" ? t("errores.guardar") : aviso.texto}</span>

          {aviso.tipo === "error" && (
            <button
              type="button"
              className="aviso__accion"
              onClick={() => pulsar(aviso.reintentar)}
            >
              {t("errores.reintentar")}
            </button>
          )}

          {aviso.tipo === "deshacer" && (
            <button
              type="button"
              className="aviso__accion"
              onClick={() => pulsar(aviso.deshacer)}
            >
              {t("avisos.deshacer")}
            </button>
          )}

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
