import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { comprimirImagen } from "../lib/imagen";
import { S } from "../styles";
import Modal from "./Modal";

export default function AgregarRepuestoModal({ otId, onClose, onCreado }) {
  const [descripcion, setDescripcion] = useState("");
  const [costo, setCosto] = useState("");
  const [dondeComprado, setDondeComprado] = useState("");
  const [ticketFile, setTicketFile] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [subiendoTicket, setSubiendoTicket] = useState(false);
  const [error, setError] = useState(null);

  async function guardar(e) {
    e.preventDefault();
    if (!descripcion.trim() || !costo || Number(costo) <= 0) {
      setError("Descripción y costo son obligatorios.");
      return;
    }
    setGuardando(true);
    setError(null);

    const { data: repuesto, error: errInsert } = await supabase
      .from("repuestos")
      .insert({
        ot_id: otId,
        descripcion: descripcion.trim(),
        costo: Number(costo),
        donde_comprado: dondeComprado.trim() || null,
      })
      .select()
      .single();

    if (errInsert) {
      setError(errInsert.message);
      setGuardando(false);
      return;
    }

    let ticket_url = null;
    if (ticketFile) {
      setSubiendoTicket(true);
      try {
        const blob = await comprimirImagen(ticketFile);
        const path = `${otId}/${repuesto.id}.jpg`;

        const { error: errUpload } = await supabase.storage
          .from("tickets")
          .upload(path, blob, { contentType: "image/jpeg" });
        if (errUpload) throw errUpload;

        const { data: pub } = supabase.storage.from("tickets").getPublicUrl(path);
        ticket_url = pub.publicUrl;
        await supabase.from("repuestos").update({ ticket_url }).eq("id", repuesto.id);
      } catch (err) {
        setError(err.message || "No se pudo subir el ticket");
      }
      setSubiendoTicket(false);
    }

    setGuardando(false);
    onCreado({ ...repuesto, ticket_url });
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
          <input
            style={S.input}
            type="number"
            inputMode="decimal"
            value={costo}
            onChange={(e) => setCosto(e.target.value)}
            placeholder="85000"
          />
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
            onChange={(e) => setTicketFile(e.target.files?.[0] || null)}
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
