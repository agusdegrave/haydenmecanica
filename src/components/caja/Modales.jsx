import { useEffect, useMemo, useState } from "react";
import { S, COLORS, F } from "../../styles";
import {
  archivarCaja,
  borrarCaja,
  borrarMovimiento,
  borrarPagoProveedor,
  cajaUsada,
  crearCaja,
  crearGrupoCaja,
  editarCaja,
  editarMovimiento,
  guardarMovimiento,
  hacerArqueo,
  registrarArqueoControl,
  renombrarGrupoCaja,
  textoArqueo,
  textoTitus,
  traerMovimientos,
} from "../../lib/cajas";
import { fmtFechaCorta, hoyISO } from "../../lib/gastos";
import { esCajaTitus, fmtPlata } from "../../lib/finanzas";
import Modal from "../Modal";
import MontoInput from "../MontoInput";
import { Fila } from "../finanzas/Piezas";

// Modales de la pestaña Caja (etapa 14).

const Error_ = ({ error }) => (error ? <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p> : null);

function Botones({ onCancelar, onOk, textoOk, guardando, peligro = false }) {
  return (
    <div style={{ display: "flex", gap: 10 }}>
      <button style={S.btnSecondary} onClick={onCancelar} disabled={guardando}>Cancelar</button>
      <button style={peligro ? S.btnPeligro : S.btnPrimary} onClick={onOk} disabled={guardando}>
        {guardando ? "Guardando..." : textoOk}
      </button>
    </div>
  );
}

// Guarda con "guardando" y error a la vista.
function useGuardar(onGuardado) {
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
  return { guardando, error, setError, correr };
}

const TITULOS = {
  transferencia: "Transferencia entre cajas",
  retiro_socio: "Retiro de socio",
  saldo_inicial: "Saldo inicial",
  manual: "Otro ingreso",
};

// Transferencia, retiro de socio, saldo inicial u "Otro ingreso" (ingreso
// suelto = movimientos_caja "ajuste" positivo; los egresos sueltos ahora se
// cargan como gasto general). embebido: sin su propio Modal (va dentro de
// "Nuevo movimiento").
export function MovimientoModal({ tipo, cajas, origen = null, embebido = false, onClose, onGuardado }) {
  const [caja, setCaja] = useState(origen || cajas[0]?.id || "");
  const [destino, setDestino] = useState(cajas.find((c) => c.id !== (origen || cajas[0]?.id))?.id || "");
  const [socio, setSocio] = useState("hayden");
  const [monto, setMonto] = useState(null);
  const [fecha, setFecha] = useState(hoyISO());
  const [nota, setNota] = useState("");
  const { guardando, error, setError, correr } = useGuardar(onGuardado);

  function guardar() {
    if (!caja) return setError("Elegí la caja.");
    if (!monto || monto <= 0) return setError("Cargá el monto.");
    if (tipo === "transferencia" && (!destino || destino === caja)) return setError("Elegí otra caja de destino.");
    if (tipo === "manual" && !nota.trim()) return setError("Escribí de qué es el movimiento.");
    correr(() =>
      guardarMovimiento({
        tipo: tipo === "manual" ? "ajuste" : tipo,
        caja_id: caja,
        caja_destino_id: tipo === "transferencia" ? destino : null,
        socio: tipo === "retiro_socio" ? socio : null,
        monto,
        fecha,
        nota: nota.trim() || null,
      })
    );
  }

  const selectCaja = (valor, set) => (
    <select style={S.select} value={valor} onChange={(e) => set(e.target.value)}>
      {cajas.map((c) => (
        <option key={c.id} value={c.id}>{c.nombre}</option>
      ))}
    </select>
  );

  const contenido = (
    <>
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
        <label style={S.label}>{tipo === "manual" ? "De qué es *" : "Nota (opcional)"}</label>
        <input style={S.input} value={nota} onChange={(e) => setNota(e.target.value)} placeholder={tipo === "manual" ? "Ej: Venta de chatarra" : ""} />
      </div>
      <Error_ error={error} />
      <Botones onCancelar={onClose} onOk={guardar} textoOk="Guardar" guardando={guardando} />
    </>
  );
  if (embebido) return contenido;
  return (
    <Modal title={TITULOS[tipo]} onClose={() => !guardando && onClose()}>
      {contenido}
    </Modal>
  );
}

