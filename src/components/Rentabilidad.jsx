import { S, COLORS } from "../styles";
import { computeTramos, formatDuracion } from "../lib/tiempo";
import { fmtMoney } from "../lib/dinero";

export default function Rentabilidad({ ot, repuestos, now }) {
  const totalRepuestos = repuestos.reduce((acc, r) => acc + Number(r.costo || 0), 0);
  const presupuesto = Number(ot.presupuesto || 0);
  const ganancia = presupuesto - totalRepuestos;
  const tiempoTrabajo = computeTramos(ot.ot_eventos || [], now).trabajo;

  return (
    <div style={S.card}>
      <p style={S.sectionTitle}>Rentabilidad</p>
      <div style={S.statGrid}>
        <div style={S.statTile}>
          <p style={S.statLabel}>Presupuesto</p>
          <p style={S.statValue()}>{fmtMoney(presupuesto)}</p>
        </div>
        <div style={S.statTile}>
          <p style={S.statLabel}>Repuestos</p>
          <p style={S.statValue(COLORS.textDim)}>-{fmtMoney(totalRepuestos)}</p>
        </div>
        <div style={S.statTile}>
          <p style={S.statLabel}>Ganancia</p>
          <p style={S.statValue(ganancia >= 0 ? COLORS.green : COLORS.danger)}>{fmtMoney(ganancia)}</p>
        </div>
        <div style={S.statTile}>
          <p style={S.statLabel}>Tiempo trabajado</p>
          <p style={S.statValue()}>{formatDuracion(tiempoTrabajo)}</p>
        </div>
      </div>
    </div>
  );
}
