import { S, COLORS } from "../styles";
import { formatDuracion, tiempoDesde, tiempoTrabajadoNeto } from "../lib/tiempo";

export default function EstadoOtBadge({ ot, now }) {
  if (!ot) return null;

  if (ot.estado === "terminada") {
    return <span style={S.badge(`${COLORS.green}22`, COLORS.green)}>✓ Terminada</span>;
  }

  if (ot.estado === "en_trabajo") {
    const ms = tiempoTrabajadoNeto(ot.ot_eventos || [], now);
    return (
      <span style={S.badge(`${COLORS.accent}22`, COLORS.accent)}>
        ● En trabajo hace {formatDuracion(ms)}
      </span>
    );
  }

  if (ot.estado === "pausada") {
    return <span style={S.badge(`${COLORS.amber}22`, COLORS.amber)}>❙❙ Pausada</span>;
  }

  if (ot.estado === "comprando_repuestos") {
    return <span style={S.badge(`${COLORS.blue}22`, COLORS.blue)}>Comprando repuestos</span>;
  }

  // en_espera
  const ms = tiempoDesde(ot.created_at, now);
  return (
    <span style={S.badge(`${COLORS.textDim}22`, COLORS.textDim)}>
      En espera hace {formatDuracion(ms)}
    </span>
  );
}
