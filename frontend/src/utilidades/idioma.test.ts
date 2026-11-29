// Pruebas del idioma (fase 12): el del navegador, el que se recuerda y
// cómo se aplica.
import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import i18n from "../traducciones/i18n";
import {
  CLAVE_IDIOMA,
  idiomaDelNavegador,
  idiomaRecordado,
  recordarIdioma,
  useIdioma,
} from "./idioma";

describe("idiomaDelNavegador", () => {
  it.each([
    [["es-ES"], "es"],
    [["es-MX", "en-US"], "es"],
    [["en-GB"], "en"],
    [["EN-us"], "en"],
    [["ca-ES", "es-ES", "en"], "es"], // el primero que sea español o inglés
    [["fr-FR", "en-US", "es-ES"], "en"],
    [["de-DE"], "en"], // ni español ni inglés: inglés
    [[], "en"],
  ])("%j → %s", (preferidos, esperado) => {
    expect(idiomaDelNavegador(preferidos)).toBe(esperado);
  });
});

describe("el idioma que recuerda el navegador", () => {
  it("sin nada guardado, el del navegador (en las pruebas, español)", () => {
    expect(idiomaRecordado()).toBe("es");
  });

  it("recuerda el último", () => {
    recordarIdioma("en");

    expect(window.localStorage.getItem(CLAVE_IDIOMA)).toBe("en");
    expect(idiomaRecordado()).toBe("en");
  });

  it("si lo guardado no es un idioma de la app, el del navegador", () => {
    window.localStorage.setItem(CLAVE_IDIOMA, "fr");

    expect(idiomaRecordado()).toBe("es");
  });
});

describe("useIdioma", () => {
  it("cambia los textos, <html lang> y lo recuerda", () => {
    renderHook(() => useIdioma("en"));

    expect(i18n.language).toBe("en");
    expect(i18n.t("panel.ajustes")).toBe("Settings");
    expect(document.documentElement.lang).toBe("en");
    expect(idiomaRecordado()).toBe("en");
  });

  it("al volver a español, vuelven los textos en español", () => {
    const { rerender } = renderHook(({ idioma }) => useIdioma(idioma), {
      initialProps: { idioma: "en" as "es" | "en" },
    });

    rerender({ idioma: "es" });

    expect(i18n.t("panel.ajustes")).toBe("Ajustes");
    expect(document.documentElement.lang).toBe("es");
  });
});
