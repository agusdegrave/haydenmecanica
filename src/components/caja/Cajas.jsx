import { useState } from "react";
import { S, COLORS, F } from "../../styles";
import { agregarACatalogo } from "../../lib/catalogos";
import { guardarMovimiento, hacerArqueo, textoArqueo, traerMovimientosCaja } from "../../lib/cajas";
import { fmtFechaCorta, hoyISO } from "../../lib/gastos";
import { esCajaTitus, fmtPlata } from "../../lib/finanzas";
import Modal from "../Modal";
import MontoInput from "../MontoInput";
import { Card, Fila } from "../finanzas/Piezas";

const TITULOS = {
  transferencia: "Transferencia entre cajas",
  retiro_socio: "Retiro de socio",
  saldo_inicial: "Saldo inicial",
};

function MovimientoModal({ tipo, cajas, onClose, onGuardado }) {
  const [caja, setCaja] = useState(cajas[0]?.id || "");
  const [destino, setDestino] = useState(cajas[1]?.id || "");
  const [socio, setSocio] = useState("hayden");
  const [monto, setMonto] = useState(null);
  const [fecha, setFecha] = useState(hoyISO());
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);

  async function guardar() {
    if (!caja) return setError("Elegí la caja.");
    if (!monto || monto <= 0) return setError("Cargá el monto.");
    if (tipo === "transferencia" && (!destino || destino === caja)) return setError("Elegí otra caja de destino.");
    setGuardando(true);
    setError(null);
    try {
      await guardarMovimiento({
        tipo,
        caja_id: caja,
        caja_destino_id: tipo === "transferencia" ? destino : null,
        socio: tipo === "retiro_socio" ? socio : null,
        monto,
        fecha,
        nota: nota.trim() || null,
      });
      onGuardado();
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }

  const selectCaja = (valor, set) => (
    <select style={S.select} value={valor} onChange={(e) => set(e.target.value)}>
      {cajas.map((c) => (
        <option key={c.id} value={c.id}>{c.nombre}</option>
      ))}
    </select>
  );

  return (
    <Modal title={TITULOS[tipo]} onClose={() => !guardando && onClose()}>
      <div style={S.field}>
        <label style={S.label}>{tipo === "transferencia" ? "Sale de" : "Caja"}</label>
        {selectCaja(caja, setCaja)}
      </div>
      {tipo === "transferencia" && (
        <div style={S.field}>
          <label style={S.label}>Entra en</label>
          {selectCaja(destino, setDestino)}
        </div>
      )}
      {tipo === "retiro_socio" && (
        <div style={{ ...S.opcionesFila(2), marginBottom: 16 }}>
          <button type="button" style={S.opcion(socio === "hayden", COLORS.accent)} onClick={() => setSocio("hayden")}>Hayden</button>
          <button type="button" style={S.opcion(socio === "titus", COLORS.accent)} onClick={() => setSocio("titus")}>Titus</button>
        </div>
      )}
      <div style={S.field}>
        <label style={S.label}>Monto</label>
        <MontoInput value={monto} onChange={setMonto} placeholder="Monto" />
      </div>
      <div style={S.field}>
        <label style={S.label}>Fecha</label>
        <input style={S.inputFecha} type="date" value={fecha} onChange={(e) => setFecha(e.target.value || hoyISO())} />
      </div>
      <div style={S.field}>
        <label style={S.label}>Nota (opcional)</label>
        <input style={S.input} value={nota} onChange={(e) => setNota(e.target.value)} />
      </div>
      {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}
      <div style={{ display: "flex", gap: 10 }}>
        <button style={S.btnSecondary} onClick={onClose} disabled={guardando}>Cancelar</button>
        <button style={S.btnPrimary} onClick={guardar} disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</button>
      </div>
    </Modal>
  );
}

function ArqueoModal({ caja, onClose, onGuardado }) {
  const [contado, setContado] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);

  async function guardar() {
    if (contado === null) return setError("Escribí cuánto contaste.");
    setGuardando(true);
    setError(null);
    try {
      setResultado(await hacerArqueo(caja.id, contado));
    } catch (err) {
      setError(err.message);
    }
    setGuardando(false);
  }

  if (resultado) {
    const dif = Number(resultado.diferencia);
    return (
      <Modal title={`Arqueo de ${caja.nombre}`} onClose={onGuardado}>
        <p style={{ fontSize: 16, fontWeight: 800, color: dif === 0 ? COLORS.green : COLORS.amber, margin: "0 0 10px" }}>
          {dif === 0 ? "✓ Coincide con la app" : `Diferencia ${fmtPlata(dif)}`}
        </p>
        {dif !== 0 && (
          <p style={{ ...S.rowSub, whiteSpace: "normal" }}>
            Se registró un ajuste por la diferencia: el saldo de la caja ahora es {fmtPlata(resultado.contado)}.
          </p>
        )}
        <button style={{ ...S.btnPrimary, marginTop: 16 }} onClick={onGuardado}>Listo</button>
      </Modal>
    );
  }

  return (
    <Modal title={`Arqueo de ${caja.nombre}`} onClose={() => !guardando && onClose()}>
      <p style={{ ...S.rowSub, marginBottom: 12 }}>La app dice {fmtPlata(caja.saldo)}</p>
      <div style={S.field}>
        <label style={S.label}>¿Cuánto contaste?</label>
        <MontoInput value={contado} onChange={setContado} placeholder="Monto" autoFocus />
      </div>
      {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}
      <div style={{ display: "flex", gap: 10 }}>
        <button style={S.btnSecondary} onClick={onClose} disabled={guardando}>Cancelar</button>
        <button style={S.btnPrimary} onClick={guardar} disabled={guardando}>{guardando ? "Guardando..." : "Guardar arqueo"}</button>
      </div>
    </Modal>
  );
}

