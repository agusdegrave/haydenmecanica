import { useEffect, useMemo, useState } from "react";
import { S, COLORS, F } from "../../styles";
import {
  archivarCaja,
  borrarCaja,
  cajaUsada,
  crearCaja,
  crearGrupoCaja,
  guardarMovimiento,
  hacerArqueo,
  renombrarCaja,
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
  manual: "Nuevo movimiento manual",
};

// Transferencia, retiro de socio, saldo inicial o movimiento manual (ingreso /
// egreso suelto = movimientos_caja "ajuste" con signo).
export function MovimientoModal({ tipo, cajas, origen = null, onClose, onGuardado }) {
  const [caja, setCaja] = useState(origen || cajas[0]?.id || "");
  const [destino, setDestino] = useState(cajas.find((c) => c.id !== (origen || cajas[0]?.id))?.id || "");
  const [socio, setSocio] = useState("hayden");
  const [sentido, setSentido] = useState("egreso");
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
        monto: tipo === "manual" && sentido === "egreso" ? -monto : monto,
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

  return (
    <Modal title={TITULOS[tipo]} onClose={() => !guardando && onClose()}>
      {tipo === "manual" && (
        <div style={{ ...S.opcionesFila(2), marginBottom: 16 }}>
          <button type="button" style={S.opcion(sentido === "ingreso", COLORS.green)} onClick={() => setSentido("ingreso")}>Ingreso</button>
          <button type="button" style={S.opcion(sentido === "egreso", COLORS.danger)} onClick={() => setSentido("egreso")}>Egreso</button>
        </div>
      )}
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
        <input style={S.input} value={nota} onChange={(e) => setNota(e.target.value)} placeholder={tipo === "manual" ? "Ej: Descontado del alquiler" : ""} />
      </div>
      <Error_ error={error} />
      <Botones onCancelar={onClose} onOk={guardar} textoOk="Guardar" guardando={guardando} />
    </Modal>
  );
}

export function ArqueoModal({ caja, onClose, onGuardado }) {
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
      <Error_ error={error} />
      <Botones onCancelar={onClose} onOk={guardar} textoOk="Guardar arqueo" guardando={guardando} />
    </Modal>
  );
}

// Nueva caja (nombre + grupo) o renombrar una (caja dada).
export function CajaFormModal({ caja = null, grupos, grupoInicial, ordenNuevo, onClose, onGuardado }) {
  const [nombre, setNombre] = useState(caja?.nombre || "");
  const [grupo, setGrupo] = useState(grupoInicial || grupos[0]?.id || "");
  const { guardando, error, setError, correr } = useGuardar(onGuardado);
  function guardar() {
    if (!nombre.trim()) return setError("Escribí el nombre.");
    if (!caja && !grupo) return setError("Elegí el grupo.");
    correr(() => (caja ? renombrarCaja(caja.id, nombre) : crearCaja(nombre, grupo, ordenNuevo(grupo))));
  }
  return (
    <Modal title={caja ? "Renombrar caja" : "Nueva caja"} onClose={() => !guardando && onClose()}>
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

// Menú de una caja: ver movimientos, arqueo, transferir, renombrar, mover a
// otro grupo y archivar / borrar (archivar si tiene movimientos; borrar solo
// si nunca se usó).
export function MenuCajaModal({ caja, grupos, onClose, onAccion, onMover, onListo }) {
  const [paso, setPaso] = useState("menu"); // menu | mover | quitar
  const [usada, setUsada] = useState(null);
  const { guardando, error, setError, correr } = useGuardar(onListo);
  const titus = esCajaTitus(caja);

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
      {!titus && <button style={itemMenu} onClick={() => onAccion("arqueo")}>Hacer arqueo</button>}
      <button style={itemMenu} onClick={() => onAccion("transferir")}>Transferir desde esta caja</button>
      <button style={itemMenu} onClick={() => onAccion("renombrar")}>Renombrar</button>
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
        {!titus && <button style={S.btnPrimary} onClick={onArqueo}>Hacer arqueo</button>}
        <button style={titus ? S.btnPrimary : S.btnSecondary} onClick={onTransferir}>Transferir</button>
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
  { id: "manual", label: "Movimientos manuales" },
  { id: "ajuste", label: "Ajustes por arqueo" },
];

// Todos los movimientos (de todas las cajas), con filtros por caja, tipo y texto.
export function MovimientosModal({ cajas, onClose }) {
  const [movs, setMovs] = useState(null);
  const [error, setError] = useState(null);
  const [caja, setCaja] = useState("");
  const [tipo, setTipo] = useState("");
  const [texto, setTexto] = useState("");
  useEffect(() => {
    traerMovimientos({ limite: 300 }).then(setMovs, (err) => setError(err.message));
  }, []);

  const lista = useMemo(() => {
    const nombre = (id) => cajas.find((c) => c.id === id)?.nombre || "Caja archivada";
    const t = texto.trim().toLowerCase();
    return (movs || [])
      .map((m) => ({
        ...m,
        linea:
          m.tipo === "transferencia"
            ? `${m.texto} ${nombre(m.cajaId)} → ${nombre(m.cajaDestinoId)}`
            : `${m.texto} · ${nombre(m.cajaId)}`,
      }))
      .filter((m) => !caja || m.cajaId === caja || m.cajaDestinoId === caja)
      .filter((m) => !tipo || (m.clase === "movimiento" ? m.tipo === tipo : m.clase === tipo))
      .filter((m) => !t || m.linea.toLowerCase().includes(t))
      // Una transferencia vista desde la caja filtrada: sale (−) o entra (+).
      .map((m) => (m.tipo === "transferencia" && caja ? { ...m, monto: m.cajaDestinoId === caja ? m.monto : -m.monto } : m));
  }, [movs, cajas, caja, tipo, texto]);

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
        />
      ))}
      {movs && <p style={{ ...F.tarjetaSub, marginTop: 10 }}>Últimos 300 de cada clase.</p>}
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
