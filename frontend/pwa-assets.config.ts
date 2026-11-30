// Los iconos de la app instalable (fase 14C), a partir de public/icono.svg.
//
// No se generan en cada compilación: los PNG se crean una vez y van en el
// repositorio (public/). Si cambias el icono, vuelve a crearlos con:
//
//   docker compose exec frontend npx --yes @vite-pwa/assets-generator@2.0.0
//
// (El generador no es una dependencia del proyecto: usa "sharp", una
// librería pesada para tratar imágenes, que solo hace falta en ese momento.)
//
// - transparent: los iconos normales (192 y 512) y el favicon.ico.
// - maskable: el que Android recorta en círculo o en "squircle". Lleva un
//   margen (padding) para que el recorte no se coma la ✓, y fondo verde.
// - apple: el de la pantalla de inicio del iPhone (por si acaso).
export default {
  headLinkOptions: { preset: "2023" },
  preset: {
    transparent: {
      sizes: [64, 192, 512],
      favicons: [[48, "favicon.ico"]],
    },
    maskable: {
      sizes: [512],
      padding: 0.3,
      resizeOptions: { background: "#1e8e5a" },
    },
    apple: {
      sizes: [180],
      padding: 0.3,
      resizeOptions: { background: "#1e8e5a" },
    },
  },
  images: ["public/icono.svg"],
};
