import { S, COLORS } from "../styles";
import { fmtDiaHora } from "../lib/capacidad";

// Tarjeta chica: "Trabajo hasta jue 11/12 15:00 · Primer turno libre: jue
// 11/12 15:00" (+ trabajos sin estimar). Va arriba del Calendario.
export default function ResumenCapacidad({ cap, onClick }) {
  if (!cap) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        ...S.card,
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "12px 14px",
        borderColor: `${COLORS.accent}55`,
        cursor: onClick ? "pointer" : "default",
        fontFamily: "inherit",
        color: COLORS.text,
      }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={COLORS.accent} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
        <rect x="3" y="4.5" width="18" height="16" rx="2.5" />
        <path d="M3 9.5h18M8 3v3M16 3v3" />
      </svg>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ ...S.rowTitle, fontSize: 14, margin: 0 }}>
          {cap.hayTrabajo ? `Trabajo hasta ${fmtDiaHora(cap.finTrabajo)}` : "Sin trabajo pendiente"}
          {" · "}
          <span style={{ color: COLORS.green }}>Primer turno libre: {fmtDiaHora(cap.primerLibre)}</span>
        </p>
        {(cap.sinEstimar > 0 || cap.sobreturnos.length > 0) && (
          <p style={{ ...S.rowMeta, margin: "3px 0 0", color: COLORS.amber }}>
            {[
              cap.sinEstimar > 0 && `${cap.sinEstimar} ${cap.sinEstimar === 1 ? "trabajo sin estimar" : "trabajos sin estimar"}`,
              cap.sobreturnos.length > 0 && `${cap.sobreturnos.length} ${cap.sobreturnos.length === 1 ? "sobreturno" : "sobreturnos"} aparte`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>
      {onClick && <span style={{ color: COLORS.textFaint, fontSize: 22, flexShrink: 0 }}>›</span>}
    </button>
  );
}
