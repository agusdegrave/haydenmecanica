import { S } from "../styles";
import { formatEstadia } from "../lib/tiempo";
import { estadoAuto, msEnTaller, resumenTrabajos, tieneRecomendacionUrgente } from "../lib/estadoAuto";

// Card de un auto en la lista principal. Cada renglón es de UNA línea
// (nowrap + ellipsis), nunca se parte en dos.
export default function AutoCard({ auto, now, onClick }) {
  const estado = estadoAuto(auto);
  const titulo = [auto.marca, auto.modelo, auto.anio].filter(Boolean).join(" ") || "Auto sin datos";

  return (
    <button style={{ ...S.card, position: "relative", padding: 12 }} onClick={onClick}>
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
    </button>
  );
}
