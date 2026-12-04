import { useEffect, useState } from "react";
import { S, COLORS } from "../../styles";
import { claveItem } from "../../lib/checklistPeritaje";
import { dataUrlDe, generarYSubirPdf } from "../../lib/peritaje";
import { compartirPeritaje } from "../../lib/compartirPeritaje";
import { fmtFechaHoraLarga } from "../../lib/tiempo";
import ResumenPeritaje from "./ResumenPeritaje";

// Peritaje FIRMADO: solo ver y reenviar (no se puede editar).
export default function VerPeritaje({ auto, peritaje, pdfBlobInicial, verFoto }) {
  const [pdfUrl, setPdfUrl] = useState(peritaje.pdf_url);
  const [blob, setBlob] = useState(pdfBlobInicial || null);
  const [generando, setGenerando] = useState(false);
  const [aviso, setAviso] = useState(null);

  const items = {};
  for (const fila of peritaje.peritaje_items || []) items[claveItem(fila.seccion, fila.item)] = fila;
  const fotos = peritaje.peritaje_fotos || [];

  // El PDF se baja apenas se abre: así "Enviar por WhatsApp" puede abrir el
  // menú de compartir del iPhone al instante (si espera una descarga, iOS lo
  // bloquea).
  useEffect(() => {
    if (blob || !pdfUrl) return;
    let activo = true;
    fetch(pdfUrl)
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => activo && b && setBlob(b))
      .catch((err) => console.error("No se pudo bajar el PDF", err));
    return () => { activo = false; };
  }, [pdfUrl, blob]);

  async function generarPdf() {
    setGenerando(true);
    setAviso(null);
    try {
      const firmaDataUrl = peritaje.firma_url ? await dataUrlDe(peritaje.firma_url) : null;
      const res = await generarYSubirPdf({ auto, peritaje, items, fotos, firmaDataUrl });
      setBlob(res.blob);
      setPdfUrl(res.pdf_url);
    } catch (err) {
      setAviso(`No se pudo generar el PDF: ${err.message}`);
    } finally {
      setGenerando(false);
    }
  }

  async function enviar() {
    setAviso(null);
    const r = await compartirPeritaje({ blob, auto, pdfUrl });
    if (r === "whatsapp" && !pdfUrl) setAviso("Todavía no hay PDF: generalo primero.");
  }

  return (
    <>
      <div style={{ ...S.card, cursor: "default" }}>
        <div style={{ ...S.lineaFlex, margin: "0 0 10px" }}>
          <span style={{ ...S.badge(`${COLORS.green}22`, COLORS.green), marginTop: 0, flexShrink: 0 }}>✓ Firmado</span>
          <span style={{ ...S.rowSub, margin: 0 }}>{fmtFechaHoraLarga(peritaje.firmado_at)}</span>
        </div>
        {peritaje.firma_url && (
          <img
            src={peritaje.firma_url}
            alt="Firma"
            style={{ width: "100%", maxHeight: 140, objectFit: "contain", background: "#fff", borderRadius: 12, display: "block" }}
          />
        )}
        <p style={{ ...S.rowSub, marginTop: 8 }}>Firmó: {peritaje.firmante_nombre || "-"}</p>
      </div>

      {pdfUrl ? (
        <>
          <button type="button" style={{ ...S.btnPrimary, background: COLORS.green, marginBottom: 10 }} onClick={enviar}>
            Enviar por WhatsApp
          </button>
          <a
            href={pdfUrl}
            target="_blank"
            rel="noreferrer"
            style={{ ...S.btnSecondary, display: "block", textAlign: "center", textDecoration: "none", boxSizing: "border-box", marginBottom: 12 }}
          >
            📄 Ver PDF
          </a>
        </>
      ) : (
        <button type="button" style={{ ...S.btnPrimary, marginBottom: 12 }} onClick={generarPdf} disabled={generando}>
          {generando ? "Armando el PDF..." : "Generar PDF"}
        </button>
      )}
      {!pdfUrl && !generando && (
        <p style={{ ...S.rowMeta, whiteSpace: "normal", marginBottom: 12 }}>
          El peritaje quedó firmado, pero el PDF no se llegó a armar. Tocá «Generar PDF».
        </p>
      )}
      {aviso && <p style={{ color: "#EF4444", fontSize: 14, marginBottom: 12 }}>{aviso}</p>}

      <ResumenPeritaje campos={peritaje} items={items} fotos={fotos} puntaje={peritaje.puntaje} verFoto={verFoto} />
    </>
  );
}
