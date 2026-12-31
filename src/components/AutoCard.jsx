import { S, COLORS } from "../styles";
import { formatEstadia } from "../lib/tiempo";
import { estadoAuto, msEnTaller, otsOrdenadas, resumenTrabajos, tieneRecomendacionUrgente } from "../lib/estadoAuto";
import { peritajePendiente } from "../lib/peritaje";
import { fmtMoney, repuestosAbsorbidos } from "../lib/dinero";
import CompartirCliente from "./CompartirCliente";
import { usePlata } from "../lib/plata";

// Card de un auto en la lista principal, con el diseño de la lista de
// Peritajes Titus: foto a la izquierda, auto + patente en chip naranja,
// estado con su puntito, trabajos, etiquetas y compartir arriba a la derecha.
// Cada renglón es de UNA línea (nowrap + ellipsis), nunca se parte en dos.
// Es un div (no un <button>) porque adentro van "Peritaje" y compartir, que
// también se tocan.
// La ganancia no la ve el ayudante (usePlata).
// visita: { n, total } si el auto (la patente) vino más de una vez.
export default function AutoCard({ auto, now, onClick, onPeritaje, visita = null }) {
  const verPlata = usePlata();
  const estado = estadoAuto(auto);
  const titulo = [auto.marca, auto.modelo, auto.anio].filter(Boolean).join(" ") || "Auto sin datos";
  const entregado = Boolean(auto.fecha_egreso);
  const conPeritajePendiente = !entregado && peritajePendiente(auto);
  // Entregados: cuánto se le ganó (mano de obra − repuestos que absorbió el taller).
  const ganancia = entregado && verPlata
    ? (auto.ordenes_trabajo || []).reduce((acc, o) => acc + Number(o.mano_obra || 0), 0) -
      repuestosAbsorbidos((auto.gastos || []).filter((g) => g.tipo === "asignado"))
    : null;
  // El link del cliente usa el token del primer trabajo (igual que la ficha).
  const token = otsOrdenadas(auto).find((o) => o.token_publico)?.token_publico;

  return (
    <div
      role="button"
      tabIndex={0}
      style={S.cardLista}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter") onClick();
      }}
    >
      <div style={S.fotoLista}>
        <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 17H3a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h2" />
          <path d="M19 17h2a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2" />
          <rect x="5" y="5" width="14" height="12" rx="2" />
          <circle cx="8.5" cy="13.5" r="1" />
          <circle cx="15.5" cy="13.5" r="1" />
        </svg>
        {auto.foto_url && <img src={auto.foto_url} style={S.fotoListaImg} alt="" loading="lazy" decoding="async" />}
        {tieneRecomendacionUrgente(auto) && <span style={{ ...S.alertaDot, top: 7, right: 7, boxShadow: "0 0 0 2px #fff" }} />}
      </div>

      <div style={S.cuerpoLista}>
        {/* Renglón 1: auto + patente */}
        <div style={{ ...S.renglonLista, alignItems: "baseline" }}>
          <span style={S.tituloLista}>{titulo}</span>
          {auto.patente && <span style={S.patenteChip}>{auto.patente.toUpperCase()}</span>}
        </div>

        {/* Renglón 2: estado · cliente */}
        <div style={{ ...S.renglonLista, gap: 5, fontSize: 12 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 700, color: estado.color, flexShrink: 0 }}>
            <span style={{ width: 6, height: 6, borderRadius: "50%", background: estado.color, display: "inline-block" }} />
            {estado.label}
          </span>
          <span style={{ color: COLORS.inputBorder, flexShrink: 0 }}>·</span>
          <span style={S.textoLista}>{auto.cliente_nombre || "Sin titular"}</span>
        </div>

        {/* Renglón 3: trabajos */}
        <span style={{ ...S.textoLista, color: COLORS.text, fontWeight: 600 }}>
          {/* Ingresó solo con síntomas (todavía sin trabajos): se muestran. */}
          {(auto.ordenes_trabajo || []).length === 0 && auto.notas_ingreso
            ? `Síntomas: ${auto.notas_ingreso}`
            : resumenTrabajos(auto)}
        </span>

        {/* Renglón 4: etiquetas + tiempo en el taller + color */}
        <div style={S.renglonLista}>
          {conPeritajePendiente && (
            <button
              type="button"
              style={{ ...S.pildoraLista(COLORS.amber), cursor: "pointer" }}
              onClick={(e) => {
                e.stopPropagation();
                onPeritaje();
              }}
              aria-label="Hacer el peritaje"
            >
              Peritaje
            </button>
          )}
          {visita && (
            <span style={S.pildoraLista(COLORS.blue)}>
              Visita {visita.n} de {visita.total}
            </span>
          )}
          {ganancia !== null && (
            <span style={{ ...S.pildoraLista(ganancia >= 0 ? COLORS.green : COLORS.danger), borderRadius: 999, fontWeight: 800 }}>
              {ganancia >= 0 ? "+" : "−"}
              {fmtMoney(Math.abs(ganancia))}
            </span>
          )}
          <span style={{ ...S.textoLista, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>
            {[formatEstadia(msEnTaller(auto, now)), auto.color].filter(Boolean).join(" · ")}
          </span>
        </div>
      </div>

      <CompartirCliente token={token} auto={auto} enLista />
    </div>
  );
}
