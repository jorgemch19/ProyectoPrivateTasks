// «No se puede conectar con el servidor» a pantalla completa (fase 14D;
// spec, apartado 5: "Servidor inaccesible y nada guardado en el móvil →
// Mensaje a pantalla completa con Reintentar").
//
// Sale cuando no se sabe ni si hay sesión: no hay copia en el aparato (es
// la primera vez, o se cerró la sesión) y el servidor no contesta, o el
// aparato no tiene red. Con copia, en cambio, se ven las tareas en solo
// lectura (AvisoSinConexion).
import { useTranslation } from "react-i18next";

import { IlustracionSinServidor } from "../componentes/Ilustraciones";

type Props = {
  /** Vuelve a preguntar al servidor. */
  onReintentar: () => void;
  /** Mientras pregunta, el botón dice «Conectando…». */
  reintentando: boolean;
};

export function PantallaSinServidor({ onReintentar, reintentando }: Props) {
  const { t } = useTranslation();

  return (
    <main className="sin-servidor">
      <IlustracionSinServidor />
      <h1 className="sin-servidor__titulo">{t("conexion.sinServidorTitulo")}</h1>
      <p className="sin-servidor__texto">{t("conexion.sinServidorTexto")}</p>
      <button
        type="button"
        className="boton-principal"
        onClick={onReintentar}
        disabled={reintentando}
      >
        {reintentando ? t("conexion.conectando") : t("errores.reintentar")}
      </button>
    </main>
  );
}
