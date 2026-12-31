import { lazy, Suspense, useState } from "react";
import { S, COLORS } from "../styles";
import { fmtMoney, montoDelTaller, pagadoPorCliente, repuestosAbsorbidos, repuestosCobrados } from "../lib/dinero";
import { fmtFechaCorta } from "../lib/gastos";
import { usePlata } from "../lib/plata";
import Lightbox from "./Lightbox";

// El formulario de gasto se baja recién al usarlo (la app abre más rápido).
const GastoModal = lazy(() => import("./GastoModal"));

// Repuestos de un auto o de un trabajo = sus gastos asignados (etapa 10).
// "+ Agregar repuesto" abre el formulario de gasto ya asignado (preset).
// Tocar uno lo abre para editar o eliminar. onCambio() = volver a cargar.
// extras: la misma lista para los "Gastos extras" del auto (etapa 19): nafta,
// lavado, pulido, trabajos de terceros... La plata se calcula igual.
// El ayudante (sin plata) puede CARGAR repuestos y gastos extras, pero de los
// ya cargados ve solo el nombre y la fecha (sin montos, proveedores, quién
// paga ni comprobantes) y no los edita.
export default function Repuestos({ gastos, preset, onCambio, soloLectura = false, extras = false }) {
  const txt = extras
    ? { titulo: "Gastos extras", vacio: "Sin gastos extras. Acá van nafta, lavado, pulido, trabajos que hace otro...", agregar: "+ Agregar gasto extra", nuevo: "Agregar gasto extra", editar: "Editar gasto extra" }
    : { titulo: "Repuestos", vacio: "Todavía no hay repuestos cargados.", agregar: "+ Agregar repuesto", nuevo: "Agregar repuesto", editar: "Editar repuesto" };
  const verPlata = usePlata();
  const [modal, setModal] = useState(null); // null | "nuevo" | gasto
  const [comprobante, setComprobante] = useState(null);

  const cobrados = repuestosCobrados(gastos);
  const absorbidos = repuestosAbsorbidos(gastos);

  function listo() {
    setModal(null);
    onCambio();
  }

  if (!verPlata) {
    if (soloLectura && gastos.length === 0) return null;
    return (
      <div style={S.card}>
        <p style={S.sectionTitle}>{txt.titulo}</p>
        {gastos.length === 0 && <p style={{ ...S.rowMeta, whiteSpace: "normal" }}>{txt.vacio}</p>}
        {gastos.map((g) => (
          <div key={g.id} style={S.checkpointRow}>
            <p style={{ ...S.rowTitle, margin: 0, flex: 1 }}>{g.concepto}</p>
            <span style={{ ...S.rowMeta, margin: 0, flexShrink: 0 }}>{fmtFechaCorta(g.fecha)}</span>
          </div>
        ))}
        {!soloLectura && (
          <button style={{ ...S.btnSecondary, marginTop: 14 }} onClick={() => setModal("nuevo")}>
            {txt.agregar}
          </button>
        )}
        {modal === "nuevo" && (
          <Suspense fallback={null}>
            <GastoModal
              titulo={txt.nuevo}
              inicial={null}
              preset={{ ...preset, es_extra: extras }}
              onClose={() => setModal(null)}
              onGuardado={listo}
              onEliminado={listo}
            />
          </Suspense>
        )}
      </div>
    );
  }

  return (
    <div style={S.card}>
      <p style={S.sectionTitle}>{txt.titulo}</p>

      {gastos.length === 0 && <p style={{ ...S.rowMeta, whiteSpace: "normal" }}>{txt.vacio}</p>}

      {gastos.map((g) => {
        const delCliente = pagadoPorCliente(g);
        const todoDelCliente = delCliente > 0 && montoDelTaller(g) <= 0;
        return (
        <div key={g.id} style={S.checkpointRow}>
          <button
            type="button"
            style={{ flex: 1, minWidth: 0, background: "none", border: "none", padding: 0, textAlign: "left", cursor: soloLectura ? "default" : "pointer", fontFamily: "inherit" }}
            onClick={() => !soloLectura && setModal(g)}
          >
            <p style={{ ...S.rowTitle, margin: 0 }}>{g.concepto}</p>
            <p style={{ ...S.rowMeta, margin: "2px 0 0", color: delCliente > 0 ? COLORS.green : g.cobrar_al_cliente ? COLORS.textFaint : COLORS.amber }}>
              {[
                fmtFechaCorta(g.fecha),
                g.proveedores?.nombre,
                todoDelCliente ? "Lo pagó el cliente" : delCliente > 0 ? `El cliente pagó ${fmtMoney(delCliente)}` : g.cobrar_al_cliente ? null : "Absorbe taller",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </button>
          <span style={{ fontSize: 14, fontWeight: 700, color: COLORS.text, flexShrink: 0 }}>{fmtMoney(g.total)}</span>
          {g.comprobante_url && (
            <button style={S.ticketBtn} onClick={() => setComprobante(g.comprobante_url)}>🧾</button>
          )}
        </div>
        );
      })}

      {gastos.length > 0 && (
        <>
          <div style={S.totalRow}>
            <span>Se le cobra al cliente</span>
            <span>{fmtMoney(cobrados)}</span>
          </div>
          {absorbidos > 0 && (
            <div style={{ ...S.totalRow, color: COLORS.amber }}>
              <span>Absorbe el taller</span>
              <span>{fmtMoney(absorbidos)}</span>
            </div>
          )}
        </>
      )}

      {!soloLectura && (
        <button style={{ ...S.btnSecondary, marginTop: 14 }} onClick={() => setModal("nuevo")}>
          {txt.agregar}
        </button>
      )}

      {modal && (
        <Suspense fallback={null}>
        <GastoModal
          titulo={modal === "nuevo" ? txt.nuevo : txt.editar}
          inicial={modal === "nuevo" ? null : modal}
          preset={modal === "nuevo" ? { ...preset, es_extra: extras } : null}
          onClose={() => setModal(null)}
          onGuardado={listo}
          onEliminado={listo}
        />
        </Suspense>
      )}

      <Lightbox url={comprobante} onClose={() => setComprobante(null)} />
    </div>
  );
}
