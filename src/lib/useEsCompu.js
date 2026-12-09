import { useEffect, useState } from "react";

// Pantalla ancha (computadora). El mismo corte está en index.css
// (--tabbar-h), para que el botón fijo de abajo no deje el hueco de la barra.
export const ANCHO_COMPU = 900;
const QUERY = `(min-width: ${ANCHO_COMPU}px)`;

export function useEsCompu() {
  const [es, setEs] = useState(() => typeof window !== "undefined" && window.matchMedia?.(QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(QUERY);
    if (!mq) return;
    const onCambio = () => setEs(mq.matches);
    onCambio();
    mq.addEventListener?.("change", onCambio);
    return () => mq.removeEventListener?.("change", onCambio);
  }, []);
  return Boolean(es);
}
