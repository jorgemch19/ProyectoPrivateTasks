// Le dice a TypeScript qué claves de traducción existen.
// Si escribes t("tareas.añadir") (con una clave que no existe),
// TypeScript lo marca como error antes de ejecutar nada.
import "i18next";

import type es from "./es.json";

declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof es };
  }
}
