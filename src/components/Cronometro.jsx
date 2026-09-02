import { S } from "../styles";
import { computeTramos, fmtHHMMSS, fmtCorto } from "../lib/tiempo";

export default function Cronometro({ ot, now }) {
  const { trabajo, repuestos, pausas } = computeTramos(ot.ot_eventos || [], now);

  return (
    <div style={S.cronoCard}>
      <div style={S.cronoNumero}>{fmtHHMMSS(trabajo)}</div>
      <div style={S.cronoSub}>
        Repuestos: {fmtCorto(repuestos)} · Pausas: {fmtCorto(pausas)}
      </div>
    </div>
  );
}
