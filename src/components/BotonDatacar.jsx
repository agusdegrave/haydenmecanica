import { useState } from "react";
import { COLORS, S } from "../styles";
import { buscarEnDatacar } from "../lib/datacar";

// "Buscar en Datacar": trae marca, modelo y año de la patente. Aparece con la
// patente completa y mientras falte la marca o el modelo. Nunca busca solo:
// cada consulta nueva gasta un crédito.
export function BotonDatacar({ patente, falta, onDatos }) {
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState(null); // { texto, error }
  const completa = patente.length >= 6 && patente.length <= 7;

  async function buscar() {
    setBuscando(true);
    setAviso(null);
    try {
      const d = await buscarEnDatacar(patente);
      onDatos(d);
      const resto = d.origen === "datacar" && d.saldo != null ? ` · Quedan ${d.saldo} consultas` : "";
      setAviso({ texto: `Datos de Datacar${resto}. Revisalos.` });
    } catch (err) {
      setAviso({ texto: err.message, error: true });
    }
    setBuscando(false);
  }

  if (!completa) return null;
  return (
    <>
      {falta && (
        <button
          type="button"
          style={{ ...S.linkBtn, marginTop: 8, padding: "9px 14px", fontSize: 14, borderRadius: 10, background: COLORS.accentSoft, color: COLORS.accentDark }}
          onClick={buscar}
          disabled={buscando}
        >
          {buscando ? "Buscando..." : "Buscar en Datacar"}
        </button>
      )}
      {aviso && (
        <p style={{ color: aviso.error ? COLORS.danger : COLORS.textDim, fontSize: 13, margin: "6px 0 0" }}>{aviso.texto}</p>
      )}
    </>
  );
}
