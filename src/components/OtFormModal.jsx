import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { fmtMoney, totalOt } from "../lib/dinero";
import Modal from "./Modal";
import MontoInput from "./MontoInput";
import SelectorCatalogo from "./SelectorCatalogo";

// Alta y edición de una orden de trabajo (un trabajo dentro del auto).
// - Para crear: pasar autoId (sin ot).
// - Para editar: pasar ot.
// onGuardado recibe los campos guardados.
export default function OtFormModal({ autoId, ot, onClose, onGuardado }) {
  const editando = Boolean(ot);
  const [form, setForm] = useState({
    titulo: ot?.titulo || "",
    tipo_trabajo_id: ot?.tipo_trabajo_id || null,
    descripcion: ot?.descripcion || "",
    mano_obra: ot?.mano_obra ?? null,
    repuestos_cobrados: ot?.repuestos_cobrados ?? null,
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
    if (!form.tipo_trabajo_id && (!editando || ot.tipo_trabajo_id)) {
      setError("Elegí el tipo de trabajo.");
      return;
    }
    setGuardando(true);
    setError(null);

    const campos = {
      titulo: form.titulo.trim(),
      tipo_trabajo_id: form.tipo_trabajo_id,
      descripcion: form.descripcion.trim(),
      mano_obra: form.mano_obra,
      repuestos_cobrados: form.repuestos_cobrados,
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

        <div style={{ display: "flex", gap: 10 }}>
          <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
            <label style={S.label}>Mano de obra</label>
            <MontoInput
              value={form.mano_obra}
              onChange={(n) => setForm((f) => ({ ...f, mano_obra: n }))}
              placeholder="150.000"
            />
          </div>
          <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
            <label style={S.label}>Repuestos cobrados</label>
            <MontoInput
              value={form.repuestos_cobrados}
              onChange={(n) => setForm((f) => ({ ...f, repuestos_cobrados: n }))}
              placeholder="80.000"
            />
          </div>
        </div>

        <div style={{ ...S.totalRow, marginBottom: 16, marginTop: 0 }}>
          <span>Total</span>
          <span>{fmtMoney(totalOt(form) ?? 0)}</span>
        </div>

        {error && <p style={{ color: "#EF4444", fontSize: 13, marginBottom: 12 }}>{error}</p>}

        <button style={S.btnPrimary} type="submit" disabled={guardando}>
          {guardando ? "Guardando..." : "Guardar"}
        </button>
      </form>
    </Modal>
  );
}
