import { S, COLORS } from "../styles";
import { computeTramos, formatDuracion } from "../lib/tiempo";
import { fmtMoney } from "../lib/dinero";

export default function Rentabilidad({ ot, repuestos, now }) {
  const manoObra = Number(ot.mano_obra || 0);
  const repuestosCobrados = Number(ot.repuestos_cobrados || 0);
  const costoRepuestos = repuestos.reduce((acc, r) => acc + Number(r.costo || 0), 0);
  const ganancia = manoObra + (repuestosCobrados - costoRepuestos);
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
          <p style={S.statLabel}>Repuestos cobrados</p>
          <p style={S.statValue()}>{fmtMoney(repuestosCobrados)}</p>
        </div>
        <div style={S.statTile}>
          <p style={S.statLabel}>Costo de repuestos</p>
          <p style={S.statValue(COLORS.textDim)}>-{fmtMoney(costoRepuestos)}</p>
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
