import { useEffect, useState } from "react";

// Fuerza un re-render periódico para que los contadores en vivo
// (tiempo en espera, tiempo trabajado) avancen en pantalla sin recargar.
export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
