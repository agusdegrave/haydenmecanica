import { useState } from "react";
import { S, COLORS } from "../styles";
import Modal from "./Modal";

export default function BotoneraOt({ ot, onAccion, busy }) {
  const [modalComplicacion, setModalComplicacion] = useState(false);
  const [modalTerminar, setModalTerminar] = useState(false);
  const [nota, setNota] = useState("");

  function guardarComplicacion() {
    if (!nota.trim()) return;
    onAccion("complicacion", null, nota.trim());
    setNota("");
    setModalComplicacion(false);
  }

  function confirmarTerminar() {
    onAccion("terminar", "terminada");
    setModalTerminar(false);
  }

  const estiloBusy = busy ? { opacity: 0.6, pointerEvents: "none" } : null;

  if (ot.estado === "en_espera") {
    return (
      <button
        style={{ ...S.btnPrimary, ...estiloBusy }}
        onClick={() => onAccion("iniciar", "en_trabajo")}
      >
        ▶ Iniciar trabajo
      </button>
    );
  }

  if (ot.estado === "pausada") {
    return (
      <button
        style={{ ...S.btnPrimary, ...estiloBusy }}
        onClick={() => onAccion("reanudar", "en_trabajo")}
      >
        ▶ Reanudar
      </button>
    );
  }

  if (ot.estado === "comprando_repuestos") {
    return (
      <button
        style={{ ...S.btnPrimary, ...estiloBusy }}
        onClick={() => onAccion("volver_repuestos", "en_trabajo")}
      >
        ↩ Volví de comprar
      </button>
    );
  }

  if (ot.estado === "terminada") {
    return <span style={S.badge(`${COLORS.green}22`, COLORS.green)}>✓ Trabajo terminado</span>;
  }

  if (ot.estado === "en_trabajo") {
    return (
      <>
        <div style={{ ...S.botonGrid, ...estiloBusy }}>
          <button style={S.botonAccion(COLORS.amber)} onClick={() => onAccion("pausar", "pausada")}>
            ⏸ Pausar
          </button>
          <button style={S.botonAccion(COLORS.blue)} onClick={() => onAccion("ir_repuestos", "comprando_repuestos")}>
            🛒 Repuestos
          </button>
          <button style={S.botonAccion(COLORS.danger)} onClick={() => setModalComplicacion(true)}>
            ⚠️ Complicación
          </button>
          <button style={S.botonAccion(COLORS.green)} onClick={() => setModalTerminar(true)}>
            ✓ Terminar
          </button>
        </div>

        {modalComplicacion && (
          <Modal title="Registrar complicación" onClose={() => setModalComplicacion(false)}>
            <textarea
              style={S.textarea}
              placeholder="¿Qué pasó?"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              autoFocus
            />
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <button style={S.btnSecondary} onClick={() => setModalComplicacion(false)}>Cancelar</button>
              <button style={S.btnPrimary} onClick={guardarComplicacion}>Guardar</button>
            </div>
          </Modal>
        )}

        {modalTerminar && (
          <Modal title="¿Terminar el trabajo?" onClose={() => setModalTerminar(false)}>
            <p style={{ ...S.rowSub, whiteSpace: "normal" }}>
              Se va a marcar la orden como terminada. Esta acción no se puede deshacer desde acá.
            </p>
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
              <button style={S.btnSecondary} onClick={() => setModalTerminar(false)}>Cancelar</button>
              <button style={{ ...S.btnPrimary, background: COLORS.green }} onClick={confirmarTerminar}>
                Sí, terminar
              </button>
            </div>
          </Modal>
        )}
      </>
    );
  }

  return null;
}
