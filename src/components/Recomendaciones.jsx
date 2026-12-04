import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S, COLORS } from "../styles";
import { fmtFecha } from "../lib/tiempo";
import AgregarRecomendacionModal from "./AgregarRecomendacionModal";

const URGENCIA_ORDEN = { urgente: 0, pronto: 1, sugerido: 2 };
const URGENCIA_INFO = {
  urgente: { label: "Urgente", color: COLORS.danger },
  pronto: { label: "Pronto", color: COLORS.accent },
  sugerido: { label: "Sugerido", color: COLORS.textDim },
};

export default function Recomendaciones({ autoId, recomendaciones, onChange, soloLectura = false }) {
  const [agregando, setAgregando] = useState(false);

  const pendientes = recomendaciones
    .filter((r) => !r.resuelta)
    .sort(
      (a, b) =>
        URGENCIA_ORDEN[a.urgencia] - URGENCIA_ORDEN[b.urgencia] ||
        new Date(a.created_at) - new Date(b.created_at)
    );

  function handleCreada(nueva) {
    onChange([...recomendaciones, nueva]);
    setAgregando(false);
  }

  async function resolver(r) {
    const { error } = await supabase.from("recomendaciones").update({ resuelta: true }).eq("id", r.id);
    if (!error) {
      onChange(recomendaciones.map((x) => (x.id === r.id ? { ...x, resuelta: true } : x)));
    }
  }

  return (
    <div style={S.card}>
      <p style={S.sectionTitle}>Recomendaciones</p>

      {pendientes.length === 0 && <p style={S.rowMeta}>Sin recomendaciones pendientes.</p>}

      {pendientes.map((r) => {
        const info = URGENCIA_INFO[r.urgencia];
        return (
          <div key={r.id} style={S.recoRow}>
            <div style={S.recoHead}>
              <span style={{ ...S.badge(`${info.color}22`, info.color), marginTop: 0 }}>{info.label}</span>
              <span style={S.rowMeta}>{fmtFecha(r.created_at)}</span>
            </div>
            <p style={S.recoTexto}>{r.texto}</p>
            {!soloLectura && <button style={S.linkBtn} onClick={() => resolver(r)}>✓ Marcar resuelta</button>}
          </div>
        );
      })}

      {!soloLectura && (
        <button style={{ ...S.btnSecondary, marginTop: 14 }} onClick={() => setAgregando(true)}>
          + Agregar recomendación
        </button>
      )}

      {agregando && (
        <AgregarRecomendacionModal
          autoId={autoId}
          onClose={() => setAgregando(false)}
          onCreada={handleCreada}
        />
      )}
    </div>
  );
}
