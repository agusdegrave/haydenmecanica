import { useEffect, useState } from "react";
import { S, COLORS } from "../../styles";
import { traerAutosEnTaller } from "../../lib/gastos";
import { fmtPlata } from "../../lib/finanzas";
import Modal from "../Modal";
import GastoForm from "../GastoForm";
import CobroModal from "../CobroModal";
import { MovimientoModal } from "./Modales";

// "Nuevo movimiento" (Caja): reemplaza a "Cargar gasto" (la pestaña Gastos ya
// no existe) y a "Nuevo movimiento manual". Arriba se elige qué es; abajo va
// el formulario de siempre de cada cosa, con las mismas validaciones.
const OPCIONES = [
  { id: "general", texto: "Gasto general" },
  { id: "asignado", texto: "Gasto de un auto" },
  { id: "cobro", texto: "Cobro de un auto" },
  { id: "ingreso", texto: "Otro ingreso" },
];

// Cobro de un auto: primero los que deben (con lo que falta), después los que
// están en el taller (seña, pago adelantado).
function CobroDeAuto({ porCobrar, onClose, onGuardado }) {
  const [enTaller, setEnTaller] = useState(null);
  const [autoId, setAutoId] = useState(porCobrar[0]?.auto_id || "");
  useEffect(() => {
    traerAutosEnTaller().then(setEnTaller, () => setEnTaller([]));
  }, []);
  const deudor = porCobrar.find((a) => a.auto_id === autoId);
  const enTallerSinDeuda = (enTaller || []).filter((a) => !porCobrar.some((p) => p.auto_id === a.id));
  const nombreAuto = (a) => [a.patente?.toUpperCase(), [a.marca, a.modelo].filter(Boolean).join(" ")].filter(Boolean).join(" · ");

  return (
    <>
      <div style={S.field}>
        <label style={S.label}>Auto</label>
        <select style={S.select} value={autoId} onChange={(e) => setAutoId(e.target.value)}>
          {!autoId && <option value="">{enTaller === null ? "Cargando..." : "Elegí el auto..."}</option>}
          {porCobrar.length > 0 && (
            <optgroup label="Nos deben">
              {porCobrar.map((a) => (
                <option key={a.auto_id} value={a.auto_id}>
                  {a.patente?.toUpperCase()} · {a.cliente_nombre || "Sin titular"} — falta {fmtPlata(a.falta)}
                </option>
              ))}
            </optgroup>
          )}
          {enTallerSinDeuda.length > 0 && (
            <optgroup label="En el taller">
              {enTallerSinDeuda.map((a) => (
                <option key={a.id} value={a.id}>{nombreAuto(a)}</option>
              ))}
            </optgroup>
          )}
        </select>
      </div>
      {autoId ? (
        <CobroModal key={autoId} embebido autoId={autoId} falta={deudor?.falta || 0} onClose={onClose} onGuardado={onGuardado} />
      ) : (
        <button style={S.btnSecondary} onClick={onClose}>Cancelar</button>
      )}
    </>
  );
}

export default function NuevoMovimientoModal({ porCobrar, cajasIngreso, onClose, onGuardado }) {
  const [que, setQue] = useState("general");
  return (
    <Modal title="Nuevo movimiento" onClose={onClose}>
      <div style={{ ...S.opcionesFila(2), marginBottom: 16 }}>
        {OPCIONES.map((o) => (
          <button key={o.id} type="button" style={S.opcion(que === o.id, o.id === "cobro" || o.id === "ingreso" ? COLORS.green : COLORS.accent)} onClick={() => setQue(o.id)}>
            {o.texto}
          </button>
        ))}
      </div>
      {(que === "general" || que === "asignado") && (
        <GastoForm key={que} preset={{ tipo: que }} onGuardado={onGuardado} />
      )}
      {que === "cobro" && <CobroDeAuto porCobrar={porCobrar} onClose={onClose} onGuardado={onGuardado} />}
      {que === "ingreso" && <MovimientoModal embebido tipo="manual" cajas={cajasIngreso} onClose={onClose} onGuardado={onGuardado} />}
    </Modal>
  );
}
