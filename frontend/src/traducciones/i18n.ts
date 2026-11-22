// Traducciones: todos los textos de la pantalla salen de archivos JSON.
// En el código se escribe t("tareas.anadir") en vez de "Añadir tarea".
// En la fase 12 bastará con añadir en.json para tener la app en inglés.
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import es from "./es.json";

void i18n.use(initReactI18next).init({
  resources: { es: { translation: es } },
  lng: "es",
  fallbackLng: "es",
  // React ya protege los textos al mostrarlos; i18next no tiene que hacerlo.
  interpolation: { escapeValue: false },
});

export default i18n;
