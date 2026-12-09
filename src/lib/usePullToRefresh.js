import { useEffect, useRef, useState } from "react";

const UMBRAL = 70; // px (ya amortiguados) que hay que tirar para que actualice
const MAX = 110;
const BORDE_SWIPE_ATRAS = 20; // ese borde izquierdo es del swipe-atrás (App.jsx)

// Tirar la pantalla hacia abajo estando arriba de todo → llama a onRefresh().
// Devuelve { distancia, refrescando, listo } para dibujar el indicador.
// No se activa dentro de modales (data-no-swipe) ni desde el borde izquierdo.
export function usePullToRefresh(onRefresh) {
  const [distancia, setDistancia] = useState(0);
  const [refrescando, setRefrescando] = useState(false);
  const onRefreshRef = useRef(onRefresh);
  const refrescandoRef = useRef(false);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  });

  useEffect(() => {
    let sx = null, sy = null, tirando = false, dist = 0;

    const onStart = (e) => {
      sx = null;
      if (refrescandoRef.current || e.touches.length !== 1 || window.scrollY > 0) return;
      const t = e.touches[0];
      if (t.clientX <= BORDE_SWIPE_ATRAS) return;
      if (e.target?.closest?.("[data-no-swipe]")) return;
      sx = t.clientX; sy = t.clientY; tirando = false; dist = 0;
    };

    const onMove = (e) => {
      if (sx === null) return;
      const t = e.touches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (!tirando) {
        if (dy <= 8 || Math.abs(dx) > dy || window.scrollY > 0) {
          if (dy < 0 || Math.abs(dx) > Math.abs(dy)) sx = null; // es scroll o swipe, no tirón
          return;
        }
        tirando = true;
      }
      if (e.cancelable) e.preventDefault(); // que iOS no haga el rebote mientras tiramos
      dist = Math.min(MAX, Math.max(0, dy * 0.5));
      setDistancia(dist);
    };

    const onEnd = async () => {
      if (sx === null) return;
      sx = null;
      if (!tirando) return;
      tirando = false;
      if (dist < UMBRAL) {
        setDistancia(0);
        return;
      }
      refrescandoRef.current = true;
      setRefrescando(true);
      setDistancia(0);
      try {
        await onRefreshRef.current?.();
      } finally {
        refrescandoRef.current = false;
        setRefrescando(false);
      }
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd, { passive: true });
    window.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  return { distancia, refrescando, listo: distancia >= UMBRAL };
}