// Arqueo de cualquier caja (etapa 18):
// - Caja real: se cuenta la plata; si no coincide, se ajusta el saldo.
// - Titus: igual, pero la cuenta puede dar a favor del taller o de Titus.
// - De control (caja.control: "nos_deben" | "a_pagar"): no hay plata para
//   contar. Se compara lo que dice la app con la cuenta real y se anota la
//   diferencia, sin ajustar nada (se corrige en cada auto o proveedor).
//   caja.detalle: [{ texto, monto }] para repasar renglón por renglón.
// Etapa 20: si no coincide, es obligatorio explicar por qué y el arqueo queda
// pendiente de aprobación (el saldo se ajusta recién cuando lo aprueban).
const TEXTO_CONTROL = {
  nos_deben: {
    app: "La app dice que nos deben",
    pregunta: "¿Cuánto nos deben de verdad?",
    revisar: "Quedó pendiente de aprobación. No ajusta nada: revisá los cobros de cada auto y corregí el que no coincida.",
  },
  a_pagar: {
    app: "La app dice que debemos",
    pregunta: "¿Cuánto debemos de verdad?",
    revisar: "Quedó pendiente de aprobación. No ajusta nada: revisá las compras a pagar y los pagos de cada proveedor.",
  },
};

export function ArqueoModal({ caja, onClose, onGuardado }) {
  const [contado, setContado] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState(null);
  const control = caja.control ? TEXTO_CONTROL[caja.control] : null;
  const titus = !control && esCajaTitus(caja);
  // Titus: a favor del taller (+) o a compensarle a Titus (−).
  const [aFavor, setAFavor] = useState(Number(caja.saldo) >= 0);
  const [motivo, setMotivo] = useState("");
  // Diferencia a la vista mientras se escribe (contado − lo que dice la app).
  const saldoApp = control ? Math.abs(Number(caja.saldo)) : Number(caja.saldo);
  const contadoFinal = contado === null ? null : titus && !aFavor ? -contado : contado;
  const diferencia = contadoFinal === null ? null : contadoFinal - saldoApp;

  async function guardar() {
    if (contado === null) return setError(control ? "Escribí el monto." : "Escribí cuánto contaste.");
    if (diferencia !== 0 && !motivo.trim()) return setError("Explicá por qué hay diferencia.");
    setGuardando(true);
    setError(null);
    try {
      if (control) {
        setResultado(
          await registrarArqueoControl({
            cajaId: caja.control === "nos_deben" ? null : caja.id,
            cuenta: caja.control === "nos_deben" ? "nos_deben" : null,
            contado,
            saldoApp,
            motivo: motivo.trim(),
          })
        );
      } else {
        setResultado(await hacerArqueo(caja.id, contadoFinal, motivo.trim()));
      }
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
            {control
              ? control.revisar
              : "Quedó pendiente de aprobación. El saldo de la caja se ajusta recién cuando lo aprueben."}
          </p>
        )}
        <button style={{ ...S.btnPrimary, marginTop: 16 }} onClick={onGuardado}>Listo</button>
      </Modal>
    );
  }

  return (
    <Modal title={`Arqueo de ${caja.nombre}`} onClose={() => !guardando && onClose()}>
      <p style={{ ...S.rowSub, marginBottom: 12, whiteSpace: "normal" }}>
        {control
          ? `${control.app} ${fmtPlata(Math.abs(Number(caja.saldo)))}`
          : titus
            ? `La app dice ${fmtPlata(caja.saldo)} · ${textoTitus(caja.saldo)}`
            : `La app dice ${fmtPlata(caja.saldo)}`}
      </p>
      {control && caja.detalle?.length > 0 && (
        <div style={{ maxHeight: 190, overflowY: "auto", border: `1px solid ${COLORS.cardBorder}`, borderRadius: 12, padding: "2px 12px", marginBottom: 14 }}>
          {caja.detalle.map((d, i) => (
            <div key={i} style={{ display: "flex", gap: 10, padding: "8px 0", borderTop: i ? `1px solid ${COLORS.cardBorder}` : "none", fontSize: 13.5 }}>
              <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.texto}</span>
              <span style={{ ...F.num, fontWeight: 800, flexShrink: 0 }}>{fmtPlata(d.monto)}</span>
            </div>
          ))}
        </div>
      )}
      {titus && (
        <div style={{ ...S.tabs, marginBottom: 14 }}>
          <button type="button" style={S.tab(aFavor)} onClick={() => setAFavor(true)}>A favor del taller</button>
          <button type="button" style={S.tab(!aFavor)} onClick={() => setAFavor(false)}>A favor de Titus</button>
        </div>
      )}
      <div style={S.field}>
        <label style={S.label}>{control ? control.pregunta : titus ? "¿Cuánto da la cuenta con Titus?" : "¿Cuánto contaste?"}</label>
        <MontoInput value={contado} onChange={setContado} placeholder="Monto" autoFocus />
      </div>
      {diferencia !== null && (
        <p style={{ fontSize: 15, fontWeight: 800, color: diferencia === 0 ? COLORS.green : COLORS.amber, margin: "-6px 0 14px" }}>
          {diferencia === 0 ? "✓ Coincide con la app" : `Diferencia ${diferencia > 0 ? "+" : ""}${fmtPlata(diferencia)}`}
        </p>
      )}
      {diferencia !== null && diferencia !== 0 && (
        <div style={S.field}>
          <label style={S.label}>¿Por qué hay diferencia? *</label>
          <textarea
            style={{ ...S.textarea, minHeight: 70 }}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej: se pagó la nafta en efectivo y no se cargó"
          />
          <p style={{ ...S.rowMeta, whiteSpace: "normal", marginTop: 6 }}>
            Queda pendiente de aprobación{control ? "." : ": el saldo se ajusta cuando lo aprueben."}
          </p>
        </div>
      )}
      <Error_ error={error} />
      <Botones onCancelar={onClose} onOk={guardar} textoOk="Guardar arqueo" guardando={guardando} />
    </Modal>
  );
}

