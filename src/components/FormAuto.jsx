import { useEffect, useRef, useState } from "react";
import { S } from "../styles";
import { comprimirImagen } from "../lib/imagen";
import { limpiarPatente } from "../lib/formAuto";
import SelectorOrigen from "./SelectorOrigen";

// Campos del auto y del titular, más la foto. Lo usan "Ingresar auto" y
// "Editar datos". El estado vive en la pantalla (form / setForm); los valores
// iniciales y el armado de la fila están en src/lib/formAuto.js.

function FotoAuto({ form, setForm }) {
  // Vista previa de la foto nueva (URL temporal del navegador). Se crea al
  // elegirla y se libera al cambiarla, quitarla o salir de la pantalla.
  const [preview, setPreview] = useState(null);
  const previewRef = useRef(null);
  useEffect(() => () => { if (previewRef.current) URL.revokeObjectURL(previewRef.current); }, []);

  function cambiarPreview(url) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = url;
    setPreview(url);
  }

  const mostrar = (form.fotoArchivo && preview) || form.foto_url;

  function elegir(e) {
    const file = e.target.files?.[0] || null;
    e.target.value = "";
    if (!file) return;
    const comprimida = comprimirImagen(file);
    comprimida.catch(() => {}); // si falla, se avisa al guardar
    cambiarPreview(URL.createObjectURL(file));
    setForm((f) => ({ ...f, fotoArchivo: file, fotoComprimida: comprimida }));
  }

  function quitarNueva() {
    cambiarPreview(null);
    setForm((f) => ({ ...f, fotoArchivo: null, fotoComprimida: null }));
  }

  return (
    <div style={S.field}>
      <label style={S.label}>Foto del auto (opcional)</label>
      <input id="input-foto-auto" type="file" accept="image/*" onChange={elegir} style={{ display: "none" }} />
      {mostrar ? (
        <img src={mostrar} alt="Foto del auto" style={{ ...S.fotoGrande, cursor: "default", marginBottom: 8 }} />
      ) : null}
      <div style={{ display: "flex", gap: 10 }}>
        <label
          htmlFor="input-foto-auto"
          style={{ ...S.btnSecondary, display: "block", textAlign: "center", boxSizing: "border-box", flex: 1 }}
        >
          {mostrar ? "📷 Cambiar foto" : "📷 Agregar foto"}
        </label>
        {form.fotoArchivo && (
          <button type="button" style={{ ...S.btnSecondary, width: "auto", color: "#A3A3A3", borderColor: "#333" }} onClick={quitarNueva}>
            Quitar
          </button>
        )}
      </div>
    </div>
  );
}

export default function FormAuto({ form, setForm }) {
  function set(campo) {
    return (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));
  }

  return (
    <>
      <p style={S.sectionTitle}>Datos del auto</p>

      <div style={S.field}>
        <label style={S.label}>Patente *</label>
        <input
          style={S.input}
          value={form.patente}
          onChange={(e) => setForm((f) => ({ ...f, patente: limpiarPatente(e.target.value) }))}
          autoCapitalize="characters"
          placeholder="AB123CD"
        />
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
          <label style={S.label}>Marca</label>
          <input style={S.input} value={form.marca} onChange={set("marca")} placeholder="Ford" />
        </div>
        <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
          <label style={S.label}>Modelo</label>
          <input style={S.input} value={form.modelo} onChange={set("modelo")} placeholder="Ka" />
        </div>
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
          <label style={S.label}>Año</label>
          <input style={S.input} type="number" inputMode="numeric" value={form.anio} onChange={set("anio")} placeholder="2018" />
        </div>
        <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
          <label style={S.label}>Color</label>
          <input style={S.input} value={form.color} onChange={set("color")} placeholder="Blanco" />
        </div>
      </div>

      <div style={S.field}>
        <label style={S.label}>Km de ingreso</label>
        <input style={S.input} type="number" inputMode="numeric" value={form.km_ingreso} onChange={set("km_ingreso")} placeholder="85000" />
      </div>

      <FotoAuto form={form} setForm={setForm} />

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
    </>
  );
}
