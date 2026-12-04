import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { S, COLORS } from "../../styles";
import { comprimirImagen, conLimite, LIMITE_FOTO_MS } from "../../lib/imagen";
import { subirArchivoPeritaje } from "../../lib/peritaje";
import { TIPOS_DANIO, ZONAS_DANIO } from "../../lib/checklistPeritaje";
import Modal from "../Modal";
import { Opciones } from "./Piezas";

// "+ Marcar daño": zona + tipo (rayón / golpe / pintura / otro) + foto
// obligatoria. Se guarda en peritaje_fotos con tipo 'danio'; el tipo de daño
// (y el detalle, si hay) va en `nota`.
export default function MarcarDanioModal({ peritajeId, onClose, onCreado }) {
  const [zona, setZona] = useState(null);
  const [tipo, setTipo] = useState(null);
  const [detalle, setDetalle] = useState("");
  const [archivo, setArchivo] = useState(null);
  const [comprimida, setComprimida] = useState(null); // promesa del blob
  const [preview, setPreview] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function elegirFoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setArchivo(file);
    const p = comprimirImagen(file);
    setComprimida(p);
    setPreview(null);
    p.then(
      (blob) => setPreview(URL.createObjectURL(blob)),
      (err) => {
        setArchivo(null);
        setComprimida(null);
        setError(`${err.message} Probá con otra foto.`);
      }
    );
  }

  async function guardar() {
    if (guardando) return;
    if (!zona) return setError("Elegí la zona.");
    if (!tipo) return setError("Elegí el tipo de daño.");
    if (tipo === "Otro" && !detalle.trim()) return setError("Escribí qué daño es.");
    if (!archivo) return setError("La foto del daño es obligatoria.");
    setGuardando(true);
    setError(null);
    try {
      const blob = await comprimida;
      const url = await subirArchivoPeritaje(peritajeId, blob, `danio-${zona}`, "jpg", "image/jpeg");
      const nota = detalle.trim() ? `${tipo}: ${detalle.trim()}` : tipo;
      const { data, error: err } = await conLimite(
        supabase.from("peritaje_fotos").insert({ peritaje_id: peritajeId, tipo: "danio", zona, nota, url }).select().single(),
        LIMITE_FOTO_MS,
        "La conexión está tardando demasiado. Probá de nuevo."
      );
      if (err) throw err;
      onCreado(data);
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }

  return (
    <Modal title="Marcar daño" onClose={() => !guardando && onClose()}>
      <label style={S.label}>Zona *</label>
      <div style={{ ...S.opcionesFila(2), marginBottom: 16 }}>
        {ZONAS_DANIO.map((z) => (
          <button key={z.id} type="button" style={S.opcion(zona === z.id, COLORS.accent)} onClick={() => setZona(z.id)}>
            {z.label}
          </button>
        ))}
      </div>

      <label style={S.label}>Tipo *</label>
      <div style={{ marginBottom: 12 }}>
        <Opciones
          opciones={TIPOS_DANIO.map((t) => ({ valor: t, label: t, color: COLORS.amber }))}
          valor={tipo}
          onElegir={setTipo}
        />
      </div>

      <div style={S.field}>
        <input
          style={S.input}
          value={detalle}
          onChange={(e) => setDetalle(e.target.value)}
          placeholder={tipo === "Otro" ? "Qué daño es *" : "Detalle (opcional)"}
        />
      </div>

      {preview && <img src={preview} alt="Foto del daño" style={{ ...S.fotoGrande, cursor: "default" }} />}
      {archivo && !preview && <p style={{ ...S.rowMeta, marginBottom: 8 }}>Procesando foto...</p>}

      <input id="foto-danio" type="file" accept="image/*" onChange={elegirFoto} style={{ display: "none" }} />
      <label
        htmlFor="foto-danio"
        style={{ ...S.btnSecondary, display: "block", textAlign: "center", boxSizing: "border-box", marginBottom: 12 }}
      >
        {archivo ? "📷 Cambiar foto" : "📷 Foto del daño *"}
      </label>

      {error && <p style={{ color: "#EF4444", fontSize: 14, margin: "0 0 12px" }}>{error}</p>}

      <button type="button" style={S.btnPrimary} onClick={guardar} disabled={guardando}>
        {guardando ? "Guardando..." : "Guardar daño"}
      </button>
    </Modal>
  );
}
