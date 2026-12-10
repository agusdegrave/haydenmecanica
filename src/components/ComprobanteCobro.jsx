import { useId, useState } from "react";
import { S, COLORS } from "../styles";
import { guardarComprobanteCobro } from "../lib/cajas";
import { subirComprobante } from "../lib/gastos";
import Lightbox from "./Lightbox";

// Comprobante de un cobro YA guardado: verlo (tocar lo amplía), agregarlo o
// cambiarlo. La foto se guarda sola apenas se elige, sin tocar el resto del
// cobro. onCambio() = volver a cargar lo de atrás (no cierra nada).
export default function ComprobanteCobro({ cobro, onCambio }) {
  const [url, setUrl] = useState(cobro.comprobante_url || null);
  const [ampliada, setAmpliada] = useState(null);
  const [subiendo, setSubiendo] = useState(false);
  const [guardada, setGuardada] = useState(false);
  const [error, setError] = useState(null);
  const idInput = `comprobante-cobro-${useId()}`;

  async function elegir(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // para poder reintentar con la misma foto
    if (!file) return;
    setSubiendo(true);
    setGuardada(false);
    setError(null);
    try {
      const nueva = await subirComprobante(`cobros/${cobro.auto_id || cobro.autos?.id || cobro.id}`, file);
      await guardarComprobanteCobro(cobro.id, nueva);
      setUrl(nueva);
      setGuardada(true);
      onCambio?.();
    } catch (err) {
      setError(`No se pudo guardar la foto: ${err.message}`);
    }
    setSubiendo(false);
  }

  return (
    <div style={S.field}>
      <label style={S.label}>Comprobante</label>
      {url && (
        <img
          src={url}
          alt="Comprobante"
          onClick={() => setAmpliada(url)}
          style={{ width: "100%", maxHeight: 220, objectFit: "contain", background: COLORS.bg, borderRadius: 12, marginBottom: 10, cursor: "pointer", display: "block" }}
        />
      )}
      {/* Sin "capture": deja elegir de la galería o sacar la foto. */}
      <input id={idInput} type="file" accept="image/*" onChange={elegir} disabled={subiendo} style={{ display: "none" }} />
      <label htmlFor={idInput} style={{ ...S.btnSecondary, display: "block", textAlign: "center", boxSizing: "border-box" }}>
        {subiendo ? "Subiendo foto..." : url ? "Cambiar foto" : "+ Agregar foto"}
      </label>
      {guardada && <p style={{ color: COLORS.green, fontSize: 13, fontWeight: 700, margin: "8px 0 0" }}>✓ Foto guardada</p>}
      {error && <p style={{ color: COLORS.danger, fontSize: 14, margin: "8px 0 0" }}>{error}</p>}
      <Lightbox url={ampliada} onClose={() => setAmpliada(null)} />
    </div>
  );
}