// Nueva caja (nombre, grupo, si es efectivo) o editar una (caja dada).
export function CajaFormModal({ caja = null, grupos, grupoInicial, ordenNuevo, onClose, onGuardado }) {
  const [nombre, setNombre] = useState(caja?.nombre || "");
  const [grupo, setGrupo] = useState(grupoInicial || grupos[0]?.id || "");
  const [esEfectivo, setEsEfectivo] = useState(Boolean(caja?.es_efectivo));
  const { guardando, error, setError, correr } = useGuardar(onGuardado);
  function guardar() {
    if (!nombre.trim()) return setError("Escribí el nombre.");
    if (!caja && !grupo) return setError("Elegí el grupo.");
    correr(() => (caja ? editarCaja(caja.id, nombre, esEfectivo) : crearCaja(nombre, grupo, ordenNuevo(grupo), esEfectivo)));
  }
  return (
    <Modal title={caja ? "Editar caja" : "Nueva caja"} onClose={() => !guardando && onClose()}>
      <div style={S.field}>
        <label style={S.label}>Nombre</label>
        <input style={S.input} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Mercado Pago" autoFocus />
      </div>
      {!caja && (
        <div style={S.field}>
          <label style={S.label}>Grupo</label>
          <select style={S.select} value={grupo} onChange={(e) => setGrupo(e.target.value)}>
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>{g.nombre}</option>
            ))}
          </select>
        </div>
      )}
      <label style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, marginBottom: 16, fontSize: 14, fontWeight: 700, color: COLORS.text, cursor: "pointer" }}>
        <input
          type="checkbox"
          checked={esEfectivo}
          onChange={(e) => setEsEfectivo(e.target.checked)}
          style={{ width: 24, height: 24, margin: 0, flexShrink: 0, accentColor: COLORS.accent }}
        />
        Es efectivo, no pide comprobante
      </label>
      <Error_ error={error} />
      <Botones onCancelar={onClose} onOk={guardar} textoOk={caja ? "Guardar" : "Crear caja"} guardando={guardando} />
    </Modal>
  );
}

