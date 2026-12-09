import { S, COLORS } from "../styles";
import { fmtHorasNum } from "../lib/capacidad";

const PASO = 0.5;

const btn = {
  width: 48,
  height: 48,
  borderRadius: 12,
  border: `1.5px solid ${COLORS.inputBorder}`,
  background: COLORS.inputBg,
  color: COLORS.text,
  fontSize: 22,
  fontWeight: 800,
  cursor: "pointer",
  fontFamily: "inherit",
  flexShrink: 0,
};

// Horas estimadas: − 6 h + (pasos de 0,5 h). null = sin cargar.
export default function HorasInput({ value, onChange, label = "Horas estimadas", obligatorio = false }) {
  const v = value == null ? null : Number(value);
  const bajar = () => onChange(v == null || v <= PASO ? null : v - PASO);
  const subir = () => onChange(v == null ? 1 : v + PASO);
  return (
    <div style={S.field}>
      <label style={S.label}>{label}{obligatorio ? " *" : ""}</label>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button type="button" style={btn} onClick={bajar} aria-label="Media hora menos">−</button>
        <span
          style={{
            minWidth: 72,
            textAlign: "center",
            fontSize: 18,
            fontWeight: 800,
            color: v == null ? COLORS.textFaint : COLORS.text,
            whiteSpace: "nowrap",
          }}
        >
          {v == null ? "— h" : fmtHorasNum(v)}
        </span>
        <button type="button" style={btn} onClick={subir} aria-label="Media hora más">+</button>
      </div>
    </div>
  );
}
