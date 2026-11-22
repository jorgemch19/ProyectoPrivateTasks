// Pantalla de inicio de sesión: usuario, contraseña y mensajes de error
// (spec, apartado 3 y apartado 5).
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { ErrorApi } from "../api/cliente";
import { useIniciarSesion } from "../api/sesion";

type Props = {
  /** true si venimos aquí porque la sesión ha caducado mientras usabas la app. */
  caducada?: boolean;
};

export function PantallaInicioSesion({ caducada = false }: Props) {
  const { t } = useTranslation();
  const entrar = useIniciarSesion();
  const [usuario, setUsuario] = useState("");
  const [contrasena, setContrasena] = useState("");

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    const usuarioLimpio = usuario.trim(); // el móvil a veces añade un espacio
    if (!usuarioLimpio || !contrasena) {
      return;
    }
    entrar.mutate(
      { usuario: usuarioLimpio, contrasena },
      // Si falla, se vacía la contraseña para escribirla de nuevo.
      { onError: () => setContrasena("") },
    );
  }

  /** El mensaje que corresponde a cada respuesta del backend. */
  function mensajeDeError(error: Error): string {
    if (error instanceof ErrorApi && error.estado === 401) {
      return t("sesion.incorrectos");
    }
    if (error instanceof ErrorApi && error.estado === 429) {
      return t("sesion.demasiadosIntentos");
    }
    return t("sesion.errorConexion");
  }

  return (
    <main className="acceso">
      <form className="acceso__tarjeta" onSubmit={enviar}>
        <h1 className="acceso__titulo">{t("app.titulo")}</h1>
        <p className="acceso__subtitulo">{t("sesion.subtitulo")}</p>

        {entrar.isError ? (
          <p className="acceso__mensaje" role="alert">
            {mensajeDeError(entrar.error)}
          </p>
        ) : (
          caducada && (
            <p className="acceso__mensaje acceso__mensaje--info" role="status">
              {t("sesion.caducada")}
            </p>
          )
        )}

        <label className="acceso__campo">
          {t("sesion.usuario")}
          <input
            name="usuario"
            autoComplete="username" // el gestor de contraseñas lo reconoce
            autoCapitalize="none"
            autoFocus
            maxLength={200}
            value={usuario}
            onChange={(evento) => setUsuario(evento.target.value)}
          />
        </label>

        <label className="acceso__campo">
          {t("sesion.contrasena")}
          <input
            name="contrasena"
            type="password"
            autoComplete="current-password"
            maxLength={1000}
            value={contrasena}
            onChange={(evento) => setContrasena(evento.target.value)}
          />
        </label>

        <button type="submit" className="boton-principal" disabled={entrar.isPending}>
          {entrar.isPending ? t("sesion.entrando") : t("sesion.entrar")}
        </button>
      </form>
    </main>
  );
}
