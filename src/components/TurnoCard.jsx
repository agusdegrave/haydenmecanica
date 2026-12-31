import { useState } from "react";
import { S, COLORS } from "../styles";
import { abrirWhatsappTurno, cambiarEstadoTurno, fmtDiaHora, fmtHorasNum } from "../lib/capacidad";
import Modal from "./Modal";

const btnAccion = (color, lleno = false) => ({
  flex: 1,
  minWidth: 0,
  minHeight: 46,
  borderRadius: 12,
  border: `1.5px solid ${color}`,
  background: lleno ? color : "transparent",
  color: lleno ? "#fff" : color,
  fontSize: 14,
  fontWeight: 800,
  cursor: "pointer",
  fontFamily: "inherit",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
  padding: "0 8px",
});

// Un turno pendiente: cuándo, patente y auto; debajo cliente, qué hay que hacerle y horas,
// con "Ingresar", "WhatsApp" y "Cancelar" (con confirmación).
// lista: en la pestaña "Por ingresar" de En taller va con el mismo diseño que
// las tarjetas de los autos (sombra y patente en chip naranja).
export default function TurnoCard({ turno, onIngresar, onCambio, sinHora = false, lista = false }) {
  const [confirmar, setConfirmar] = useState(false);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState(null);
  const ms = new Date(turno.fecha_hora).getTime();
  // Arriba el auto (patente · marca modelo); abajo cliente · qué se hace · horas.
  const auto = [turno.marca, turno.modelo].filter(Boolean).join(" ");
  const cuando = sinHora ? fmtDiaHora(ms).split(" ").pop() : fmtDiaHora(ms);

  async function cancelar() {
    setProcesando(true);
    setError(null);
    try {
      await cambiarEstadoTurno(turno.id, "cancelado");
      setConfirmar(false);
      onCambio?.();
    } catch (err) {
      setError(err.message);
    }
    setProcesando(false);
  }

  return (
    <div style={lista ? { ...S.cardLista, display: "block", cursor: "default", padding: 14 } : { ...S.card, cursor: "default", padding: 14 }}>
      <div style={{ ...S.lineaFlex }}>
        <span style={{ fontWeight: 800, color: COLORS.accent, fontSize: 14, flexShrink: 0 }}>{cuando}</span>
        {turno.patente && <span style={lista ? S.patenteChip : { ...S.patenteMini, flexShrink: 0 }}>{turno.patente}</span>}
        <span style={{ ...S.rowTitle, fontSize: 14 }}>{auto || (turno.patente ? "Auto sin datos" : "Sin auto")}</span>
        {turno.sobreturno && (
          <span style={{ ...S.badge(`${COLORS.amber}22`, COLORS.amber), marginTop: 0, flexShrink: 0 }}>Sobreturno</span>
        )}
      </div>
      <p style={{ ...S.rowSub, marginTop: 4 }}>
        {[turno.cliente_nombre || "Sin nombre", turno.descripcion, turno.horas_estimadas != null ? fmtHorasNum(turno.horas_estimadas) : "sin estimar"]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
        {onIngresar && (
          <button type="button" style={btnAccion(COLORS.accent, true)} onClick={() => onIngresar(turno)}>
            Ingresar
          </button>
        )}
        <button type="button" style={btnAccion(COLORS.green)} onClick={() => abrirWhatsappTurno(turno)}>
          WhatsApp
        </button>
        <button type="button" style={btnAccion(COLORS.textDim)} onClick={() => setConfirmar(true)}>
          Cancelar
        </button>
      </div>

      {confirmar && (
        <Modal title="¿Cancelar el turno?" onClose={() => !procesando && setConfirmar(false)}>
          <p style={{ ...S.rowSub, whiteSpace: "normal" }}>
            {fmtDiaHora(ms)} · {turno.patente || "sin patente"} · {turno.cliente_nombre || "sin nombre"}. El turno queda como cancelado y
            deja de ocupar lugar en el calendario.
          </p>
          {error && <p style={{ color: COLORS.danger, fontSize: 14, marginTop: 10 }}>{error}</p>}
          <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
            <button style={S.btnSecondary} onClick={() => setConfirmar(false)} disabled={procesando}>Volver</button>
            <button style={{ ...S.btnPrimary, background: COLORS.danger }} onClick={cancelar} disabled={procesando}>
              {procesando ? "Cancelando..." : "Sí, cancelar"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