function NuevaCajaModal({ onClose, onGuardado }) {
  const [nombre, setNombre] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(null);
  async function guardar() {
    if (!nombre.trim()) return setError("Escribí el nombre.");
    setGuardando(true);
    try {
      await agregarACatalogo("cajas", nombre);
      onGuardado();
    } catch (err) {
      setError(err.message);
      setGuardando(false);
    }
  }
  return (
    <Modal title="Nueva caja" onClose={() => !guardando && onClose()}>
      <div style={S.field}>
        <label style={S.label}>Nombre</label>
        <input style={S.input} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Mercado Pago" autoFocus />
      </div>
      {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}
      <div style={{ display: "flex", gap: 10 }}>
        <button style={S.btnSecondary} onClick={onClose} disabled={guardando}>Cancelar</button>
        <button style={S.btnPrimary} onClick={guardar} disabled={guardando}>{guardando ? "Guardando..." : "Agregar"}</button>
      </div>
    </Modal>
  );
}

function CajaCard({ caja, titusPuso, onArqueo }) {
  const [movs, setMovs] = useState(null); // null = cerrado
  const [error, setError] = useState(null);
  const titus = esCajaTitus(caja);

  function verMovimientos() {
    if (movs) return setMovs(null);
    setMovs("cargando");
    traerMovimientosCaja(caja.id).then(setMovs, (err) => {
      setError(err.message);
      setMovs(null);
    });
  }

  return (
    <Card
      titulo={caja.nombre}
      accion={
        titus ? null : (
          <span style={{ ...F.num, fontSize: 18, color: caja.saldo < 0 ? COLORS.danger : COLORS.text }}>{fmtPlata(caja.saldo)}</span>
        )
      }
    >
      {titus ? (
        <>
          <p style={{ ...F.filaTexto, fontWeight: 800 }}>Titus puso este mes {fmtPlata(titusPuso)}</p>
          <p style={{ ...F.tarjetaSub, marginTop: 4, whiteSpace: "normal" }}>
            No es plata del taller: son gastos que pagó Titus (cuentan como gasto del taller) para que Matías los compense.
          </p>
        </>
      ) : (
        <p style={F.tarjetaSub}>{textoArqueo(caja)}</p>
      )}
      <div style={F.btnFila}>
        {!titus && <button type="button" style={F.btnChico} onClick={onArqueo}>Hacer arqueo</button>}
        <button type="button" style={{ ...F.btnChico, borderColor: COLORS.inputBorder, color: COLORS.textDim }} onClick={verMovimientos}>
          {movs ? "Ocultar movimientos" : "Movimientos"}
        </button>
      </div>
      {error && <p style={{ color: COLORS.danger, fontSize: 13, marginTop: 8 }}>{error}</p>}
      {movs === "cargando" && <p style={{ ...F.tarjetaSub, marginTop: 10 }}>Cargando...</p>}
      {Array.isArray(movs) && (
        <div style={{ marginTop: 10 }}>
          {movs.length === 0 && <p style={F.tarjetaSub}>Sin movimientos.</p>}
          {movs.map((m) => (
            <Fila
              key={m.id}
              texto={`${fmtFechaCorta(m.fecha)} · ${m.texto}`}
              valor={`${m.monto > 0 ? "+" : ""}${fmtPlata(m.monto)}`}
              color={m.monto < 0 ? COLORS.danger : COLORS.green}
            />
          ))}
        </div>
      )}
    </Card>
  );
}

// Saldo y movimientos de cada caja, arqueo, transferencia, retiro de socio,
// saldo inicial y alta de cajas nuevas.
export default function Cajas({ compu, cajas, numeros, onCambio }) {
  const [modal, setModal] = useState(null); // { tipo, caja? }
  const delTaller = cajas.filter((c) => (c.tipo || "normal") === "normal" && !esCajaTitus(c));
  const visibles = cajas.filter((c) => !["cliente", "a_pagar"].includes(c.tipo));
  const cerrar = () => setModal(null);
  const listo = () => {
    setModal(null);
    onCambio();
  };

  return (
    <>
      <Card titulo="Movimientos de plata">
        <div style={{ ...F.btnFila, marginTop: 0 }}>
          <button type="button" style={F.btnChico} onClick={() => setModal({ tipo: "transferencia" })}>Transferencia</button>
          <button type="button" style={F.btnChico} onClick={() => setModal({ tipo: "retiro_socio" })}>Retiro de socio</button>
          <button type="button" style={F.btnChico} onClick={() => setModal({ tipo: "saldo_inicial" })}>Saldo inicial</button>
          <button type="button" style={F.btnChico} onClick={() => setModal({ tipo: "nueva" })}>+ Nueva caja</button>
        </div>
      </Card>
      <div style={{ height: 12 }} />
      <div style={F.grilla(compu, 3)}>
        {visibles.map((c) => (
          <CajaCard key={c.id} caja={c} titusPuso={numeros.titusPuso} onArqueo={() => setModal({ tipo: "arqueo", caja: c })} />
        ))}
      </div>

      {modal && TITULOS[modal.tipo] && <MovimientoModal tipo={modal.tipo} cajas={delTaller} onClose={cerrar} onGuardado={listo} />}
      {modal?.tipo === "arqueo" && <ArqueoModal caja={modal.caja} onClose={cerrar} onGuardado={listo} />}
      {modal?.tipo === "nueva" && <NuevaCajaModal onClose={cerrar} onGuardado={listo} />}
    </>
  );
}