// Nuevo grupo o renombrar uno.
export function GrupoFormModal({ grupo = null, ordenNuevo, onClose, onGuardado }) {
  const [nombre, setNombre] = useState(grupo?.nombre || "");
  const { guardando, error, setError, correr } = useGuardar(onGuardado);
  function guardar() {
    if (!nombre.trim()) return setError("Escribí el nombre.");
    correr(() => (grupo ? renombrarGrupoCaja(grupo.id, nombre) : crearGrupoCaja(nombre, ordenNuevo)));
  }
  return (
    <Modal title={grupo ? "Renombrar grupo" : "Nuevo grupo"} onClose={() => !guardando && onClose()}>
      <div style={S.field}>
        <label style={S.label}>Nombre</label>
        <input style={S.input} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej: Bancos" autoFocus />
      </div>
      <Error_ error={error} />
      <Botones onCancelar={onClose} onOk={guardar} textoOk={grupo ? "Guardar" : "Crear grupo"} guardando={guardando} />
    </Modal>
  );
}

const itemMenu = {
  ...S.btnSecondary,
  textAlign: "left",
  marginBottom: 8,
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
};

// Menú de una caja: ver movimientos, arqueo, transferir, editar, mover a
// otro grupo y archivar / borrar (archivar si tiene movimientos; borrar solo
// si nunca se usó).
export function MenuCajaModal({ caja, grupos, onClose, onAccion, onMover, onListo }) {
  const [paso, setPaso] = useState("menu"); // menu | mover | quitar
  const [usada, setUsada] = useState(null);
  const { guardando, error, setError, correr } = useGuardar(onListo);

  function pedirQuitar() {
    setPaso("quitar");
    setUsada(null);
    cajaUsada(caja.id).then(setUsada, (err) => setError(err.message));
  }

  if (paso === "mover") {
    return (
      <Modal title={`Mover ${caja.nombre} a…`} onClose={onClose}>
        {grupos.map((g) => (
          <button
            key={g.id}
            style={{ ...itemMenu, borderColor: g.id === caja.grupoVisto ? COLORS.accent : undefined }}
            onClick={() => onMover(g.id)}
            disabled={g.id === caja.grupoVisto}
          >
            <span>{g.nombre}</span>
            {g.id === caja.grupoVisto && <span style={{ color: COLORS.accent, fontSize: 13 }}>Está acá</span>}
          </button>
        ))}
        <button style={{ ...S.btnSecondary, marginTop: 4 }} onClick={() => setPaso("menu")}>Volver</button>
      </Modal>
    );
  }

  if (paso === "quitar") {
    return (
      <Modal title={caja.nombre} onClose={() => !guardando && onClose()}>
        {usada === null && !error && <p style={S.rowSub}>Revisando si tiene movimientos...</p>}
        {usada === true && (
          <p style={{ ...S.rowTitle, whiteSpace: "normal", marginBottom: 14 }}>
            Tiene movimientos: no se puede borrar. ¿Archivarla? Deja de verse en la Caja y en los formularios
            {caja.saldo !== 0 ? `, y su saldo de ${fmtPlata(caja.saldo)} deja de sumar` : ""}.
          </p>
        )}
        {usada === false && (
          <p style={{ ...S.rowTitle, whiteSpace: "normal", marginBottom: 14 }}>Nunca se usó. ¿Borrarla?</p>
        )}
        <Error_ error={error} />
        {usada !== null && (
          <Botones
            onCancelar={() => setPaso("menu")}
            onOk={() => correr(() => (usada ? archivarCaja(caja.id) : borrarCaja(caja.id)))}
            textoOk={usada ? "Archivar" : "Borrar"}
            guardando={guardando}
            peligro
          />
        )}
      </Modal>
    );
  }

  return (
    <Modal title={caja.nombre} onClose={onClose}>
      <button style={itemMenu} onClick={() => onAccion("detalle")}>Ver movimientos</button>
      <button style={itemMenu} onClick={() => onAccion("arqueo")}>Hacer arqueo</button>
      <button style={itemMenu} onClick={() => onAccion("transferir")}>Transferir desde esta caja</button>
      <button style={itemMenu} onClick={() => onAccion("editar")}>Editar</button>
      <button style={itemMenu} onClick={() => setPaso("mover")}>
        <span>Mover a…</span>
        <span style={{ color: COLORS.textFaint }}>›</span>
      </button>
      {(caja.tipo || "normal") === "normal" && (
        <button style={{ ...itemMenu, color: COLORS.danger }} onClick={pedirQuitar}>Archivar o borrar</button>
      )}
      <button style={{ ...S.btnSecondary, marginTop: 4 }} onClick={onClose}>Cerrar</button>
    </Modal>
  );
}

