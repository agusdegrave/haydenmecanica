import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { modoPrueba } from "../lib/modoPrueba";
import { usePlata } from "../lib/plata";
import Modal from "./Modal";
import MontoInput from "./MontoInput";
import SelectorCatalogo from "./SelectorCatalogo";
import HorasInput from "./HorasInput";

// Alta y edición de una orden de trabajo (un trabajo dentro del auto).
// - Para crear: pasar autoId (sin ot).
// - Para editar: pasar ot.
// onGuardado recibe los campos guardados.
export default function OtFormModal({ autoId, ot, onClose, onGuardado }) {
  const editando = Boolean(ot);
  const verPlata = usePlata();
  const [form, setForm] = useState({
    titulo: ot?.titulo || "",
    tipo_trabajo_id: ot?.tipo_trabajo_id || null,
    descripcion: ot?.descripcion || "",
    mano_obra: ot?.mano_obra ?? null,
    horas_estimadas: ot?.horas_estimadas ?? null,
  });
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  async function guardar(e) {
    e.preventDefault();
    if (!form.titulo.trim()) {
      setError("El título es obligatorio.");
      return;
    }
    // Obligatorio en los nuevos; los trabajos viejos pueden quedar sin tipo.
    if (!form.tipo_trabajo_id && (!editando || ot.tipo_trabajo_id) && !modoPrueba()) {
      setError("Elegí el tipo de trabajo.");
      return;
    }
    // Horas estimadas: igual que el tipo (los trabajos viejos pueden quedar sin).
    if (form.horas_estimadas == null && (!editando || ot.horas_estimadas != null) && !modoPrueba()) {
      setError("Cargá las horas estimadas.");
      return;
    }
    setGuardando(true);
    setError(null);

    const campos = {
      titulo: form.titulo.trim(),
      tipo_trabajo_id: form.tipo_trabajo_id,
      descripcion: form.descripcion.trim(),
      // El ayudante no ve el monto: no se manda, así no pisa el que ya está.
      ...(verPlata ? { mano_obra: form.mano_obra } : null),
      horas_estimadas: form.horas_estimadas,
    };

    const { error: err } = editando
      ? await supabase.from("ordenes_trabajo").update(campos).eq("id", ot.id)
      : await supabase.from("ordenes_trabajo").insert({ ...campos, auto_id: autoId, estado: "en_espera" });

    if (err) {
      setError(err.message);
      setGuardando(false);
      return;
    }
    onGuardado(campos);
  }

  return (
    <Modal title={editando ? "Editar trabajo" : "Agregar orden de trabajo"} onClose={onClose}>
      <form onSubmit={guardar}>
        <div style={S.field}>
          <label style={S.label}>Título *</label>
          <input
            style={S.input}
            value={form.titulo}
            onChange={(e) => setForm((f) => ({ ...f, titulo: e.target.value }))}
            placeholder="Cambio de enfriador de aceite"
            autoFocus={!editando}
          />
        </div>

        <SelectorCatalogo
          catalogo="tipos_trabajo"
          label={editando && !ot.tipo_trabajo_id ? "Tipo de trabajo" : "Tipo de trabajo *"}
          value={form.tipo_trabajo_id}
          onChange={(id) => setForm((f) => ({ ...f, tipo_trabajo_id: id }))}
          textoNuevo="+ Nuevo tipo"
          placeholderNuevo="Ej: Caja automática"
          vacioLabel="Elegir tipo..."
        />

        <div style={S.field}>
          <label style={S.label}>Descripción</label>
          <textarea
            style={{ ...S.textarea, minHeight: 64 }}
            value={form.descripcion}
            onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
            placeholder="Detalle del trabajo a realizar..."
          />
        </div>

        {verPlata && (
          <div style={S.field}>
            <label style={S.label}>Mano de obra</label>
            <MontoInput
              value={form.mano_obra}
              onChange={(n) => setForm((f) => ({ ...f, mano_obra: n }))}
              placeholder="150.000"
            />
          </div>
        )}

        <HorasInput
          value={form.horas_estimadas}
          onChange={(h) => setForm((f) => ({ ...f, horas_estimadas: h }))}
          obligatorio={!editando || ot.horas_estimadas != null}
        />

        <p style={{ ...S.rowMeta, whiteSpace: "normal", margin: "0 0 16px" }}>
          {verPlata ? "Los repuestos se cargan aparte (+ Agregar repuesto) y se suman solos al total." : "El precio lo carga dirección."}
        </p>

        {error && <p style={{ color: "#DC2626", fontSize: 13, marginBottom: 12 }}>{error}</p>}

        <button style={S.btnPrimary} type="submit" disabled={guardando}>
          {guardando ? "Guardando..." : "Guardar"}
        </button>
      </form>
    </Modal>
  );
}
