import { useState } from "react";
import { S, COLORS } from "../styles";
import { fmtMoney } from "../lib/dinero";
import AgregarRepuestoModal from "./AgregarRepuestoModal";
import Lightbox from "./Lightbox";

export default function Repuestos({ otId, repuestos, onChange }) {
  const [agregando, setAgregando] = useState(false);
  const [ticketAmpliado, setTicketAmpliado] = useState(null);

  const total = repuestos.reduce((acc, r) => acc + Number(r.costo || 0), 0);

  function handleCreado(nuevo) {
    onChange([...repuestos, nuevo]);
    setAgregando(false);
  }

  return (
    <div style={S.card}>
      <p style={S.sectionTitle}>Repuestos</p>

      {repuestos.length === 0 && <p style={S.rowMeta}>Todavía no hay repuestos cargados.</p>}

      {repuestos.map((r) => (
        <div key={r.id} style={S.checkpointRow}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={S.rowTitle}>{r.descripcion}</p>
            {r.donde_comprado && <p style={S.rowMeta}>{r.donde_comprado}</p>}
          </div>
          <span style={{ fontSize: 14, fontWeight: 700, color: COLORS.text, flexShrink: 0 }}>
            {fmtMoney(r.costo)}
          </span>
          {r.ticket_url && (
            <button style={S.ticketBtn} onClick={() => setTicketAmpliado(r.ticket_url)}>🧾</button>
          )}
        </div>
      ))}

      {repuestos.length > 0 && (
        <div style={S.totalRow}>
          <span>Total</span>
          <span>{fmtMoney(total)}</span>
        </div>
      )}

      <button style={{ ...S.btnSecondary, marginTop: 14 }} onClick={() => setAgregando(true)}>
        + Agregar repuesto
      </button>

      {agregando && (
        <AgregarRepuestoModal otId={otId} onClose={() => setAgregando(false)} onCreado={handleCreado} />
      )}

      <Lightbox url={ticketAmpliado} onClose={() => setTicketAmpliado(null)} />
    </div>
  );
}
