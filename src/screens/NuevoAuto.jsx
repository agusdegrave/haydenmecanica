import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import Header from "../components/Header";
import MontoInput from "../components/MontoInput";

const initial = {
  patente: "",
  marca: "",
  modelo: "",
  anio: "",
  km_ingreso: "",
  cliente_nombre: "",
  cliente_telefono: "",
  origen: "particular",
  notas_ingreso: "",
  titulo: "",
  descripcion: "",
  presupuesto: null,
};

export default function NuevoAuto({ onCancel, onCreado }) {
  const [form, setForm] = useState(initial);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  function set(campo) {
    return (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));
  }

  async function guardar(e) {
    e.preventDefault();
    if (!form.patente.trim() || !form.titulo.trim()) {
      setError("Patente y título de la orden son obligatorios.");
      return;
    }
    setGuardando(true);
    setError(null);

    // El id se genera acá para no tener que pedirle a la base que devuelva la
    // fila recién creada (una vuelta menos al servidor).
    const autoId = crypto.randomUUID();
    const { error: errAuto } = await supabase
      .from("autos")
      .insert({
        id: autoId,
        patente: form.patente.trim().toUpperCase(),
        marca: form.marca.trim(),
        modelo: form.modelo.trim(),
        anio: form.anio ? Number(form.anio) : null,
        km_ingreso: form.km_ingreso ? Number(form.km_ingreso) : null,
        cliente_nombre: form.cliente_nombre.trim(),
        cliente_telefono: form.cliente_telefono.trim(),
        origen: form.origen,
        notas_ingreso: form.notas_ingreso.trim(),
      });

    if (errAuto) {
      setError(errAuto.message);
      setGuardando(false);
      return;
    }

    const { error: errOt } = await supabase.from("ordenes_trabajo").insert({
      auto_id: autoId,
      titulo: form.titulo.trim(),
      descripcion: form.descripcion.trim(),
      presupuesto: form.presupuesto,
      estado: "en_espera",
    });

    if (errOt) {
      setError(errOt.message);
      setGuardando(false);
      return;
    }

    setGuardando(false);
    onCreado(autoId);
  }

  return (
    <div style={S.app}>
      <Header title="Ingresar auto" onBack={onCancel} />
      <div style={S.page}>
        <form onSubmit={guardar}>
          <p style={S.sectionTitle}>Datos del auto</p>

          <div style={S.field}>
            <label style={S.label}>Patente *</label>
            <input style={S.input} value={form.patente} onChange={(e) => setForm((f) => ({ ...f, patente: e.target.value.toUpperCase() }))} autoCapitalize="characters" placeholder="AB123CD" />
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ ...S.field, flex: 1 }}>
              <label style={S.label}>Marca</label>
              <input style={S.input} value={form.marca} onChange={set("marca")} placeholder="Ford" />
            </div>
            <div style={{ ...S.field, flex: 1 }}>
              <label style={S.label}>Modelo</label>
              <input style={S.input} value={form.modelo} onChange={set("modelo")} placeholder="Focus" />
            </div>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <div style={{ ...S.field, flex: 1 }}>
              <label style={S.label}>Año</label>
              <input style={S.input} type="number" inputMode="numeric" value={form.anio} onChange={set("anio")} placeholder="2018" />
            </div>
            <div style={{ ...S.field, flex: 1 }}>
              <label style={S.label}>Km de ingreso</label>
              <input style={S.input} type="number" inputMode="numeric" value={form.km_ingreso} onChange={set("km_ingreso")} placeholder="85000" />
            </div>
          </div>

          <p style={S.sectionTitle}>Cliente</p>

          <div style={S.field}>
            <label style={S.label}>Nombre y apellido</label>
            <input style={S.input} value={form.cliente_nombre} onChange={set("cliente_nombre")} placeholder="Juan Pérez" />
          </div>

          <div style={S.field}>
            <label style={S.label}>Teléfono</label>
            <input style={S.input} type="tel" inputMode="tel" value={form.cliente_telefono} onChange={set("cliente_telefono")} placeholder="11 2345 6789" />
          </div>

          <div style={S.field}>
            <label style={S.label}>Origen</label>
            <select style={S.select} value={form.origen} onChange={set("origen")}>
              <option value="particular">Particular</option>
              <option value="titus">Titus</option>
            </select>
          </div>

          <div style={S.field}>
            <label style={S.label}>Notas de ingreso</label>
            <textarea style={S.textarea} value={form.notas_ingreso} onChange={set("notas_ingreso")} placeholder="Rayón en puerta trasera, radio no funciona..." />
          </div>

          <p style={S.sectionTitle}>Orden de trabajo</p>

          <div style={S.field}>
            <label style={S.label}>Título *</label>
            <input style={S.input} value={form.titulo} onChange={set("titulo")} placeholder="Cambio de embrague" />
          </div>

          <div style={S.field}>
            <label style={S.label}>Descripción</label>
            <textarea style={S.textarea} value={form.descripcion} onChange={set("descripcion")} placeholder="Detalle del trabajo a realizar..." />
          </div>

          <div style={S.field}>
            <label style={S.label}>Presupuesto</label>
            <MontoInput value={form.presupuesto} onChange={(n) => setForm((f) => ({ ...f, presupuesto: n }))} placeholder="150.000" />
          </div>

          {error && <p style={{ color: "#EF4444", fontSize: 14, marginBottom: 12 }}>{error}</p>}

          <button style={S.btnPrimary} type="submit" disabled={guardando}>
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </form>
      </div>
    </div>
  );
}
