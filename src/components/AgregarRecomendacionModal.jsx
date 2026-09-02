import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S, COLORS } from "../styles";
import Modal from "./Modal";

const OPCIONES = [
  { valor: "urgente", label: "Urgente", color: COLORS.danger },
  { valor: "pronto", label: "Pronto", color: COLORS.accent },
  { valor: "sugerido", label: "Sugerido", color: COLORS.textDim },
];

export default function AgregarRecomendacionModal({ autoId, onClose, onCreada }) {
  const [texto, setTexto] = useState("");
  const [urgencia, setUrgencia] = useState("sugerido");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  async function guardar(e) {
    e.preventDefault();
    if (!texto.trim()) {
      setError("Escribí la recomendación.");
      return;
    }
    setGuardando(true);
    setError(null);

    const { data, error: errInsert } = await supabase
      .from("recomendaciones")
      .insert({ auto_id: autoId, texto: texto.trim(), urgencia })
      .select()
      .single();

    if (errInsert) {
      setError(errInsert.message);
      setGuardando(false);
      return;
    }

    onCreada(data);
  }

  return (
    <Modal title="Agregar recomendación" onClose={onClose}>
      <form onSubmit={guardar}>
        <div style={S.field}>
          <label style={S.label}>Urgencia</label>
          <div style={{ display: "flex", gap: 8 }}>
            {OPCIONES.map((op) => (
              <button
                type="button"
                key={op.valor}
                onClick={() => setUrgencia(op.valor)}
                style={{
                  flex: 1,
                  padding: "10px 6px",
                  borderRadius: 10,
                  border: `1.5px solid ${op.color}`,
                  background: urgencia === op.valor ? `${op.color}33` : "transparent",
                  color: op.color,
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                {op.label}
              </button>
            ))}
          </div>
        </div>

        <div style={S.field}>
          <label style={S.label}>Recomendación *</label>
          <textarea
            style={S.textarea}
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Cambiar pastillas de freno en el próximo service..."
            autoFocus
          />
        </div>

        {error && <p style={{ color: "#EF4444", fontSize: 13, marginBottom: 12 }}>{error}</p>}

        <button style={S.btnPrimary} type="submit" disabled={guardando}>
          {guardando ? "Guardando..." : "Guardar"}
        </button>
      </form>
    </Modal>
  );
}
