import { useState } from "react";
import { S } from "../styles";
import { agregarACatalogo, useCatalogo } from "../lib/catalogos";

// Selector de una lista editable (tipos de trabajo, proveedores, cajas) con
// "+ Nuevo" para agregar al vuelo, igual que el de orígenes.
// value / onChange trabajan con el id. Con `opcional`, la primera opción es
// "vacía" (vacioLabel) y elegirla devuelve null.
export default function SelectorCatalogo({
  catalogo,
  label,
  value,
  onChange,
  textoNuevo = "+ Nuevo",
  placeholderNuevo = "Nombre",
  opcional = false,
  vacioLabel = "Elegir...",
  sinMargen = false,
}) {
  const [lista, errorCarga] = useCatalogo(catalogo);
  const [agregando, setAgregando] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  async function agregar() {
    if (!nuevoNombre.trim() || guardando) return;
    setGuardando(true);
    setError(null);
    try {
      const item = await agregarACatalogo(catalogo, nuevoNombre);
      onChange(item.id);
      cerrar();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  }

  function cerrar() {
    setAgregando(false);
    setNuevoNombre("");
  }

  // Si el elegido ya no está activo (o es de otra lista), igual se muestra.
  const sinElegir = !value;

  return (
    <div style={sinMargen ? undefined : S.field}>
      {label && <label style={S.label}>{label}</label>}

      {agregando ? (
        <div style={{ display: "flex", gap: 8 }}>
          <input
            style={{ ...S.input, flex: 1, minWidth: 0 }}
            autoFocus
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            onKeyDown={(e) => {
              // Enter agrega en vez de mandar todo el formulario.
              if (e.key === "Enter") {
                e.preventDefault();
                agregar();
              }
            }}
            placeholder={placeholderNuevo}
          />
          <button
            type="button"
            style={{ ...S.btnPrimary, width: "auto", padding: "13px 18px" }}
            onClick={agregar}
            disabled={guardando}
          >
            {guardando ? "..." : "OK"}
          </button>
        </div>
      ) : (
        <select
          style={S.select}
          value={value || ""}
          onChange={(e) => onChange(e.target.value || null)}
          disabled={lista === null}
        >
          {lista === null && <option value="">Cargando...</option>}
          {lista !== null && (opcional || sinElegir) && <option value="">{vacioLabel}</option>}
          {(lista || []).map((o) => (
            <option key={o.id} value={o.id}>{o.nombre}</option>
          ))}
        </select>
      )}

      <button
        type="button"
        style={{ ...S.linkBtn, marginTop: 8, padding: "4px 0" }}
        onClick={() => (agregando ? cerrar() : setAgregando(true))}
      >
        {agregando ? "Cancelar" : textoNuevo}
      </button>

      {(error || errorCarga) && <p style={{ color: "#EF4444", fontSize: 13, marginTop: 6 }}>{error || errorCarga}</p>}
    </div>
  );
}
