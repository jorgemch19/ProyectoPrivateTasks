// La primera vez, sin ninguna lista (spec, apartado 3: "Primera vez: sin
// listas, un mensaje invita a crear la primera lista"). La lista se crea
// aquí mismo.
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useSinConexion } from "../api/conexion";
import { useCrearLista } from "../api/listas";
import { IlustracionPrimeraVez } from "./Ilustraciones";

export function PrimeraVez() {
  const { t } = useTranslation();
  const crear = useCrearLista();
  const [nombre, setNombre] = useState("");
  const idTitulo = useId();

  function crearLista(evento: FormEvent) {
    evento.preventDefault();
    const limpio = nombre.trim();
    if (!limpio) {
      return; // spec: nombre vacío → no se crea nada
    }
    crear.mutate(limpio);
    setNombre("");
  }

  // Fase 14D: sin conexión no se puede crear la lista.
  const sinConexion = useSinConexion();

  return (
    <section className="primera-vez" aria-labelledby={idTitulo}>
      <IlustracionPrimeraVez />
      <h2 id={idTitulo} className="primera-vez__titulo">
        {t("primeraVez.titulo")}
      </h2>
      <p className="primera-vez__texto">{t("primeraVez.texto")}</p>
      <form className="primera-vez__formulario" onSubmit={crearLista}>
        <input
          disabled={sinConexion}
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
          placeholder={t("primeraVez.ejemplo")}
          aria-label={t("listas.nombre")}
          maxLength={100}
        />
        <button type="submit" className="boton-principal" disabled={sinConexion}>
          {t("primeraVez.crear")}
        </button>
      </form>
    </section>
  );
}
