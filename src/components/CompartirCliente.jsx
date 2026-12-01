import { useState } from "react";
import { S } from "../styles";

export default function CompartirCliente({ token, auto }) {
  const [copiado, setCopiado] = useState(false);

  if (!token) return null;

  const link = `${window.location.origin}/c/${token}`;
  const mensaje = `Hola! Te paso el link para ver el estado de tu ${auto.marca} ${auto.modelo} (${auto.patente?.toUpperCase()}) en Hayden Mecánica: ${link}`;

  async function compartir() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 3000);
    } catch {
      // el portapapeles puede fallar sin permiso del navegador; igual abrimos WhatsApp
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(mensaje)}`, "_blank");
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <button style={S.btnSecondary} onClick={compartir}>🔗 Compartir con el cliente</button>
      {copiado && (
        <p style={{ ...S.rowMeta, textAlign: "center", marginTop: 6 }}>Link copiado ✓</p>
      )}
    </div>
  );
}
