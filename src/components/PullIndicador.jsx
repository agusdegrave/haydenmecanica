import { COLORS } from "../styles";

// Franja que aparece arriba al tirar la pantalla para actualizar.
export default function PullIndicador({ distancia, refrescando, listo }) {
  const alto = refrescando ? 44 : distancia;
  return (
    <div
      style={{
        height: alto,
        overflow: "hidden",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: listo || refrescando ? COLORS.accent : COLORS.textDim,
        fontSize: 13,
        fontWeight: 700,
        whiteSpace: "nowrap",
        transition: distancia > 0 && !refrescando ? "none" : "height 0.2s ease",
      }}
    >
      {refrescando ? "Actualizando..." : listo ? "↑ Soltá para actualizar" : "↓ Tirá para actualizar"}
    </div>
  );
}
