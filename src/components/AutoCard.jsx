import { S, COLORS } from "../styles";
import { formatEstadia } from "../lib/tiempo";
import { estadoAuto, msEnTaller, resumenTrabajos, tieneRecomendacionUrgente } from "../lib/estadoAuto";
import { peritajePendiente } from "../lib/peritaje";
import { fmtMoney, repuestosAbsorbidos } from "../lib/dinero";

// Foto más chica que antes (etapa 13): la card es un bloque más bajo para
// ver más autos por pantalla.
const THUMB = 64;

// Card de un auto en la lista principal. Cada renglón es de UNA línea
// (nowrap + ellipsis), nunca se parte en dos.
// Es un div (no un <button>) porque adentro va la etiqueta "Peritaje", que
// también se toca.
// verGanancia: false para el perfil limitado (no ve lo que se ganó).
// visita: { n, total } si el auto (la patente) vino más de una vez.
export default function AutoCard({ auto, now, onClick, onPeritaje, verGanancia = true, visita = null }) {
  const estado = estadoAuto(auto);
  const titulo = [auto.marca, auto.modelo, auto.anio].filter(Boolean).join(" ") || "Auto sin datos";
  const entregado = Boolean(auto.fecha_egreso);
  const conPeritajePendiente = !entregado && peritajePendiente(auto);
  // Entregados: cuánto se le ganó (mano de obra − repuestos que absorbió el taller).
  const ganancia = entregado && verGanancia
    ? (auto.ordenes_trabajo || []).reduce((acc, o) => acc + Number(o.mano_obra || 0), 0) -
      repuestosAbsorbidos((auto.gastos || []).filter((g) => g.tipo === "asignado"))
    : null;

  return (
    <div
      role="button"
      tabIndex={0}
      style={{ ...S.card, position: "relative", padding: 10, marginBottom: 8 }}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter") onClick();
      }}
    >
      {tieneRecomendacionUrgente(auto) && <span style={{ ...S.alertaDot, top: 10, right: 10 }} />}
      <div style={{ ...S.cardRow, gap: 10 }}>
        {auto.foto_url ? (
          <img src={auto.foto_url} style={{ ...S.autoThumb, width: THUMB, height: THUMB }} alt="" loading="lazy" decoding="async" />
        ) : (
          <div style={{ ...S.autoThumbVacio, width: THUMB, height: THUMB }}>🚗</div>
        )}

        <div style={{ ...S.cardBody, paddingRight: 12 }}>
          <p style={{ ...S.rowTitle, fontSize: 14.5 }}>
            {titulo}
            {auto.color ? <span style={{ fontWeight: 600, color: "#5F5F5F" }}> · {auto.color}</span> : null}
          </p>

          <div style={{ ...S.lineaFlex, marginTop: 2 }}>
            <span style={S.patenteMini}>{auto.patente?.toUpperCase()}</span>
            <span style={{ ...S.rowSub, margin: 0 }}>{auto.cliente_nombre || "Sin titular"}</span>
            {visita && (
              <span style={{ ...S.rowMeta, margin: 0, flexShrink: 0, fontWeight: 700 }}>
                Visita {visita.n} de {visita.total}
              </span>
            )}
          </div>

          <p style={{ ...S.rowSub, marginTop: 2 }}>{resumenTrabajos(auto)}</p>

          <div style={{ ...S.lineaFlex, marginTop: 4 }}>
            <span style={{ ...S.badge(`${estado.color}22`, estado.color), marginTop: 0, flexShrink: 0 }}>
              {estado.label}
            </span>
            {conPeritajePendiente && (
              <button
                type="button"
                style={{
                  ...S.badge(`${COLORS.amber}22`, COLORS.amber),
                  marginTop: 0,
                  flexShrink: 0,
                  border: "none",
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onPeritaje();
                }}
                aria-label="Hacer el peritaje"
              >
                Peritaje
              </button>
            )}
            {ganancia !== null && (
              <span style={{ ...S.rowMeta, margin: 0, flexShrink: 0, color: ganancia >= 0 ? COLORS.green : COLORS.danger, fontWeight: 800 }}>
                {ganancia >= 0 ? "+" : ""}
                {fmtMoney(ganancia)}
              </span>
            )}
            <span style={{ ...S.rowMeta, margin: 0 }}>⏱ {formatEstadia(msEnTaller(auto, now))}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
