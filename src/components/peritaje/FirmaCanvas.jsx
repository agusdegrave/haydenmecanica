import { useEffect, useImperativeHandle, useRef } from "react";
import { COLORS } from "../../styles";

// Recuadro blanco para firmar con el dedo. Expone por `ref`:
//   borrar(), vacio(), aDataUrl() → PNG (data URL), aBlob() → PNG (Blob).
// data-no-swipe: firmando desde el borde izquierdo no se dispara el "volver".
export default function FirmaCanvas({ ref, onCambio, alto = 200 }) {
  const canvasRef = useRef(null);
  const trazado = useRef(false);
  const ultimo = useRef(null);
  const hayTrazo = useRef(false);

  function prepararLienzo() {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(c.clientWidth * dpr);
    c.height = Math.round(alto * dpr);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2.6 * dpr;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    hayTrazo.current = false;
  }

  useEffect(() => {
    prepararLienzo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alto]);

  useImperativeHandle(ref, () => ({
    borrar() {
      prepararLienzo();
      onCambio?.(false);
    },
    vacio: () => !hayTrazo.current,
    aDataUrl: () => canvasRef.current.toDataURL("image/png"),
    aBlob: () =>
      new Promise((resolve, reject) =>
        canvasRef.current.toBlob((b) => (b ? resolve(b) : reject(new Error("No se pudo leer la firma"))), "image/png")
      ),
  }));

  function punto(e) {
    const c = canvasRef.current;
    const r = c.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr };
  }

  function bajar(e) {
    e.preventDefault();
    canvasRef.current.setPointerCapture?.(e.pointerId);
    trazado.current = true;
    const p = punto(e);
    ultimo.current = p;
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.arc(p.x, p.y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fillStyle = "#111";
    ctx.fill();
  }

  function mover(e) {
    if (!trazado.current) return;
    e.preventDefault();
    const p = punto(e);
    const ctx = canvasRef.current.getContext("2d");
    ctx.beginPath();
    ctx.moveTo(ultimo.current.x, ultimo.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ultimo.current = p;
    if (!hayTrazo.current) {
      hayTrazo.current = true;
      onCambio?.(true);
    }
  }

  function soltar() {
    trazado.current = false;
  }

  return (
    <div data-no-swipe style={{ position: "relative" }}>
      <canvas
        ref={canvasRef}
        onPointerDown={bajar}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onPointerLeave={soltar}
        style={{
          width: "100%",
          height: alto,
          display: "block",
          background: "#fff",
          borderRadius: 12,
          border: `2px solid ${COLORS.accent}`,
          touchAction: "none",
          boxSizing: "border-box",
        }}
      />
      <span
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          bottom: 34,
          borderBottom: "1px dashed #bbb",
          pointerEvents: "none",
        }}
      />
      <span
        style={{
          position: "absolute",
          left: 16,
          bottom: 14,
          fontSize: 11,
          color: "#999",
          pointerEvents: "none",
        }}
      >
        Firme aquí con el dedo
      </span>
    </div>
  );
}
