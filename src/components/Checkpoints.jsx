import { useState } from "react";
import { useSinGuardar } from "../lib/sinGuardar";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import CheckpointRow from "./CheckpointRow";
import CheckpointDetalle from "./CheckpointDetalle";

function ordenar(cps) {
  return [...cps].sort(
    (a, b) => a.orden - b.orden || new Date(a.created_at) - new Date(b.created_at)
  );
}

export default function Checkpoints({ otId, checkpoints, onChange }) {
  const [agregando, setAgregando] = useState(false);
  const [nuevoTitulo, setNuevoTitulo] = useState("");
  const [detalleAbierto, setDetalleAbierto] = useState(null);
  // Un checkpoint a medio escribir frena el aviso de "Actualizar".
  useSinGuardar(agregando && nuevoTitulo.trim() !== "");

  const ordenados = ordenar(checkpoints);

  async function agregarCheckpoint(e) {
    e.preventDefault();
    const titulo = nuevoTitulo.trim();
    if (!titulo) return;

    const { data, error } = await supabase
      .from("checkpoints")
      .insert({ ot_id: otId, titulo, orden: checkpoints.length })
      .select()
      .single();

    if (!error) {
      onChange([...checkpoints, { ...data, checkpoint_fotos: [] }]);
      setNuevoTitulo("");
      setAgregando(false);
    }
  }

  async function toggleCompletado(cp) {
    const completado = !cp.completado;
    const completado_at = completado ? new Date().toISOString() : null;
    const { error } = await supabase
      .from("checkpoints")
      .update({ completado, completado_at })
      .eq("id", cp.id);
    if (!error) {
      onChange(checkpoints.map((c) => (c.id === cp.id ? { ...c, completado, completado_at } : c)));
    }
  }

  function actualizarCheckpoint(cpActualizado) {
    onChange(checkpoints.map((c) => (c.id === cpActualizado.id ? cpActualizado : c)));
    // Si mientras se guardaba (nota o foto) el modal ya se cerró, no reabrirlo:
    // guardarNota/subirFotos son async y pueden resolver después del cierre.
    setDetalleAbierto((actual) => (actual && actual.id === cpActualizado.id ? cpActualizado : actual));
  }

  return (
    <div style={S.card}>
      <p style={S.sectionTitle}>Checkpoints</p>

      {ordenados.length === 0 && <p style={S.rowMeta}>Todavía no hay pasos cargados.</p>}

      {ordenados.map((cp) => (
        <CheckpointRow
          key={cp.id}
          cp={cp}
          onToggle={() => toggleCompletado(cp)}
          onOpen={() => setDetalleAbierto(cp)}
        />
      ))}

      {agregando ? (
        <form onSubmit={agregarCheckpoint} style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <input
            style={{ ...S.input, flex: 1 }}
            autoFocus
            value={nuevoTitulo}
            onChange={(e) => setNuevoTitulo(e.target.value)}
            placeholder="Título del paso"
            onBlur={() => { if (!nuevoTitulo.trim()) setAgregando(false); }}
          />
          <button type="submit" style={{ ...S.btnPrimary, width: "auto", padding: "13px 18px", marginTop: 0 }}>
            OK
          </button>
        </form>
      ) : (
        <button style={{ ...S.btnSecondary, marginTop: 14 }} onClick={() => setAgregando(true)}>
          + Agregar paso
        </button>
      )}

      {detalleAbierto && (
        <CheckpointDetalle
          checkpoint={detalleAbierto}
          onClose={() => setDetalleAbierto(null)}
          onUpdate={actualizarCheckpoint}
        />
      )}
    </div>
  );
}