const colorMonto = (m) => (m < 0 ? COLORS.danger : COLORS.green);
const conSigno = (m) => `${m > 0 ? "+" : ""}${fmtPlata(m)}`;

// Detalle de una caja: saldo, último arqueo, "Hacer arqueo" / "Transferir" y
// sus movimientos (cobros, gastos, transferencias, ajustes...).
export function DetalleCajaModal({ caja, onClose, onArqueo, onTransferir }) {
  const [movs, setMovs] = useState(null);
  const [error, setError] = useState(null);
  const titus = esCajaTitus(caja);
  useEffect(() => {
    traerMovimientos({ cajaId: caja.id, limite: 80 }).then(setMovs, (err) => setError(err.message));
  }, [caja.id]);

  return (
    <Modal title={caja.nombre} onClose={onClose}>
      <p style={{ ...F.tarjetaValor(caja.saldo < 0 ? COLORS.danger : COLORS.text), margin: "0 0 4px" }}>{fmtPlata(caja.saldo)}</p>
      <p style={{ ...F.tarjetaSub, marginBottom: 12, whiteSpace: "normal" }}>
        {titus ? textoTitus(caja.saldo) : textoArqueo(caja)}
      </p>
      <div style={{ display: "flex", gap: 10, marginBottom: 14 }}>
        <button style={S.btnPrimary} onClick={onArqueo}>Hacer arqueo</button>
        <button style={S.btnSecondary} onClick={onTransferir}>Transferir</button>
      </div>
      <p style={S.sectionTitle}>Movimientos</p>
      {error && <p style={{ color: COLORS.danger, fontSize: 13 }}>{error}</p>}
      {!movs && !error && <p style={F.tarjetaSub}>Cargando...</p>}
      {movs?.length === 0 && <p style={F.tarjetaSub}>Sin movimientos.</p>}
      {movs?.map((m) => (
        <Fila key={m.id} texto={`${fmtFechaCorta(m.fecha)} · ${m.texto}`} valor={conSigno(m.monto)} color={colorMonto(m.monto)} />
      ))}
      <button style={{ ...S.btnSecondary, marginTop: 14 }} onClick={onClose}>Cerrar</button>
    </Modal>
  );
}

const FILTROS_TIPO = [
  { id: "", label: "Todos los tipos" },
  { id: "cobro", label: "Cobros" },
  { id: "gasto", label: "Gastos" },
  { id: "proveedor", label: "Pagos a proveedores" },
  { id: "transferencia", label: "Transferencias" },
  { id: "retiro_socio", label: "Retiros de socio" },
  { id: "saldo_inicial", label: "Saldos iniciales" },
  { id: "manual", label: "Otros ingresos / egresos" },
  { id: "ajuste", label: "Ajustes por arqueo" },
];

