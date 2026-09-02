import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { comprimirImagen } from "../lib/imagen";
import { S } from "../styles";
import Modal from "./Modal";

export default function CheckpointDetalle({ checkpoint, onClose, onUpdate }) {
  const [nota, setNota] = useState(checkpoint.nota || "");
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState(null);
  const [fotoAmpliada, setFotoAmpliada] = useState(null);

  const fotos = checkpoint.checkpoint_fotos || [];

  async function guardarNota() {
    if (nota === (checkpoint.nota || "")) return;
    const { error: errNota } = await supabase
      .from("checkpoints")
      .update({ nota })
      .eq("id", checkpoint.id);
    if (errNota) setError(errNota.message);
    else onUpdate({ ...checkpoint, nota });
  }

  async function subirFotos(e) {
    const archivos = Array.from(e.target.files || []);
    if (archivos.length === 0) return;
    setSubiendo(true);
    setError(null);

    let actuales = fotos;
    for (const archivo of archivos) {
      try {
        const blob = await comprimirImagen(archivo);
        const path = `${checkpoint.ot_id}/${checkpoint.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;

        const { error: errUpload } = await supabase.storage
          .from("checkpoint-fotos")
          .upload(path, blob, { contentType: "image/jpeg" });
        if (errUpload) throw errUpload;

        const { data: pub } = supabase.storage.from("checkpoint-fotos").getPublicUrl(path);

        const { data: fila, error: errInsert } = await supabase
          .from("checkpoint_fotos")
          .insert({ checkpoint_id: checkpoint.id, url: pub.publicUrl })
          .select()
          .single();
        if (errInsert) throw errInsert;

        actuales = [...actuales, fila];
      } catch (err) {
        setError(err.message || "No se pudo subir una de las fotos");
      }
    }

    onUpdate({ ...checkpoint, checkpoint_fotos: actuales });
    setSubiendo(false);
    e.target.value = "";
  }

  return (
    <Modal title={checkpoint.titulo} onClose={onClose}>
      <div style={S.field}>
        <label style={S.label}>Nota</label>
        <textarea
          style={S.textarea}
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          onBlur={guardarNota}
          placeholder="Detalle de este paso..."
        />
      </div>

      <div style={S.field}>
        <label style={S.label}>Fotos</label>
        {fotos.length > 0 && (
          <div style={S.fotoGrid}>
            {fotos.map((f) => (
              <img
                key={f.id}
                src={f.url}
                style={S.fotoThumb}
                onClick={() => setFotoAmpliada(f.url)}
                alt="Foto del checkpoint"
              />
            ))}
          </div>
        )}

        <input
          id="input-fotos-checkpoint"
          type="file"
          accept="image/*"
          multiple
          capture="environment"
          onChange={subirFotos}
          style={{ display: "none" }}
        />
        <label
          htmlFor="input-fotos-checkpoint"
          style={{ ...S.btnSecondary, display: "block", textAlign: "center", marginTop: 10, boxSizing: "border-box" }}
        >
          {subiendo ? "Subiendo..." : "+ Agregar fotos"}
        </label>
      </div>

      {error && <p style={{ color: "#EF4444", fontSize: 13, marginBottom: 12 }}>{error}</p>}

      <button style={S.btnPrimary} onClick={onClose}>Listo</button>

      {fotoAmpliada && (
        <div style={S.lightbox} onClick={() => setFotoAmpliada(null)}>
          <img src={fotoAmpliada} style={S.lightboxImg} alt="Foto ampliada" />
        </div>
      )}
    </Modal>
  );
}
