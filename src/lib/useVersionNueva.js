import { useEffect, useState } from "react";

// ¿Hay una versión nueva publicada?
//
// Cada build lleva su versión adentro del código (__APP_VERSION__, ver
// vite.config.js) y la publica también en /version.json. Acá se pide
// /version.json (sin caché) y, si no coincide con la que está corriendo, es
// que se publicó otra. Se revisa:
//   - al abrir la app,
//   - al volver a ella (desde otra app o pestaña),
//   - cada 5 minutos mientras está abierta.
// En `npm run dev` no se revisa.

const CADA_MS = 5 * 60 * 1000;
// eslint-disable-next-line no-undef
const VERSION_ACTUAL = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev";

async function versionPublicada() {
  const r = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) return null;
  const data = await r.json();
  return data?.version || null;
}

export function useVersionNueva() {
  const [hayNueva, setHayNueva] = useState(false);

  useEffect(() => {
    if (VERSION_ACTUAL === "dev") return undefined;
    let activo = true;
    let ultimaRevision = 0;

    async function revisar() {
      // Varios avisos juntos (volver + foco) cuentan como una sola revisión.
      if (Date.now() - ultimaRevision < 10000) return;
      ultimaRevision = Date.now();
      try {
        const v = await versionPublicada();
        if (activo && v && v !== VERSION_ACTUAL) setHayNueva(true);
      } catch {
        /* sin conexión: se vuelve a probar en la próxima */
      }
    }

    function alVolver() {
      if (document.visibilityState === "visible") revisar();
    }

    revisar();
    const intervalo = setInterval(revisar, CADA_MS);
    document.addEventListener("visibilitychange", alVolver);
    window.addEventListener("focus", revisar);
    window.addEventListener("online", revisar);
    return () => {
      activo = false;
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", alVolver);
      window.removeEventListener("focus", revisar);
      window.removeEventListener("online", revisar);
    };
  }, []);

  return hayNueva;
}

// Recarga trayendo la versión nueva (no la guardada por el navegador).
export function recargarConVersionNueva() {
  const url = new URL(window.location.href);
  url.searchParams.set("v", Date.now().toString(36));
  window.location.replace(url.toString());
}
