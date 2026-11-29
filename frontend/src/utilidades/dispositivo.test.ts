// Pruebas del nombre de cada dispositivo y de su último uso (fase 12E).
import { describe, expect, it } from "vitest";

import i18n from "../traducciones/i18n";
import { leerDispositivo, nombreDispositivo, textoUltimoUso } from "./dispositivo";
import { ponerZonaHoraria } from "./zona";

// User-Agents de verdad (copiados de cada navegador).
const UA = {
  chromeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
  edgeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 Edg/142.0.0.0",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36",
  samsungAndroid:
    "Mozilla/5.0 (Linux; Android 14; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/27.0 Chrome/125.0.0.0 Mobile Safari/537.36",
  firefoxLinux: "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0",
  safariMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
  safariIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  chromeIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/142.0.0.0 Mobile/15E148 Safari/604.1",
  chromebook:
    "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36",
};

describe("leerDispositivo y nombreDispositivo", () => {
  it.each([
    [UA.chromeWindows, "Chrome en Windows", false],
    [UA.edgeWindows, "Edge en Windows", false], // dice "Chrome", pero es Edge
    [UA.chromeAndroid, "Chrome en Android", true], // dice "Linux", pero es Android
    [UA.samsungAndroid, "Samsung Internet en Android", true],
    [UA.firefoxLinux, "Firefox en Linux", false],
    [UA.safariMac, "Safari en macOS", false],
    [UA.safariIphone, "Safari en iPhone", true], // dice "Mac OS X", pero es un iPhone
    [UA.chromeIphone, "Chrome en iPhone", true],
    [UA.chromebook, "Chrome en ChromeOS", false],
  ])("%s → %s", (userAgent, nombre, movil) => {
    const datos = leerDispositivo(userAgent);

    expect(nombreDispositivo(datos)).toBe(nombre);
    expect(datos.movil).toBe(movil);
  });

  it("si solo se reconoce una parte, esa; si ninguna, «Dispositivo desconocido»", () => {
    expect(nombreDispositivo(leerDispositivo("Algo raro (Windows)"))).toBe("Windows");
    expect(nombreDispositivo(leerDispositivo("Firefox/140.0"))).toBe("Firefox");
    expect(nombreDispositivo(leerDispositivo(""))).toBe("Dispositivo desconocido");
    expect(nombreDispositivo(leerDispositivo("python-httpx/0.28"))).toBe("Dispositivo desconocido");
  });

  it("en inglés", async () => {
    await i18n.changeLanguage("en");

    expect(nombreDispositivo(leerDispositivo(UA.chromeAndroid))).toBe("Chrome on Android");
    expect(nombreDispositivo(leerDispositivo(""))).toBe("Unknown device");
  });
});

describe("textoUltimoUso", () => {
  const AHORA = new Date("2026-11-29T18:00:00Z");

  it("hace menos de 5 minutos: «Activo ahora»", () => {
    expect(textoUltimoUso("2026-11-29T17:57:00Z", AHORA)).toBe("Activo ahora");
  });

  it("si no, el día y la hora, en la zona horaria de la app", () => {
    ponerZonaHoraria("Europe/Madrid");

    // 09:00 en UTC son las 10:00 en Madrid.
    expect(textoUltimoUso("2026-11-27T09:00:00Z", AHORA)).toBe("Último uso: 27 nov 2026, 10:00");
  });
});
