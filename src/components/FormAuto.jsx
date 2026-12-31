import { useEffect, useRef, useState } from "react";
import { S, COLORS } from "../styles";
import { comprimirImagen } from "../lib/imagen";
import { limpiarPatente } from "../lib/formAuto";
import SelectorOrigen from "./SelectorOrigen";
import KmInput from "./KmInput";

// Campos del auto y del titular, más la foto. Lo usan "Ingresar auto" y
// "Editar datos". El estado vive en la pantalla (form / setForm); los valores
// iniciales y el armado de la fila están en src/lib/formAuto.js.
//
// Se exportan por partes porque "Ingresar auto" las muestra en otro orden:
// 1) cliente, 2) trabajos, 3) auto + foto del frente (obligatoria).

function FotoAuto({ form, setForm, obligatoria }) {
  // Vista previa de la foto nueva, hecha con la versión YA comprimida: así el
  // celular decodifica la foto original una sola vez (las fotos del iPhone
  // pesan mucho y dos copias a la vez pueden trabarlo). Se libera al
  // cambiarla, quitarla o salir de la pantalla.
  const [preview, setPreview] = useState(null);
  const [procesando, setProcesando] = useState(false);
  const [errorFoto, setErrorFoto] = useState(null);
  const previewRef = useRef(null);
  const actual = useRef(null); // la última foto elegida (las anteriores se ignoran)
  const montado = useRef(true);
  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  function cambiarPreview(url) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = url;
    setPreview(url);
  }

  const mostrar = (form.fotoArchivo && preview) || (!form.fotoArchivo && form.foto_url);

  function elegir(e) {
    const file = e.target.files?.[0] || null;
    e.target.value = "";
    if (!file) return;
    actual.current = file;
    // Se comprime ya (con límite de tiempo), mientras se completa el resto.
    const comprimida = comprimirImagen(file);
    cambiarPreview(null);
    setErrorFoto(null);
    setProcesando(true);
    setForm((f) => ({ ...f, fotoArchivo: file, fotoComprimida: comprimida }));
    comprimida.then(
      (blob) => {
        if (!montado.current || actual.current !== file) return;
        cambiarPreview(URL.createObjectURL(blob));
        setProcesando(false);
      },
      (err) => {
        if (!montado.current || actual.current !== file) return;
        console.error("No se pudo procesar la foto", err);
        actual.current = null;
        setProcesando(false);
        setErrorFoto(`${err.message} Probá con otra foto.`);
        setForm((f) => ({ ...f, fotoArchivo: null, fotoComprimida: null }));
      }
    );
  }

  function quitarNueva() {
    actual.current = null;
    cambiarPreview(null);
    setProcesando(false);
    setErrorFoto(null);
    setForm((f) => ({ ...f, fotoArchivo: null, fotoComprimida: null }));
  }

  return (
    <div style={S.field}>
      <label style={S.label}>{obligatoria ? "Foto del frente *" : "Foto del auto (opcional)"}</label>
      <input id="input-foto-auto" type="file" accept="image/*" onChange={elegir} style={{ display: "none" }} />
      {procesando ? (
        <div style={{ ...S.fotoGrandeVacia, cursor: "default", marginBottom: 8 }}>
          <span>Procesando foto...</span>
        </div>
      ) : mostrar ? (
        <img src={mostrar} alt="Foto del auto" style={{ ...S.fotoGrande, cursor: "default", marginBottom: 8 }} />
      ) : null}
      {errorFoto && <p style={{ color: "#DC2626", fontSize: 14, margin: "0 0 8px" }}>{errorFoto}</p>}
      <div style={{ display: "flex", gap: 10 }}>
        <label
          htmlFor="input-foto-auto"
          style={{ ...S.btnSecondary, display: "block", textAlign: "center", boxSizing: "border-box", flex: 1 }}
        >
          {mostrar || procesando ? "📷 Cambiar foto" : obligatoria ? "📷 Sacar foto del frente" : "📷 Agregar foto"}
        </label>
        {form.fotoArchivo && (
          <button type="button" style={{ ...S.btnSecondary, width: "auto", color: COLORS.textDim, borderColor: COLORS.inputBorder }} onClick={quitarNueva}>
            Quitar
          </button>
        )}
      </div>
    </div>
  );
}

function useSet(setForm) {
  return (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));
}

// Datos del auto + foto. Con fotoObligatoria (ingreso) la foto es la del
// frente: es la de la card y también la foto "frente" del peritaje.
// avisoPatente / avisoKm: renglones opcionales debajo de esos campos (los usa
// "Ingresar auto" para los autos que vuelven).
// sinNotas: el ingreso pide los síntomas en su paso 2 (es el mismo campo).
export function FormVehiculo({ form, setForm, titulo = "Datos del auto", fotoObligatoria = false, avisoPatente = null, avisoKm = null, sinNotas = false }) {
  const set = useSet(setForm);

  return (
    <>
      <p style={S.sectionTitle}>{titulo}</p>

      <div style={S.field}>
        <label style={S.label}>Patente *</label>
        <input
          style={S.input}
          value={form.patente}
          onChange={(e) => setForm((f) => ({ ...f, patente: limpiarPatente(e.target.value) }))}
          autoCapitalize="characters"
          autoComplete="off"
          placeholder="AB123CD"
        />
        {avisoPatente}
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
        <KmInput
          value={form.km_ingreso === "" ? null : Number(form.km_ingreso)}
          onChange={(n) => setForm((f) => ({ ...f, km_ingreso: n == null ? "" : String(n) }))}
          placeholder="85.000"
        />
        {avisoKm}
      </div>

      <SelectorOrigen
        value={form.origen_id}
        onChange={(id) => setForm((f) => ({ ...f, origen_id: id }))}
      />

      <FotoAuto form={form} setForm={setForm} obligatoria={fotoObligatoria} />

      {!sinNotas && (
        <div style={S.field}>
          <label style={S.label}>Síntomas o notas de ingreso</label>
          <textarea style={S.textarea} value={form.notas_ingreso} onChange={set("notas_ingreso")} placeholder="Viene con ruido en el tren delantero..." />
        </div>
      )}
    </>
  );
}

// sugerencias: renglones opcionales debajo del nombre (clientes que ya tenemos).
export function FormCliente({ form, setForm, titulo = "Cliente", sugerencias = null }) {
  const set = useSet(setForm);

  return (
    <>
      <p style={S.sectionTitle}>{titulo}</p>

      <div style={S.field}>
        <label style={S.label}>Nombre y apellido</label>
        <input style={S.input} value={form.cliente_nombre} onChange={set("cliente_nombre")} placeholder="Juan Pérez" autoComplete="off" />
        {sugerencias}
      </div>

      <div style={S.field}>
        <label style={S.label}>Teléfono</label>
        <input style={S.input} type="tel" inputMode="tel" value={form.cliente_telefono} onChange={set("cliente_telefono")} placeholder="11 2345 6789" />
      </div>
    </>
  );
}

// "Editar datos": el auto primero y después el cliente.
export default function FormAuto({ form, setForm }) {
  return (
    <>
      <FormVehiculo form={form} setForm={setForm} />
      <FormCliente form={form} setForm={setForm} />
    </>
  );
}
