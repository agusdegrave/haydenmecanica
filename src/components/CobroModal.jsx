import { useState } from "react";
import { S, COLORS } from "../styles";
import { useCatalogo } from "../lib/catalogos";
import { guardarCobros } from "../lib/cajas";
import { hoyISO } from "../lib/gastos";
import { fmtPlata } from "../lib/finanzas";
import Modal from "./Modal";
import MontoInput from "./MontoInput";

// "Registrar cobro" de un auto: una o más cajas con su monto (se puede cobrar
// en varias partes: cada vez que se registra, se suma a lo cobrado).
// falta: lo que queda por cobrar (arranca precargado en la primera fila).
// intro: texto de arriba (ej.: al entregar el auto). textoCancelar: "Ahora no".
// embebido: sin su propio Modal (va dentro de Caja › "Nuevo movimiento").
export default function CobroModal({ autoId, falta, intro, textoCancelar = "Cancelar", embebido = false, onClose, onGuardado }) {
  const [cajas] = useCatalogo("cajas");
  const [filas, setFilas] = useState([{ caja_id: null, monto: falta > 0 ? falta : null }]);
  const [fecha, setFecha] = useState(hoyISO());
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  // Solo cajas con plata de verdad (no "Pagó el cliente" ni "A pagar").
  const cajasReales = (cajas || []).filter((c) => !["cliente", "a_pagar"].includes(c.tipo));
  const cajaDe = (f, i) => f.caja_id || (i === 0 && cajasReales[0]?.id) || null;
  const total = filas.reduce((acc, f) => acc + Number(f.monto || 0), 0);
  const setFila = (i, campo, valor) => setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)));

  async function guardar() {
    const conMonto = filas.map((f, i) => ({ caja_id: cajaDe(f, i), monto: f.monto })).filter((f) => f.monto > 0);
    if (conMonto.length === 0) return setError("Cargá el monto.");
    if (conMonto.some((f) => !f.caja_id)) return setError("Elegí la caja de cada cobro.");
    setGuardando(true);
    setError(null);
    try {
      await guardarCobros(autoId, fecha, conMonto, nota.trim());
      onGuardado();
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }

  const contenido = (
    <>
      {intro && <p style={{ ...S.rowSub, whiteSpace: "normal", marginBottom: 12 }}>{intro}</p>}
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

      {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}

      <div style={{ display: "flex", gap: 10 }}>
        <button type="button" style={S.btnSecondary} onClick={onClose} disabled={guardando}>
          {textoCancelar}
        </button>
        <button type="button" style={{ ...S.btnPrimary, background: COLORS.green }} onClick={guardar} disabled={guardando}>
          {guardando ? "Guardando..." : "Guardar cobro"}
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
