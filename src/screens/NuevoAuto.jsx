import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { fmtMoney, totalOt } from "../lib/dinero";
import Header from "../components/Header";
import MontoInput from "../components/MontoInput";
import SelectorOrigen from "../components/SelectorOrigen";

const initial = {
  patente: "",
  marca: "",
  modelo: "",
  anio: "",
  km_ingreso: "",
  cliente_nombre: "",
  cliente_telefono: "",
  origen_id: null,
  notas_ingreso: "",
  titulo: "",
  descripcion: "",
  mano_obra: null,
  repuestos_cobrados: null,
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
        patente: form.patente.toUpperCase().replace(/\s+/g, ""),
        marca: form.marca.trim(),
        modelo: form.modelo.trim(),
        anio: form.anio ? Number(form.anio) : null,
        km_ingreso: form.km_ingreso ? Number(form.km_ingreso) : null,
        cliente_nombre: form.cliente_nombre.trim(),
        cliente_telefono: form.cliente_telefono.trim(),
        origen_id: form.origen_id,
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
      mano_obra: form.mano_obra,
      repuestos_cobrados: form.repuestos_cobrados,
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
            <input style={S.input} value={form.patente} onChange={(e) => setForm((f) => ({ ...f, patente: e.target.value.toUpperCase().replace(/\s+/g, "") }))} autoCapitalize="characters" placeholder="AB123CD" />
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

          <SelectorOrigen
            value={form.origen_id}
            onChange={(id) => setForm((f) => ({ ...f, origen_id: id }))}
          />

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
            <label style={S.label}>Mano de obra</label>
            <MontoInput value={form.mano_obra} onChange={(n) => setForm((f) => ({ ...f, mano_obra: n }))} placeholder="150.000" />
          </div>

          <div style={S.field}>
            <label style={S.label}>Repuestos cobrados</label>
            <MontoInput value={form.repuestos_cobrados} onChange={(n) => setForm((f) => ({ ...f, repuestos_cobrados: n }))} placeholder="80.000" />
          </div>

          <div style={{ ...S.totalRow, marginBottom: 16 }}>
            <span>Total</span>
            <span>{fmtMoney(totalOt(form) ?? 0)}</span>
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