// Todo lo que entra y sale (gastos, cobros, pagos a proveedores,
// transferencias, retiros, saldos iniciales, ajustes), de todas las cajas, con
// filtros por caja, tipo, auto y texto. Tocar uno lo abre (onTocar) para
// editarlo o borrarlo. version: al cambiar, se vuelve a traer la lista.
export function MovimientosModal({ cajas, version = 0, onTocar, onClose }) {
  const [movs, setMovs] = useState(null);
  const [error, setError] = useState(null);
  const [caja, setCaja] = useState("");
  const [tipo, setTipo] = useState("");
  const [auto, setAuto] = useState("");
  const [texto, setTexto] = useState("");
  useEffect(() => {
    traerMovimientos({ limite: 300 }).then(setMovs, (err) => setError(err.message));
  }, [version]);

  // Autos que aparecen en la lista (para el filtro).
  const autos = useMemo(() => {
    const m = new Map();
    for (const x of movs || []) if (x.auto?.id && !m.has(x.auto.id)) m.set(x.auto.id, x.auto);
    return [...m.values()].sort((a, b) => (a.patente || "").localeCompare(b.patente || ""));
  }, [movs]);

  const lista = useMemo(() => {
    const nombre = (id) => cajas.find((c) => c.id === id)?.nombre || "Caja archivada";
    const t = texto.trim().toLowerCase();
    return (movs || [])
      .map((m) => ({
        ...m,
        linea:
          m.tipo === "transferencia"
            ? `${m.texto} ${nombre(m.cajaId)} → ${nombre(m.cajaDestinoId)}`
            : m.cajaIds
              ? `${m.texto}${m.cajaIds.length ? ` · ${m.cajaIds.map(nombre).join(" + ")}` : ""}`
              : `${m.texto} · ${nombre(m.cajaId)}`,
      }))
      .filter((m) => !caja || m.cajaId === caja || m.cajaDestinoId === caja || m.cajaIds?.includes(caja))
      .filter((m) => !auto || m.auto?.id === auto)
      .filter((m) => !tipo || (m.clase === "movimiento" ? m.tipo === tipo : m.clase === tipo))
      .filter((m) => !t || m.linea.toLowerCase().includes(t))
      // Una transferencia vista desde la caja filtrada: sale (−) o entra (+).
      .map((m) => (m.tipo === "transferencia" && caja ? { ...m, monto: m.cajaDestinoId === caja ? m.monto : -m.monto } : m));
  }, [movs, cajas, caja, tipo, auto, texto]);

  return (
    <Modal title="Movimientos" onClose={onClose}>
      <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
        <select style={{ ...S.select, flex: 1, minWidth: 0 }} value={caja} onChange={(e) => setCaja(e.target.value)}>
          <option value="">Todas las cajas</option>
          {cajas.map((c) => (
            <option key={c.id} value={c.id}>{c.nombre}</option>
          ))}
        </select>
        <select style={{ ...S.select, flex: 1, minWidth: 0 }} value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {FILTROS_TIPO.map((f) => (
            <option key={f.id} value={f.id}>{f.label}</option>
          ))}
        </select>
      </div>
      {autos.length > 0 && (
        <select style={{ ...S.select, marginBottom: 8 }} value={auto} onChange={(e) => setAuto(e.target.value)}>
          <option value="">Todos los autos</option>
          {autos.map((a) => (
            <option key={a.id} value={a.id}>{[a.patente?.toUpperCase(), a.marca, a.modelo].filter(Boolean).join(" · ")}</option>
          ))}
        </select>
      )}
      <input style={{ ...S.input, marginBottom: 12 }} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar (patente, concepto, nota...)" />
      {error && <p style={{ color: COLORS.danger, fontSize: 13 }}>{error}</p>}
      {!movs && !error && <p style={F.tarjetaSub}>Cargando...</p>}
      {movs && lista.length === 0 && <p style={F.tarjetaSub}>No hay movimientos con esos filtros.</p>}
      {lista.map((m) => (
        <Fila
          key={m.id}
          texto={`${fmtFechaCorta(m.fecha)} · ${m.linea}`}
          valor={m.tipo === "transferencia" && !caja ? fmtPlata(m.monto) : conSigno(m.monto)}
          color={m.tipo === "transferencia" && !caja ? COLORS.textDim : colorMonto(m.monto)}
          onClick={onTocar ? () => onTocar(m) : undefined}
        />
      ))}
      {movs && <p style={{ ...F.tarjetaSub, marginTop: 10 }}>Últimos 300. Tocá uno para editarlo o borrarlo.</p>}
      <button style={{ ...S.btnSecondary, marginTop: 14 }} onClick={onClose}>Cerrar</button>
    </Modal>
  );
}

// "Hacer arqueo" desde el menú: primero de qué caja.
export function ElegirCajaModal({ titulo, cajas, onElegir, onClose }) {
  return (
    <Modal title={titulo} onClose={onClose}>
      {cajas.map((c) => (
        <button key={c.id} style={itemMenu} onClick={() => onElegir(c)}>
          <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.nombre}</span>
          <span style={{ ...F.num, color: c.saldo < 0 ? COLORS.danger : COLORS.textDim, fontSize: 14 }}>{fmtPlata(c.saldo)}</span>
        </button>
      ))}
      <button style={{ ...S.btnSecondary, marginTop: 4 }} onClick={onClose}>Cancelar</button>
    </Modal>
  );
}

