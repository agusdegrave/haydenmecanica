import { useCallback, useEffect, useState } from "react";
import { S, COLORS, F } from "../styles";
import Header from "../components/Header";
import Modal from "../components/Modal";
import MontoInput from "../components/MontoInput";
import CobroModal from "../components/CobroModal";
import Cajas from "../components/caja/Cajas";
import { Card } from "../components/finanzas/Piezas";
import { useEsCompu } from "../lib/useEsCompu";
import { useCatalogo } from "../lib/catalogos";
import {
  borrarCobro,
  editarCobro,
  pagarProveedor,
  traerCobros,
  traerDeudasProveedores,
  traerPorCobrar,
  traerSaldosCajas,
  traerTitusPusoMes,
} from "../lib/cajas";
import { esCajaTitus, fmtPlata, mesActual } from "../lib/finanzas";
import { fmtFechaCorta, hoyISO } from "../lib/gastos";
import { fmtFecha } from "../lib/tiempo";
import { useNow } from "../lib/useNow";

const DIA = 86_400_000;

function PagarModal({ deuda, cajas, onClose, onGuardado }) {
  const reales = cajas.filter((c) => (c.tipo || "normal") === "normal");
  const [caja, setCaja] = useState(reales[0]?.id || "");
  const [monto, setMonto] = useState(deuda.deuda);
  const [fecha, setFecha] = useState(hoyISO());
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  async function guardar() {
    if (!caja) return setError("Elegí la caja.");
    if (!monto || monto <= 0) return setError("Cargá el monto.");
    if (monto > deuda.deuda) return setError(`Es más de lo que se debe (${fmtPlata(deuda.deuda)}).`);
    setGuardando(true);
    setError(null);
    try {
      await pagarProveedor({ proveedor_id: deuda.proveedor_id, caja_id: caja, monto, fecha });
      onGuardado();
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }

  return (
    <Modal title={`Pagar a ${deuda.nombre}`} onClose={() => !guardando && onClose()}>
      <p style={{ ...S.rowSub, marginBottom: 12 }}>Debemos {fmtPlata(deuda.deuda)}</p>
      <div style={S.field}>
        <label style={S.label}>Sale de</label>
        <select style={S.select} value={caja} onChange={(e) => setCaja(e.target.value)}>
          {reales.map((c) => (
            <option key={c.id} value={c.id}>{c.nombre}</option>
          ))}
        </select>
      </div>
      <div style={S.field}>
        <label style={S.label}>Monto (total o parcial)</label>
        <MontoInput value={monto} onChange={setMonto} placeholder="Monto" />
      </div>
      <div style={S.field}>
        <label style={S.label}>Fecha</label>
        <input style={S.inputFecha} type="date" value={fecha} onChange={(e) => setFecha(e.target.value || hoyISO())} />
      </div>
      {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}
      <div style={{ display: "flex", gap: 10 }}>
        <button style={S.btnSecondary} onClick={onClose} disabled={guardando}>Cancelar</button>
        <button style={S.btnPrimary} onClick={guardar} disabled={guardando}>{guardando ? "Guardando..." : "Pagar"}</button>
      </div>
    </Modal>
  );
}

// Editar un cobro (caja, monto, fecha) o borrarlo con confirmación.
function EditarCobroModal({ cobro, cajas, onClose, onGuardado }) {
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

function Resumen({ label, valor, color }) {
  return (
    <div style={{ ...F.card, padding: 12 }}>
      <p style={F.tarjetaLabel}>{label}</p>
      <p style={{ ...F.tarjetaValor(color), fontSize: 20, margin: "4px 0 0" }}>{valor}</p>
    </div>
  );
}

// Pestaña Caja: lo que hay en cada caja, lo que nos deben los clientes y lo
// que le debemos a los proveedores.
export default function Caja({ onAbrirAuto }) {
  const compu = useEsCompu();
  const hoy = useNow();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [modal, setModal] = useState(null); // { tipo: "cobro", auto } | { tipo: "pagar", deuda }
  useCatalogo("cajas");

  const cargar = useCallback(() => {
    (async () => {
      const [cajas, porCobrar, deudas, cobros] = await Promise.all([
        traerSaldosCajas(),
        traerPorCobrar(),
        traerDeudasProveedores(),
        traerCobros(),
      ]);
      const titusPuso = await traerTitusPusoMes(cajas.find(esCajaTitus)?.id, mesActual());
      return { cajas, porCobrar, deudas, cobros, titusPuso };
    })().then(
      (d) => {
        setDatos(d);
        setError(null);
      },
      (err) => setError(err.message)
    );
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const listo = () => {
    setModal(null);
    cargar();
  };

  const tenemos = (datos?.cajas || []).filter((c) => (c.tipo || "normal") === "normal").reduce((a, c) => a + c.saldo, 0);
  const nosDeben = (datos?.porCobrar || []).reduce((a, x) => a + x.falta, 0);
  const debemos = (datos?.deudas || []).reduce((a, x) => a + x.deuda, 0);

  return (
    <div style={S.app}>
      <Header title="Caja" subtitle="Hayden Mecánica" />
      <div style={F.page(compu)}>
        {error && <p style={{ color: COLORS.danger }}>Error: {error}</p>}
        {!datos && !error && <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>}

        {datos && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8, marginBottom: 12 }}>
              <Resumen label="Tenemos" valor={fmtPlata(tenemos)} color={tenemos < 0 ? COLORS.danger : COLORS.text} />
              <Resumen label="Nos deben" valor={fmtPlata(nosDeben)} color={nosDeben > 0 ? COLORS.amber : COLORS.text} />
              <Resumen label="Debemos" valor={fmtPlata(debemos)} color={debemos > 0 ? COLORS.danger : COLORS.text} />
            </div>

            <Cajas compu={compu} cajas={datos.cajas} numeros={{ titusPuso: datos.titusPuso }} onCambio={cargar} />

            <div style={{ height: 4 }} />
            <div style={F.grilla(compu, 2)}>
              <Card titulo={`Nos deben (${datos.porCobrar.length})`} accion={<span style={{ ...F.num, color: COLORS.amber }}>{fmtPlata(nosDeben)}</span>}>
                {datos.porCobrar.length === 0 && <p style={F.tarjetaSub}>Nadie nos debe nada.</p>}
                {datos.porCobrar.map((a) => {
                  const dias = Math.floor((hoy - new Date(a.fecha_egreso).getTime()) / DIA);
                  return (
                    <div key={a.auto_id} style={F.fila}>
                      <button
                        type="button"
                        onClick={() => onAbrirAuto?.(a.auto_id)}
                        style={{ flex: 1, minWidth: 0, background: "none", border: "none", padding: 0, textAlign: "left", cursor: "pointer", fontFamily: "inherit" }}
                      >
                        <div style={F.filaTexto}>
                          <b>{a.patente?.toUpperCase()}</b> · {a.cliente_nombre || "Sin titular"}
                        </div>
                        <div style={{ ...F.tarjetaSub, fontSize: 11.5, marginTop: 2 }}>
                          Falta {fmtPlata(a.falta)} · desde {fmtFecha(a.fecha_egreso)} ({dias === 0 ? "hoy" : `${dias} ${dias === 1 ? "día" : "días"}`})
                        </div>
                      </button>
                      <button type="button" style={F.btnChico} onClick={() => setModal({ tipo: "cobro", auto: a })}>
                        Registrar cobro
                      </button>
                    </div>
                  );
                })}
              </Card>

              <Card titulo={`Debemos (${datos.deudas.length})`} accion={<span style={{ ...F.num, color: COLORS.danger }}>{fmtPlata(debemos)}</span>}>
                {datos.deudas.length === 0 && <p style={F.tarjetaSub}>No le debemos nada a ningún proveedor.</p>}
                {datos.deudas.map((d) => (
                  <div key={d.proveedor_id || "sin"} style={F.fila}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={F.filaTexto}><b>{d.nombre}</b> · {fmtPlata(d.deuda)}</div>
                      <div style={{ ...F.tarjetaSub, fontSize: 11.5, marginTop: 2 }}>
                        {d.compras} {Number(d.compras) === 1 ? "compra" : "compras"} a pagar{d.desde ? ` · desde ${fmtFechaCorta(d.desde)}` : ""}
                        {Number(d.pagado) > 0 ? ` · pagado ${fmtPlata(d.pagado)}` : ""}
                      </div>
                    </div>
                    <button type="button" style={F.btnChico} onClick={() => setModal({ tipo: "pagar", deuda: d })}>
                      Pagar
                    </button>
                  </div>
                ))}
                <p style={{ ...F.tarjetaSub, marginTop: 10, whiteSpace: "normal" }}>
                  Para dejar una compra a pagar, cargá el gasto con la caja "A pagar (cuenta corriente)".
                </p>
              </Card>
            </div>

            <Card titulo={`Cobros (${datos.cobros.length})`} accion={<span style={F.tarjetaSub}>Tocá uno para editarlo</span>}>
              {datos.cobros.length === 0 && <p style={F.tarjetaSub}>Todavía no hay cobros.</p>}
              {datos.cobros.map((c) => (
                <div key={c.id} style={{ ...F.fila, cursor: "pointer" }} onClick={() => setModal({ tipo: "editarCobro", cobro: c })} role="button">
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={F.filaTexto}>
                      <b>{c.autos?.patente?.toUpperCase() || "Sin auto"}</b>
                      {c.autos ? ` · ${[c.autos.marca, c.autos.modelo].filter(Boolean).join(" ")}` : ""}
                    </div>
                    <div style={{ ...F.tarjetaSub, fontSize: 11.5, marginTop: 2 }}>
                      {[fmtFechaCorta(c.fecha), c.cajas?.nombre, c.nota].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  <span style={{ ...F.num, color: COLORS.green }}>{fmtPlata(c.monto)}</span>
                </div>
              ))}
            </Card>
          </>
        )}
      </div>

      {modal?.tipo === "cobro" && (
        <CobroModal autoId={modal.auto.auto_id} falta={modal.auto.falta} onClose={() => setModal(null)} onGuardado={listo} />
      )}
      {modal?.tipo === "editarCobro" && (
        <EditarCobroModal cobro={modal.cobro} cajas={datos.cajas} onClose={() => setModal(null)} onGuardado={listo} />
      )}
      {modal?.tipo === "pagar" && <PagarModal deuda={modal.deuda} cajas={datos.cajas} onClose={() => setModal(null)} onGuardado={listo} />}
    </div>
  );
}
