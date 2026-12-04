// Mandar el PDF del peritaje firmado por WhatsApp.
//
// En iPhone (y en la mayoría de los Android) se usa el menú de compartir del
// sistema con el PDF adjunto: ahí se elige WhatsApp y el PDF va como archivo.
// Si el celular no puede compartir archivos, se abre WhatsApp al teléfono del
// cliente con un mensaje y el link al PDF.
//
// Ojo: el PDF tiene que estar YA descargado (blob) cuando se toca el botón.
// iOS solo deja abrir el menú de compartir justo después del toque; si antes
// hay que esperar una descarga, lo bloquea.

// Teléfono argentino → formato de wa.me (549 + característica + número).
export function telefonoWhatsapp(tel) {
  let d = String(tel || "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("54")) return d.length >= 12 ? d : null;
  d = d.replace(/^0/, "");
  // "11 15 2345 6789" → sin el 15 después de la característica de Buenos Aires
  if (d.length === 12 && d.startsWith("11") && d.slice(2, 4) === "15") d = `11${d.slice(4)}`;
  return d.length === 10 ? `549${d}` : null;
}

export function nombrePdf(auto) {
  return `peritaje-${(auto.patente || "auto").toUpperCase()}.pdf`;
}

export function mensajePeritaje(auto, pdfUrl) {
  const vehiculo = [auto.marca, auto.modelo].filter(Boolean).join(" ") || "auto";
  const base = `Hola! Te paso el peritaje de ingreso firmado de tu ${vehiculo} (${(auto.patente || "").toUpperCase()}) en Hayden Mecánica.`;
  return pdfUrl ? `${base} ${pdfUrl}` : base;
}

// Devuelve "compartido" | "cancelado" | "whatsapp".
export async function compartirPeritaje({ blob, auto, pdfUrl }) {
  if (blob && typeof navigator !== "undefined" && navigator.canShare) {
    const archivo = new File([blob], nombrePdf(auto), { type: "application/pdf" });
    if (navigator.canShare({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], text: mensajePeritaje(auto, null) });
        return "compartido";
      } catch (err) {
        if (err?.name === "AbortError") return "cancelado";
        console.error("No se pudo abrir el menú de compartir", err);
        // sigue con WhatsApp directo
      }
    }
  }
  const tel = telefonoWhatsapp(auto.cliente_telefono);
  const url = `https://wa.me/${tel || ""}?text=${encodeURIComponent(mensajePeritaje(auto, pdfUrl))}`;
  window.open(url, "_blank");
  return "whatsapp";
}
