import { S, COLORS } from "../styles";
import { formatEstadia } from "../lib/tiempo";
import { estadoAuto, msEnTaller, resumenTrabajos, tieneRecomendacionUrgente } from "../lib/estadoAuto";
import { peritajePendiente } from "../lib/peritaje";

// Card de un auto en la lista principal. Cada renglón es de UNA línea
// (nowrap + ellipsis), nunca se parte en dos.
// Es un div (no un <button>) porque adentro va el botón "Hacer peritaje".
export default function AutoCard({ auto, now, onClick, onPeritaje }) {
  const estado = estadoAuto(auto);
  const titulo = [auto.marca, auto.modelo, auto.anio].filter(Boolean).join(" ") || "Auto sin datos";
  const conPeritajePendiente = !auto.fecha_egreso && peritajePendiente(auto);

  return (
    <div
      role="button"
      tabIndex={0}
      style={{ ...S.card, position: "relative", padding: 12 }}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter") onClick();
      }}
    >
      {tieneRecomendacionUrgente(auto) && <span style={S.alertaDot} />}
      <div style={S.cardRow}>
        {auto.foto_url ? (
          <img src={auto.foto_url} style={S.autoThumb} alt="" loading="lazy" decoding="async" />
        ) : (
          <div style={S.autoThumbVacio}>🚗</div>
        )}

        <div style={{ ...S.cardBody, paddingRight: 14 }}>
          <p style={S.rowTitle}>
            {titulo}
            {auto.color ? <span style={{ fontWeight: 600, color: "#A3A3A3" }}> · {auto.color}</span> : null}
          </p>

          <div style={S.lineaFlex}>
            <span style={S.patenteMini}>{auto.patente?.toUpperCase()}</span>
            <span style={{ ...S.rowSub, margin: 0 }}>{auto.cliente_nombre || "Sin titular"}</span>
          </div>

          <p style={S.rowSub}>{resumenTrabajos(auto)}</p>

          <div style={{ ...S.lineaFlex, marginTop: 6 }}>
            <span style={{ ...S.badge(`${estado.color}22`, estado.color), marginTop: 0, flexShrink: 0 }}>
              {estado.label}
            </span>
            <span style={{ ...S.rowMeta, margin: 0 }}>⏱ {formatEstadia(msEnTaller(auto, now))}</span>
          </div>
        </div>
      </div>

      {conPeritajePendiente && (
        <div style={{ ...S.lineaFlex, marginTop: 10, justifyContent: "space-between" }}>
          <span style={{ ...S.badge(`${COLORS.amber}22`, COLORS.amber), marginTop: 0 }}>Peritaje pendiente</span>
          <button
            type="button"
            style={S.btnChico}
            onClick={(e) => {
              e.stopPropagation();
              onPeritaje();
            }}
          >
            Hacer peritaje
          </button>
        </div>
      )}
    </div>
  );
}
