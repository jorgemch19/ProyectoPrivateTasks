// Traducciones: todos los textos de la pantalla salen de archivos JSON.
// En el código se escribe t("tareas.anadir") en vez de "Añadir tarea".
// Fase 12: español (es.json) e inglés (en.json). El idioma con el que se
// empieza es el que recuerda este navegador (o el del navegador); después,
// App.tsx pone el de Ajustes (utilidades/idioma.ts).
import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import { idiomaRecordado } from "../utilidades/idioma";
import en from "./en.json";
import es from "./es.json";

void i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en } },
  lng: idiomaRecordado(),
  // Si a en.json le faltara un texto, se vería el de español. Una prueba
  // (traducciones.test.ts) vigila que no falte ninguno.
  fallbackLng: "es",
  supportedLngs: ["es", "en"],
  // React ya protege los textos al mostrarlos; i18next no tiene que hacerlo.
  interpolation: { escapeValue: false },
});

export default i18n;
