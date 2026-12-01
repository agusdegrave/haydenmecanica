import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";

// Selector de origen del auto. Lee las opciones de la tabla `origenes` (solo
// las activas) y permite agregar una nueva al vuelo con "+ Nuevo origen".
// value / onChange trabajan con el id del origen.
export default function SelectorOrigen({ value, onChange }) {
  const [origenes, setOrigenes] = useState(null);
  const [agregando, setAgregando] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let activo = true;
    supabase
      .from("origenes")
      .select("id, nombre")
      .eq("activo", true)
      .order("created_at", { ascending: true })
      .then(({ data, error: err }) => {
        if (!activo) return;
        if (err) {
          setError(err.message);
          return;
        }
        setOrigenes(data);
        // Por defecto, "Particular" (o el primero de la lista).
        if (!value && data.length > 0) {
          const particular = data.find((o) => o.nombre.toLowerCase() === "particular");
          onChange((particular || data[0]).id);
        }
      });
    return () => { activo = false; };
    // Solo al montar: value/onChange no deben volver a disparar la carga.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function agregar() {
    const nombre = nuevoNombre.trim();
    if (!nombre) return;

    // Si ya existe (sin importar mayúsculas), elegir ese en vez de duplicarlo.
    const existente = (origenes || []).find((o) => o.nombre.toLowerCase() === nombre.toLowerCase());
    if (existente) {
      onChange(existente.id);
      cerrar();
      return;
    }

    setGuardando(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("origenes")
      .insert({ nombre })
      .select("id, nombre")
      .single();
    setGuardando(false);

    if (err) {
      setError(err.code === "23505" ? "Ese origen ya existe." : err.message);
      return;
    }
    setOrigenes((prev) => [...(prev || []), data]);
    onChange(data.id);
    cerrar();
  }

  function cerrar() {
    setAgregando(false);
    setNuevoNombre("");
  }

  return (
    <div style={S.field}>
      <label style={S.label}>Origen</label>

      {agregando ? (
        <div style={{ display: "flex", gap: 8 }}>
          <input
            style={{ ...S.input, flex: 1 }}
            autoFocus
            value={nuevoNombre}
            onChange={(e) => setNuevoNombre(e.target.value)}
            onKeyDown={(e) => {
              // Enter agrega el origen en vez de mandar todo el formulario.
              if (e.key === "Enter") {
                e.preventDefault();
                agregar();
              }
            }}
            placeholder="Ej: Concesionaria X"
          />
          <button
            type="button"
            style={{ ...S.btnPrimary, width: "auto", padding: "13px 18px", marginTop: 0 }}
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
          onChange={(e) => onChange(e.target.value)}
          disabled={origenes === null}
        >
          {origenes === null && <option value="">Cargando...</option>}
          {(origenes || []).map((o) => (
            <option key={o.id} value={o.id}>{o.nombre}</option>
          ))}
        </select>
      )}

      <button
        type="button"
        style={{ ...S.linkBtn, marginTop: 8 }}
        onClick={() => (agregando ? cerrar() : setAgregando(true))}
      >
        {agregando ? "Cancelar" : "+ Nuevo origen"}
      </button>

      {error && <p style={{ color: "#EF4444", fontSize: 13, marginTop: 6 }}>{error}</p>}
    </div>
  );
}
