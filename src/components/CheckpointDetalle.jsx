import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { comprimirImagen } from "../lib/imagen";
import { S } from "../styles";
import Modal from "./Modal";
import Lightbox from "./Lightbox";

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

    // Todas las fotos se comprimen y suben a la vez (antes iban de a una), y
    // después se registran en la base con un solo insert.
    const resultados = await Promise.allSettled(
      archivos.map(async (archivo) => {
        const blob = await comprimirImagen(archivo);
        const path = `${checkpoint.ot_id}/${checkpoint.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        const { error: errUpload } = await supabase.storage
          .from("checkpoint-fotos")
          .upload(path, blob, { contentType: "image/jpeg" });
        if (errUpload) throw errUpload;
        return supabase.storage.from("checkpoint-fotos").getPublicUrl(path).data.publicUrl;
      })
    );

    const urls = resultados.filter((r) => r.status === "fulfilled").map((r) => r.value);
    if (urls.length < archivos.length) {
      const fallo = resultados.find((r) => r.status === "rejected");
      setError(fallo?.reason?.message || "No se pudo subir una de las fotos");
    }

    let actuales = fotos;
    if (urls.length > 0) {
      const { data: filas, error: errInsert } = await supabase
        .from("checkpoint_fotos")
        .insert(urls.map((url) => ({ checkpoint_id: checkpoint.id, url })))
        .select();
      if (errInsert) setError(errInsert.message);
      else actuales = [...actuales, ...filas];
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

      <Lightbox url={fotoAmpliada} onClose={() => setFotoAmpliada(null)} />
    </Modal>
  );
}
