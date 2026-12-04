import { S, COLORS } from "../styles";
import { computeTramos, formatDuracion } from "../lib/tiempo";
import { fmtMoney, gananciaOt, repuestosAbsorbidos, repuestosCobrados } from "../lib/dinero";

// Ganancia de un trabajo = mano de obra − repuestos que absorbe el taller.
// (Los repuestos que se cobran van al costo: no suman ni restan.)
export default function Rentabilidad({ ot, gastos, now }) {
  const manoObra = Number(ot.mano_obra || 0);
  const cobrados = repuestosCobrados(gastos);
  const absorbidos = repuestosAbsorbidos(gastos);
  const ganancia = gananciaOt(ot, gastos);
  const tiempoTrabajo = computeTramos(ot.ot_eventos || [], now).trabajo;

  return (
    <div style={S.card}>
      <p style={S.sectionTitle}>Rentabilidad</p>
      <div style={S.statGrid}>
        <div style={S.statTile}>
          <p style={S.statLabel}>Mano de obra</p>
          <p style={S.statValue()}>{fmtMoney(manoObra)}</p>
        </div>
        <div style={S.statTile}>
          <p style={S.statLabel}>Repuestos (al costo)</p>
          <p style={S.statValue(COLORS.textDim)}>{fmtMoney(cobrados)}</p>
        </div>
        <div style={S.statTile}>
          <p style={S.statLabel}>Absorbe el taller</p>
          <p style={S.statValue(absorbidos > 0 ? COLORS.amber : COLORS.textDim)}>-{fmtMoney(absorbidos)}</p>
        </div>
        <div style={S.statTile}>
          <p style={S.statLabel}>Ganancia</p>
          <p style={S.statValue(ganancia >= 0 ? COLORS.green : COLORS.danger)}>{fmtMoney(ganancia)}</p>
        </div>
        <div style={{ ...S.statTile, gridColumn: "1 / -1" }}>
          <p style={S.statLabel}>Tiempo trabajado</p>
          <p style={S.statValue()}>{formatDuracion(tiempoTrabajo)}</p>
        </div>
      </div>
    </div>
  );
}
