import { useId, useRef, useState } from "react";
import { S, COLORS } from "../styles";
import { useCatalogo } from "../lib/catalogos";
import { esCajaEfectivo, guardarCobros } from "../lib/cajas";
import { hoyISO, subirComprobante } from "../lib/gastos";
import { comprimirImagen } from "../lib/imagen";
import { useModoPrueba } from "../lib/modoPrueba";
import { fmtPlata } from "../lib/finanzas";
import Modal from "./Modal";
import MontoInput from "./MontoInput";

// "Registrar cobro" de un auto: una o más cajas con su monto (se puede cobrar
// en varias partes: cada vez que se registra, se suma a lo cobrado).
// falta: lo que queda por cobrar (arranca precargado en la primera fila).
// textoGuardar / textoCancelar: otros textos (ej.: "Guardar y entregar" / "Volver").
// Foto del comprobante: obligatoria si alguna caja no es Efectivo (en modo
// prueba, no). Sin la foto subida no se guarda nada: se reintenta.
// embebido: sin su propio Modal (va dentro de Caja › "Nuevo movimiento").
export default function CobroModal({ autoId, falta, textoGuardar = "Guardar cobro", textoCancelar = "Cancelar", embebido = false, onClose, onGuardado }) {
  const [cajas] = useCatalogo("cajas");
  const [filas, setFilas] = useState([{ caja_id: null, monto: falta > 0 ? falta : null }]);
  const [fecha, setFecha] = useState(hoyISO());
  const [nota, setNota] = useState("");
  const [foto, setFoto] = useState(null);
  const fotoComprimida = useRef(null); // promesa con la foto ya achicada
  const fotoSubida = useRef(null); // su link, por si falla el guardado y se reintenta
  const idInputFoto = `foto-cobro-${useId()}`;
  const prueba = useModoPrueba().activo;
  const [guardando, setGuardando] = useState(null); // null | "foto" | "cobro"
  const [error, setError] = useState(null);

  // Solo cajas con plata de verdad (no "Pagó el cliente" ni "A pagar").
  const cajasReales = (cajas || []).filter((c) => !["cliente", "a_pagar"].includes(c.tipo));
  const cajaDe = (f, i) => f.caja_id || (i === 0 && cajasReales[0]?.id) || null;
  const total = filas.reduce((acc, f) => acc + Number(f.monto || 0), 0);
  const setFila = (i, campo, valor) => setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)));

  const conMonto = filas.map((f, i) => ({ caja_id: cajaDe(f, i), monto: f.monto })).filter((f) => f.monto > 0);
  const llevaFoto = conMonto.some((f) => f.caja_id && !esCajaEfectivo(cajasReales.find((c) => c.id === f.caja_id)));
  const fotoObligatoria = llevaFoto && !prueba;

  function elegirFoto(e) {
    const file = e.target.files?.[0];
    if (!file) return; // canceló: queda la que estaba
    setFoto(file);
    setError(null);
    fotoSubida.current = null;
    // Achicarla ya, mientras se completa el resto.
    fotoComprimida.current = comprimirImagen(file);
    fotoComprimida.current.catch(() => {}); // si falla, se reintenta al guardar
  }

  async function guardar() {
    if (conMonto.length === 0) return setError("Cargá el monto.");
    if (conMonto.some((f) => !f.caja_id)) return setError("Elegí la caja de cada cobro.");
    if (fotoObligatoria && !foto) return setError("Falta la foto del comprobante (no es todo en efectivo).");
    setError(null);
    if (foto && !fotoSubida.current) {
      setGuardando("foto");
      try {
        const blob = await fotoComprimida.current.catch(() => null);
        fotoSubida.current = await subirComprobante(`cobros/${autoId}`, blob || foto);
      } catch (err) {
        setError(`No se pudo subir la foto, el cobro no se guardó: ${err.message}`);
        setGuardando(null);
        return;
      }
    }
    setGuardando("cobro");
    try {
      await guardarCobros(autoId, fecha, conMonto, nota.trim(), fotoSubida.current);
      onGuardado();
    } catch (err) {
      setError(err.message);
      setGuardando(null);
    }
  }

  const contenido = (
    <>
      {falta > 0 && (
        <p style={{ ...S.rowMeta, marginBottom: 12 }}>Falta cobrar {fmtPlata(falta)}</p>
      )}

      {filas.map((f, i) => (
        <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <select
            style={{ ...S.select, flex: 1, minWidth: 0 }}
            value={cajaDe(f, i) || ""}
            onChange={(e) => setFila(i, "caja_id", e.target.value || null)}
            disabled={cajas === null}
          >
            {!cajaDe(f, i) && <option value="">{cajas === null ? "Cargando..." : "Caja..."}</option>}
            {cajasReales.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
          <div style={{ flex: 1, minWidth: 0 }}>
            <MontoInput value={f.monto} onChange={(n) => setFila(i, "monto", n)} placeholder="Monto" />
          </div>
          {filas.length > 1 && (
            <button
              type="button"
              style={{ ...S.linkBtn, color: COLORS.danger, padding: "0 6px", flexShrink: 0 }}
              onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))}
              aria-label="Quitar"
            >
              ✕
            </button>
          )}
        </div>
      ))}
      <button
        type="button"
        style={{ ...S.linkBtn, padding: "6px 0", marginBottom: 8 }}
        onClick={() => setFilas((fs) => [...fs, { caja_id: null, monto: null }])}
      >
        + Cobrar con otra caja
      </button>

      <div style={{ ...S.totalRow, marginBottom: 16 }}>
        <span>Total</span>
        <span>{fmtPlata(total)}</span>
      </div>

      <div style={S.field}>
        <label style={S.label}>Fecha</label>
        <input style={S.inputFecha} type="date" value={fecha} onChange={(e) => setFecha(e.target.value || hoyISO())} />
      </div>
      <div style={S.field}>
        <label style={S.label}>Nota (opcional)</label>
        <input style={S.input} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Seña, saldo..." />
      </div>

      <div style={S.field}>
        <label style={S.label}>Foto del comprobante {fotoObligatoria ? "*" : "(opcional)"}</label>
        {/* Sin "capture": deja elegir la captura de la transferencia de la galería, no solo la cámara. */}
        <input id={idInputFoto} type="file" accept="image/*" onChange={elegirFoto} disabled={guardando !== null} style={{ display: "none" }} />
        <label htmlFor={idInputFoto} style={{ ...S.btnSecondary, display: "block", textAlign: "center", boxSizing: "border-box" }}>
          {foto ? "✓ Foto lista · Cambiar" : "+ Agregar foto"}
        </label>
      </div>

      {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}

      <div style={{ display: "flex", gap: 10 }}>
        <button type="button" style={S.btnSecondary} onClick={onClose} disabled={guardando !== null}>
          {textoCancelar}
        </button>
        <button type="button" style={{ ...S.btnPrimary, background: COLORS.green }} onClick={guardar} disabled={guardando !== null}>
          {guardando === "foto" ? "Subiendo foto..." : guardando ? "Guardando..." : textoGuardar}
        </button>
      </div>
    </>
  );
  if (embebido) return contenido;
  return (
    <Modal title="Registrar cobro" onClose={() => !guardando && onClose()}>
      {contenido}
    </Modal>
  );
}
