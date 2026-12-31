import { useState } from "react";
import { S, COLORS } from "../styles";
import { usePlata } from "../lib/plata";

// Ícono chico "Compartir con el cliente" (arriba a la derecha de la card del
// auto en la ficha): copia el link y abre WhatsApp con el mensaje.
// ruta "c" = el estado de esta visita; "a" = el perfil del auto (historial).
// enLista: el ícono naranja chico de las tarjetas de En taller (como en
// Peritajes Titus); el toque no abre la ficha.
// El link "c" muestra el total a cobrar: el ayudante (sin plata) comparte
// siempre el "a", que tiene los trabajos y las fotos sin montos.
export default function CompartirCliente({ token, auto, ruta: rutaPedida = "c", texto = "el estado de tu", titulo = "Compartir con el cliente", enLista = false }) {
  const verPlata = usePlata();
  const ruta = verPlata ? rutaPedida : "a";
  const [copiado, setCopiado] = useState(false);

  if (!token) return null;

  const link = `${window.location.origin}/${ruta}/${token}`;
  const nombreAuto = [auto.marca, auto.modelo].filter(Boolean).join(" ") || "auto";
  const mensaje = `Hola! Te paso el link para ver ${texto} ${nombreAuto} (${auto.patente?.toUpperCase()}) en Hayden Mecánica: ${link}`;

  async function compartir(e) {
    if (enLista) e.stopPropagation();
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
    <button
      type="button"
      style={enLista ? { ...S.compartirLista, color: copiado ? COLORS.green : COLORS.accent } : { ...S.iconoBtn, color: copiado ? COLORS.green : COLORS.textDim }}
      onClick={compartir}
      aria-label={copiado ? "Link copiado" : titulo}
      title={copiado ? "Link copiado" : titulo}
    >
      {copiado ? (
        <span style={{ fontSize: 18, fontWeight: 800 }}>✓</span>
      ) : enLista ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
      ) : (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3v12" />
          <path d="m7 8 5-5 5 5" />
          <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
        </svg>
      )}
    </button>
  );
}
