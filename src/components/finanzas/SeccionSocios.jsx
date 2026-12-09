import { useState } from "react";
import { S, COLORS, F } from "../../styles";
import { cerrarMes, fmtPlata, mesesEntre, nombreMes, reabrirMes } from "../../lib/finanzas";
import Modal from "../Modal";
import { Card, Tabla } from "./Piezas";
import { Reparto } from "./SeccionResumen";

// Historial mes a mes del reparto, "Cerrar mes" / "Reabrir" y alertas.
// Se cierra en orden: solo el primer mes sin cerrar (hasta el actual). Se
// reabre solo el último cerrado.
export default function SeccionSocios({ compu, mes, mesHoy, filas, fila, alertas, numerosDe, onCambio }) {
  const [modal, setModal] = useState(null); // { tipo: "cerrar" | "reabrir", fila }
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState(null);

  const paraCerrar = filas.find((f) => !f.cerrado && mesesEntre(f.mes, mesHoy) >= 0) || null;
  const cerradas = filas.filter((f) => f.cerrado);
  const paraReabrir = cerradas[cerradas.length - 1] || null;

  async function confirmar() {
    setProcesando(true);
    setError(null);
    try {
      if (modal.tipo === "cerrar") await cerrarMes(modal.fila, numerosDe(modal.fila.mes));
      else await reabrirMes(modal.fila.mes);
      setModal(null);
      onCambio();
    } catch (err) {
      setError(err.message);
    }
    setProcesando(false);
  }

  return (
    <>
      <div style={F.grilla(compu, 2)}>
        <Reparto mes={mes} fila={fila} alertas={alertas} />
        <Card titulo="Cierre de mes">
          <p style={{ ...F.tarjetaSub, whiteSpace: "normal", lineHeight: 1.5 }}>
            Mientras un mes no se cierra, sus números son provisorios. Al cerrarlo se guarda la foto del reparto y la deuda pasa al
            mes siguiente; aunque después se editen gastos viejos, el cierre no cambia.
          </p>
          <div style={F.btnFila}>
            {paraCerrar && (
              <button type="button" style={{ ...F.btnChico, background: COLORS.accent, color: "#fff" }} onClick={() => setModal({ tipo: "cerrar", fila: paraCerrar })}>
                Cerrar {nombreMes(paraCerrar.mes).toLowerCase()}
              </button>
            )}
            {paraReabrir && (
              <button type="button" style={F.btnChico} onClick={() => setModal({ tipo: "reabrir", fila: paraReabrir })}>
                Reabrir {nombreMes(paraReabrir.mes).toLowerCase()}
              </button>
            )}
          </div>
        </Card>
      </div>

      <Card titulo="Historial">
        <Tabla
          minWidth={680}
          vacio="Todavía no hay meses del acuerdo."
          filas={[...filas].reverse().map((f) => ({ ...f, id: f.mes }))}
          columnas={[
            { titulo: "Mes", render: (f) => nombreMes(f.mes) },
            { titulo: "Ganancia neta", derecha: true, render: (f) => <span style={{ color: f.ganancia >= 0 ? COLORS.green : COLORS.danger }}>{fmtPlata(f.ganancia)}</span> },
            { titulo: "Retiro Hayden", derecha: true, render: (f) => fmtPlata(f.retiroHayden) },
            { titulo: "Deuda acumulada", derecha: true, render: (f) => fmtPlata(f.deudaFinal) },
            { titulo: "Titus recibe", derecha: true, render: (f) => <span style={{ color: f.titusRecibe < 0 ? COLORS.danger : undefined }}>{fmtPlata(f.titusRecibe)}</span> },
            { titulo: "Estado", render: (f) => <span style={F.estado(f.cerrado)}>{f.cerrado ? "Cerrado" : "Provisorio"}</span> },
          ]}
        />
      </Card>

      {modal && (
        <Modal title={modal.tipo === "cerrar" ? `¿Cerrar ${nombreMes(modal.fila.mes).toLowerCase()}?` : `¿Reabrir ${nombreMes(modal.fila.mes).toLowerCase()}?`} onClose={() => !procesando && setModal(null)}>
          {modal.tipo === "cerrar" ? (
            <>
              <p style={{ ...S.rowSub, whiteSpace: "normal", marginBottom: 10 }}>Se guarda este reparto y ya no cambia:</p>
              <div style={F.fila}><span style={F.filaTexto}>Ganancia neta</span><span style={F.num}>{fmtPlata(modal.fila.ganancia)}</span></div>
              <div style={F.fila}><span style={F.filaTexto}>Hayden retira</span><span style={F.num}>{fmtPlata(modal.fila.retiroHayden)}</span></div>
              <div style={F.fila}><span style={F.filaTexto}>Titus recibe</span><span style={F.num}>{fmtPlata(modal.fila.titusRecibe)}</span></div>
              <div style={F.fila}><span style={F.filaTexto}>Deuda de Hayden queda en</span><span style={F.num}>{fmtPlata(modal.fila.deudaFinal)}</span></div>
            </>
          ) : (
            <p style={{ ...S.rowSub, whiteSpace: "normal" }}>
              Se borra la foto del cierre y el mes vuelve a ser provisorio (se recalcula con los datos de hoy).
            </p>
          )}
          {error && <p style={{ color: COLORS.danger, fontSize: 14, marginTop: 10 }}>{error}</p>}
          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button style={S.btnSecondary} onClick={() => setModal(null)} disabled={procesando}>Cancelar</button>
            <button style={S.btnPrimary} onClick={confirmar} disabled={procesando}>
              {procesando ? "Guardando..." : modal.tipo === "cerrar" ? "Sí, cerrar" : "Sí, reabrir"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
