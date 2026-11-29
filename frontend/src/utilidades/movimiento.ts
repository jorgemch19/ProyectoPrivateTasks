// ¿Ha pedido la persona menos movimiento en pantalla?
//
// Windows, macOS, Android e iOS tienen un ajuste de accesibilidad para
// reducir las animaciones (a algunas personas les marean). El navegador lo
// cuenta con la "media query" prefers-reduced-motion. Si está activado, la
// app no anima nada: por ejemplo, al completar una tarea, se completa al
// momento (ver FilaTarea).
//
// Si el navegador no sabe responder (no tiene matchMedia, como el navegador
// de mentira de las pruebas), se hace lo más sencillo: sin animación.
export function prefiereMenosMovimiento(): boolean {
  if (typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