const NOMBRE_MOV = {
  transferencia: "Transferencia",
  retiro_socio: "Retiro de socio",
  saldo_inicial: "Saldo inicial",
  manual: "Ingreso / egreso",
};

// Editar o borrar un movimiento de caja (transferencia, retiro, saldo inicial,
// ingreso / egreso suelto): monto, fecha y nota. Un ajuste por arqueo y un
// pago a proveedor solo se pueden borrar.
export function EditarMovimientoModal({ mov, onClose, onGuardado }) {
  const m = mov.raw;
  const esProveedor = mov.clase === "proveedor";
  const soloBorrar = esProveedor || mov.tipo === "ajuste";
  const [monto, setMonto] = useState(Math.abs(Number(m.monto)));
  const [fecha, setFecha] = useState(m.fecha);
  const [nota, setNota] = useState(m.nota || "");
  const [confirmar, setConfirmar] = useState(false);
  const { guardando, error, setError, correr } = useGuardar(onGuardado);

  function guardar() {
    if (!monto || monto <= 0) return setError("Cargá el monto.");
    if (mov.tipo === "manual" && !nota.trim()) return setError("Escribí de qué es el movimiento.");
    const signo = Number(m.monto) < 0 ? -1 : 1;
    correr(() => editarMovimiento(m.id, { monto: signo * monto, fecha, nota: nota.trim() || null }));
  }
  const borrar = () => correr(() => (esProveedor ? borrarPagoProveedor(m.id) : borrarMovimiento(m.id)));

  const titulo = esProveedor ? mov.texto : mov.tipo === "ajuste" ? "Ajuste por arqueo" : NOMBRE_MOV[mov.tipo] || "Movimiento";
  return (
    <Modal title={titulo} onClose={() => !guardando && onClose()}>
      {soloBorrar ? (
        <p style={{ ...S.rowSub, whiteSpace: "normal", marginBottom: 14 }}>
          {fmtFechaCorta(m.fecha)} · {fmtPlata(Math.abs(Number(m.monto)))}.{" "}
          {esProveedor ? "Si lo borrás, vuelve a la deuda con el proveedor." : "Se generó al hacer un arqueo: no se edita."}
        </p>
      ) : (
        <>
          <div style={S.field}>
            <label style={S.label}>Monto</label>
            <MontoInput value={monto} onChange={setMonto} placeholder="Monto" />
          </div>
          <div style={S.field}>
            <label style={S.label}>Fecha</label>
            <input style={S.inputFecha} type="date" value={fecha} onChange={(e) => setFecha(e.target.value || fecha)} />
          </div>
          <div style={S.field}>
            <label style={S.label}>{mov.tipo === "manual" ? "De qué es *" : "Nota (opcional)"}</label>
            <input style={S.input} value={nota} onChange={(e) => setNota(e.target.value)} />
          </div>
        </>
      )}
      <Error_ error={error} />
      {confirmar ? (
        <>
          <p style={{ ...S.rowTitle, whiteSpace: "normal", marginBottom: 12 }}>¿Borrar este movimiento? Cambia el saldo de la caja.</p>
          <Botones onCancelar={() => setConfirmar(false)} onOk={borrar} textoOk="Borrar" guardando={guardando} peligro />
        </>
      ) : (
        <>
          {!soloBorrar && <Botones onCancelar={onClose} onOk={guardar} textoOk="Guardar" guardando={guardando} />}
          {!(mov.tipo === "ajuste") && (
            <button style={{ ...S.btnSecondary, marginTop: 10, color: COLORS.danger }} onClick={() => setConfirmar(true)} disabled={guardando}>
              Borrar
            </button>
          )}
          {soloBorrar && (
            <button style={{ ...S.btnSecondary, marginTop: 10 }} onClick={onClose}>Cerrar</button>
          )}
        </>
      )}
    </Modal>
  );
}
