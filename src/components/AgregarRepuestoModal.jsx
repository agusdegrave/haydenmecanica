import { useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { comprimirImagen } from "../lib/imagen";
import { S } from "../styles";
import Modal from "./Modal";
import MontoInput from "./MontoInput";

export default function AgregarRepuestoModal({ otId, onClose, onCreado }) {
  const [descripcion, setDescripcion] = useState("");
  const [costo, setCosto] = useState(null);
  const [dondeComprado, setDondeComprado] = useState("");
  const [ticketFile, setTicketFile] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [subiendoTicket, setSubiendoTicket] = useState(false);
  const [error, setError] = useState(null);
  const ticketComprimido = useRef(null);

  async function guardar(e) {
    e.preventDefault();
    if (!descripcion.trim() || !costo || costo <= 0) {
      setError("Descripción y costo son obligatorios.");
      return;
    }
    setGuardando(true);
    setError(null);

    // Antes: insertar → comprimir foto → subir → actualizar la fila (4 pasos
    // en fila). Ahora la foto ya se comprimió al sacarla, se sube primero con
    // un id generado acá, y la fila se inserta una sola vez con su ticket_url.
    const repuestoId = crypto.randomUUID();

    let ticket_url = null;
    if (ticketFile) {
      setSubiendoTicket(true);
      try {
        const blob = await (ticketComprimido.current || comprimirImagen(ticketFile));
        const path = `${otId}/${repuestoId}.jpg`;

        const { error: errUpload } = await supabase.storage
          .from("tickets")
          .upload(path, blob, { contentType: "image/jpeg" });
        if (errUpload) throw errUpload;

        const { data: pub } = supabase.storage.from("tickets").getPublicUrl(path);
        ticket_url = pub.publicUrl;
      } catch (err) {
        // Igual que antes: si falla la foto, el repuesto se guarda sin ticket.
        console.error("No se pudo subir el ticket", err);
      }
      setSubiendoTicket(false);
    }

    const { data: repuesto, error: errInsert } = await supabase
      .from("repuestos")
      .insert({
        id: repuestoId,
        ot_id: otId,
        descripcion: descripcion.trim(),
        costo,
        donde_comprado: dondeComprado.trim() || null,
        ticket_url,
      })
      .select()
      .single();

    if (errInsert) {
      setError(errInsert.message);
      setGuardando(false);
      return;
    }

    setGuardando(false);
    onCreado(repuesto);
  }

  function elegirTicket(e) {
    const file = e.target.files?.[0] || null;
    setTicketFile(file);
    // Empezar a comprimir ya, mientras se completa el resto del formulario.
    ticketComprimido.current = file ? comprimirImagen(file) : null;
    ticketComprimido.current?.catch(() => {}); // si falla, se reintenta al guardar
  }

  return (
    <Modal title="Agregar repuesto" onClose={onClose}>
      <form onSubmit={guardar}>
        <div style={S.field}>
          <label style={S.label}>Descripción *</label>
          <input
            style={S.input}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Kit de embrague"
            autoFocus
          />
        </div>

        <div style={S.field}>
          <label style={S.label}>Costo *</label>
          <MontoInput value={costo} onChange={setCosto} placeholder="85.000" />
        </div>

        <div style={S.field}>
          <label style={S.label}>Dónde se compró</label>
          <input
            style={S.input}
            value={dondeComprado}
            onChange={(e) => setDondeComprado(e.target.value)}
            placeholder="Repuestos Norte"
          />
        </div>

        <div style={S.field}>
          <label style={S.label}>Foto del ticket</label>
          <input
            id="input-ticket-repuesto"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={elegirTicket}
            style={{ display: "none" }}
          />
          <label
            htmlFor="input-ticket-repuesto"
            style={{ ...S.btnSecondary, display: "block", textAlign: "center", boxSizing: "border-box" }}
          >
            {ticketFile ? "✓ Foto lista" : "+ Sacar foto"}
          </label>
        </div>

        {error && <p style={{ color: "#EF4444", fontSize: 13, marginBottom: 12 }}>{error}</p>}

        <button style={S.btnPrimary} type="submit" disabled={guardando}>
          {subiendoTicket ? "Subiendo ticket..." : guardando ? "Guardando..." : "Guardar"}
        </button>
      </form>
    </Modal>
  );
}
