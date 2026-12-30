import { useState } from "react";
import { S, COLORS } from "../styles";
import Modal from "./Modal";
import MontoInput from "./MontoInput";
import ComprobanteCobro from "./ComprobanteCobro";
import { borrarCobro, editarCobro } from "../lib/cajas";
import { fmtPlata } from "../lib/finanzas";

// Editar un cobro (comprobante, caja, monto, fecha) o borrarlo con
// confirmación. onFoto: se guardó la foto (el modal sigue abierto).
export default function EditarCobroModal({ cobro, cajas, onFoto, onClose, onGuardado }) {
  const reales = cajas.filter((c) => (c.tipo || "normal") === "normal" || c.id === cobro.caja_id);
  const [caja, setCaja] = useState(cobro.caja_id);
  const [monto, setMonto] = useState(cobro.monto);
  const [fecha, setFecha] = useState(cobro.fecha);
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  async function correr(fn) {
    setGuardando(true);
    setError(null);
    try {
      await fn();
      onGuardado();
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }
  const guardar = () => {
    if (!caja) return setError("Elegí la caja.");
    if (!monto || monto <= 0) return setError("Cargá el monto.");
    correr(() => editarCobro(cobro.id, { caja_id: caja, monto, fecha }));
  };

  const auto = cobro.autos;
  return (
    <Modal title="Cobro" onClose={() => !guardando && onClose()}>
      <p style={{ ...S.rowSub, marginBottom: 12 }}>
        {auto ? `${auto.patente?.toUpperCase()} · ${[auto.marca, auto.modelo].filter(Boolean).join(" ")}` : "Sin auto"}
        {cobro.nota ? ` · ${cobro.nota}` : ""}
      </p>
      {confirmarBorrar ? (
        <>
          <p style={{ ...S.rowTitle, whiteSpace: "normal", marginBottom: 14 }}>
            ¿Borrar este cobro de {fmtPlata(cobro.monto)}? El auto vuelve a deber esa plata y la caja la pierde.
          </p>
          {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}
          <div style={{ display: "flex", gap: 10 }}>
            <button style={S.btnSecondary} onClick={() => setConfirmarBorrar(false)} disabled={guardando}>No</button>
            <button style={S.btnPeligro} onClick={() => correr(() => borrarCobro(cobro.id))} disabled={guardando}>
              {guardando ? "Borrando..." : "Sí, borrar"}
            </button>
          </div>
        </>
      ) : (
        <>
          <ComprobanteCobro cobro={cobro} onCambio={onFoto} />
          <div style={S.field}>
            <label style={S.label}>Caja</label>
            <select style={S.select} value={caja} onChange={(e) => setCaja(e.target.value)}>
              {reales.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
          </div>
          <div style={S.field}>
            <label style={S.label}>Monto</label>
            <MontoInput value={monto} onChange={setMonto} placeholder="Monto" />
          </div>
          <div style={S.field}>
            <label style={S.label}>Fecha</label>
            <input style={S.inputFecha} type="date" value={fecha} onChange={(e) => setFecha(e.target.value || fecha)} />
          </div>
          {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}
          <div style={{ display: "flex", gap: 10, marginBottom: 10 }}>
            <button style={S.btnSecondary} onClick={onClose} disabled={guardando}>Cancelar</button>
            <button style={S.btnPrimary} onClick={guardar} disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button>
          </div>
          <button style={{ ...S.btnSecondary, color: COLORS.danger }} onClick={() => setConfirmarBorrar(true)} disabled={guardando}>
            Borrar cobro
          </button>
        </>
      )}
    </Modal>
  );
}
