import { useCallback, useEffect, useMemo, useState } from "react";
import { S, COLORS, F } from "../styles";
import Header from "../components/Header";
import Modal from "../components/Modal";
import ComprobanteCobro from "../components/ComprobanteCobro";
import MontoInput from "../components/MontoInput";
import CobroModal from "../components/CobroModal";
import GastoModal from "../components/GastoModal";
import NuevoMovimientoModal from "../components/caja/NuevoMovimiento";
import GruposCajas from "../components/caja/GruposCajas";
import Herramientas, { BotonMenuCaja, MenuCajaCelu, PestanasCaja } from "../components/caja/Herramientas";
import Arqueos, { ArqueoDetalleModal, ArqueosLista } from "../components/caja/Arqueos";
import {
  ArqueoModal,
  CajaFormModal,
  DetalleCajaModal,
  EditarMovimientoModal,
  ElegirCajaModal,
  GrupoFormModal,
  MenuCajaModal,
  MovimientoModal,
  MovimientosModal,
} from "../components/caja/Modales";
import { Card } from "../components/finanzas/Piezas";
import { useEsCompu } from "../lib/useEsCompu";
import { useCatalogo } from "../lib/catalogos";
import {
  borrarCobro,
  borrarGrupoCaja,
  editarCobro,
  ordenarCajas,
  ordenarGrupos,
  pagarProveedor,
  puedeAprobarArqueos,
  traerArqueos,
  traerCobros,
  traerDeudasProveedores,
  traerGruposCaja,
  traerPorCobrar,
  traerSaldosCajas,
} from "../lib/cajas";
import { esCajaTitus, fmtPlata } from "../lib/finanzas";
import { fmtFechaCorta, hoyISO, traerGasto } from "../lib/gastos";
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

// Editar un cobro (comprobante, caja, monto, fecha) o borrarlo con
// confirmación. onFoto: se guardó la foto (el modal sigue abierto).
function EditarCobroModal({ cobro, cajas, onFoto, onClose, onGuardado }) {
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

function Resumen({ label, valor, color }) {
  return (
    <div style={{ ...F.card, padding: 12, minWidth: 0 }}>
      <p style={F.tarjetaLabel}>{label}</p>
      <p style={{ ...F.tarjetaValor(color), fontSize: 20, margin: "4px 0 0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{valor}</p>
    </div>
  );
}

const esReal = (c) => (c.tipo || "normal") === "normal";
const esDiferidos = (g) => g.nombre.trim().toLowerCase() === "diferidos";

// Pestaña Caja (etapa 14, como la Caja de Titus): arriba "Tenemos · Nos deben ·
// Debemos", pestañas Caja | Arqueos, barra de herramientas, las cajas en
// grupos (Disponible / Diferidos / los que se creen) y debajo Nos deben,
// Debemos y los cobros editables.
export default function Caja({ onAbrirAuto }) {
  const compu = useEsCompu();
  const hoy = useNow();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("caja");
  const [buscar, setBuscar] = useState("");
  // { tipo: "cobro" | "pagar" | "editarCobro" | "mov" | "arqueo" | "detalle" |
  //   "menu" | "caja" | "grupo" | "menuGrupo" | "movimientos", ... }
  const [modal, setModal] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [exito, setExito] = useState(null);
  // Editor abierto ENCIMA de la lista de Movimientos (gasto, cobro o
  // movimiento de caja); al guardar se refresca la lista (version).
  const [sub, setSub] = useState(null);
  const [version, setVersion] = useState(0);
  useCatalogo("cajas");

  const cargar = useCallback(() => {
    Promise.all([traerSaldosCajas(), traerPorCobrar(), traerDeudasProveedores(), traerCobros(), traerGruposCaja(), traerArqueos()]).then(
      ([cajas, porCobrar, deudas, cobros, grupos, arqueos]) => {
        setDatos({ cajas, porCobrar, deudas, cobros, grupos, arqueos });
        setError(null);
      },
      (err) => setError(err.message)
    );
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Aprobar arqueos (etapa 20): solo quien lo tiene marcado en su perfil.
  const [puedeAprobar, setPuedeAprobar] = useState(false);
  useEffect(() => {
    let vivo = true;
    puedeAprobarArqueos().then((p) => vivo && setPuedeAprobar(p));
    return () => {
      vivo = false;
    };
  }, []);

  const refrescarMovimientos = () => {
    setVersion((v) => v + 1);
    cargar();
  };
  const subListo = () => {
    setSub(null);
    refrescarMovimientos();
  };

  // Tocar un renglón de Movimientos: abre su editor.
  function tocarMovimiento(m) {
    if (m.clase === "gasto") {
      traerGasto(m.gastoId).then((g) => setSub({ tipo: "gasto", gasto: g }), (err) => setAviso(err.message));
    } else if (m.clase === "cobro") {
      setSub({ tipo: "cobro", cobro: m.raw });
    } else {
      setSub({ tipo: "mov", mov: m });
    }
  }

  const listo = () => {
    setModal(null);
    cargar();
  };
  const cerrar = () => setModal(null);

  const nosDeben = (datos?.porCobrar || []).reduce((a, x) => a + x.falta, 0);
  const debemos = (datos?.deudas || []).reduce((a, x) => a + x.deuda, 0);

  // Grupos con sus tarjetas. "Pagó el cliente" no se muestra. Las cajas sin
  // grupo (p. ej. creadas desde un gasto) van al primer grupo. En Diferidos
  // van además "Nos deben (clientes)" (calculada) y "A pagar" con lo que se
  // debe a proveedores (en negativo).
  const grupos = useMemo(() => {
    if (!datos) return [];
    const lista = datos.grupos.map((g) => ({ ...g, cards: [] }));
    if (lista.length === 0) return [];
    const porId = new Map(lista.map((g) => [g.id, g]));
    const diferidos =
      lista.find((g) => datos.cajas.some((c) => c.tipo === "a_pagar" && c.grupo_id === g.id)) || lista.find(esDiferidos) || lista[lista.length - 1];
    diferidos.cards.push({
      id: "nos-deben",
      nombre: "Nos deben (clientes)",
      valor: nosDeben,
      sub: `${datos.porCobrar.length} ${datos.porCobrar.length === 1 ? "auto" : "autos"}`,
      virtual: true,
      ir: "nos-deben",
    });
    for (const c of datos.cajas) {
      if (c.tipo === "cliente") continue;
      const g = porId.get(c.grupo_id) || lista[0];
      const card = { id: c.id, nombre: c.nombre, valor: c.saldo, caja: c, grupoId: g.id };
      if (c.tipo === "a_pagar") {
        card.valor = -debemos;
        card.sub = "Lo que debemos a proveedores";
      } else if (esCajaTitus(c)) {
        card.sub = c.saldo > 0 ? "A favor del taller" : c.saldo < 0 ? "A compensarle a Titus" : "Sin pendientes";
      }
      g.cards.push(card);
    }
    return lista;
  }, [datos, nosDeben, debemos]);

  const t = buscar.trim().toLowerCase();
  const gruposVistos = t
    ? grupos.map((g) => ({ ...g, cards: g.cards.filter((c) => c.nombre.toLowerCase().includes(t)) })).filter((g) => g.cards.length > 0)
    : grupos;
  const encontradas = gruposVistos.reduce((a, g) => a + g.cards.length, 0);

  const grupoDiferidosId = grupos.find((g) => g.cards.some((c) => c.id === "nos-deben"))?.id;
  const tenemos = grupos.filter((g) => g.id !== grupoDiferidosId).reduce((a, g) => a + g.cards.reduce((x, c) => x + c.valor, 0), 0);

  const cajasReales = (datos?.cajas || []).filter(esReal);
  // Arqueo en todas las cajas (etapa 18). "Nos deben" y "A pagar" no tienen
  // plata para contar: su arqueo es de control (compara y anota, sin ajustar).
  const arqueoNosDeben = {
    id: "nos-deben",
    nombre: "Nos deben (clientes)",
    saldo: nosDeben,
    control: "nos_deben",
    detalle: (datos?.porCobrar || []).map((a) => ({ texto: `${a.patente?.toUpperCase() || "S/P"} · ${a.cliente_nombre || "Sin titular"}`, monto: a.falta })),
  };
  const conControl = (c) =>
    c.tipo === "a_pagar"
      ? { ...c, saldo: -debemos, control: "a_pagar", detalle: (datos?.deudas || []).map((d) => ({ texto: d.nombre, monto: d.deuda })) }
      : c;
  const cuentasArqueo = [
    ...cajasReales,
    ...(datos?.cajas || []).filter((c) => esCajaTitus(c) || c.tipo === "a_pagar").map(conControl),
    arqueoNosDeben,
  ];
  // Transferencias y movimientos manuales también con Titus (compensaciones).
  const cajasMov = (datos?.cajas || []).filter((c) => esReal(c) || esCajaTitus(c));
  // Globito de Arqueos: los que esperan aprobación.
  const arqueosPendientes = (datos?.arqueos || []).filter((a) => a.estado === "pendiente").length;
  const abrirArqueo = (arqueo) => setModal({ tipo: "arqueoDetalle", arqueo });
  function verArqueos() {
    if (compu) setTab("arqueos");
    else setModal({ tipo: "arqueos" });
  }

  // ── Arrastrar / mover ────────────────────────────────────────────────────
  const soltar = useCallback(
    (cajaId, grupoDestino, antesDe) => {
      if (!grupoDestino) return;
      const ids = (gid) => grupos.find((g) => g.id === gid)?.cards.filter((c) => !c.virtual).map((c) => c.id) || [];
      const origen = grupos.find((g) => g.cards.some((c) => c.id === cajaId))?.id;
      if (!origen) return;
      const porGrupo = { [origen]: ids(origen).filter((id) => id !== cajaId) };
      const destino = (porGrupo[grupoDestino] ?? ids(grupoDestino)).filter((id) => id !== cajaId);
      const pos = antesDe ? destino.indexOf(antesDe) : -1;
      destino.splice(pos < 0 ? destino.length : pos, 0, cajaId);
      porGrupo[grupoDestino] = destino;
      // Al instante en pantalla; después a la base.
      setDatos((d) => ({
        ...d,
        cajas: d.cajas
          .map((c) => {
            for (const [gid, lista] of Object.entries(porGrupo)) {
              const i = lista.indexOf(c.id);
              if (i >= 0) return { ...c, grupo_id: gid, orden: i + 1 };
            }
            return c;
          })
          .sort((a, b) => a.orden - b.orden),
      }));
      ordenarCajas(porGrupo).then(cargar, (err) => {
        setAviso(`No se pudo mover: ${err.message}`);
        cargar();
      });
    },
    [grupos, cargar]
  );

  function moverA(caja, grupoId) {
    setModal(null);
    soltar(caja.id, grupoId, null);
  }

  function moverGrupo(grupo, delta) {
    const ids = datos.grupos.map((g) => g.id);
    const i = ids.indexOf(grupo.id);
    const j = i + delta;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setModal(null);
    ordenarGrupos(ids).then(cargar, (err) => setAviso(err.message));
  }

  function borrarGrupo(grupo) {
    setModal(null);
    borrarGrupoCaja(grupo.id).then(cargar, (err) => setAviso(err.message));
  }

  const ordenNuevo = (grupoId) => (grupos.find((g) => g.id === grupoId)?.cards.filter((c) => !c.virtual).length || 0) + 1;

  function abrirTarjeta(card) {
    if (card.virtual || card.caja?.tipo === "a_pagar") {
      document.getElementById(card.virtual ? "caja-nos-deben" : "caja-debemos")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setModal({ tipo: "detalle", caja: card.caja });
  }

  // Menú ☰ del celular.
  function elegirMenu(id) {
    if (["transferencia", "retiro_socio", "saldo_inicial"].includes(id)) return setModal({ tipo: "mov", mov: id });
    if (id === "arqueo") return setModal({ tipo: "elegirArqueo" });
    setModal({ tipo: id }); // nuevo | movimientos | arqueos | caja | grupo
  }

  function accionMenu(caja, accion) {
    if (accion === "detalle") setModal({ tipo: "detalle", caja });
    if (accion === "arqueo") setModal({ tipo: "arqueo", caja: conControl(caja) });
    if (accion === "transferir") setModal({ tipo: "mov", mov: "transferencia", origen: caja.id });
    if (accion === "editar") setModal({ tipo: "caja", caja });
  }

  return (
    <div style={S.app}>
      <Header title="Caja" subtitle="Hayden Mecánica" accion={!compu && datos ? <BotonMenuCaja onClick={() => setModal({ tipo: "menuCelu" })} /> : null} />
      <div style={{ ...F.page(compu), maxWidth: compu ? "none" : 640 }}>
        {error && <p style={{ color: COLORS.danger }}>Error: {error}</p>}
        {exito && (
          <p style={{ ...S.aviso, marginBottom: 12 }} onClick={() => setExito(null)}>
            {exito}
          </p>
        )}
        {aviso && (
          <p style={{ color: COLORS.danger, fontSize: 14 }} onClick={() => setAviso(null)}>
            {aviso}
          </p>
        )}
        {!datos && !error && <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>}

        {datos && (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8, marginBottom: 12, maxWidth: compu ? 720 : "none" }}>
              <Resumen label="Tenemos" valor={fmtPlata(tenemos)} color={tenemos < 0 ? COLORS.danger : COLORS.text} />
              <Resumen label="Nos deben" valor={fmtPlata(nosDeben)} color={nosDeben > 0 ? COLORS.amber : COLORS.text} />
              <Resumen label="Debemos" valor={fmtPlata(debemos)} color={debemos > 0 ? COLORS.danger : COLORS.text} />
            </div>

            {/* En el celular las pestañas no están: Arqueos se abre desde el menú ☰. */}
            {arqueosPendientes > 0 && (
              <button
                type="button"
                onClick={verArqueos}
                style={{ ...S.aviso, width: "100%", cursor: "pointer", fontFamily: "inherit", textAlign: "left", marginBottom: 12 }}
              >
                <span style={{ flex: 1, minWidth: 0 }}>
                  {arqueosPendientes} {arqueosPendientes === 1 ? "arqueo pendiente" : "arqueos pendientes"} de aprobación ›
                </span>
              </button>
            )}

            {compu && <PestanasCaja tab={tab} onTab={setTab} arqueosPendientes={arqueosPendientes} />}

            {compu && tab === "arqueos" && <Arqueos arqueos={datos.arqueos} onAbrir={abrirArqueo} />}

            {(tab === "caja" || !compu) && (
              <>
                <Herramientas
                  compu={compu}
                  buscar={buscar}
                  onBuscar={setBuscar}
                  encontradas={encontradas}
                  onAbrirUnica={() => {
                    const c = gruposVistos.flatMap((g) => g.cards)[0];
                    if (c) abrirTarjeta(c);
                  }}
                  onMovimientos={() => setModal({ tipo: "movimientos" })}
                  onTransferir={() => setModal({ tipo: "mov", mov: "transferencia" })}
                  onRetiro={() => setModal({ tipo: "mov", mov: "retiro_socio" })}
                  onSaldoInicial={() => setModal({ tipo: "mov", mov: "saldo_inicial" })}
                  onNuevaCaja={() => setModal({ tipo: "caja" })}
                  onNuevoGrupo={() => setModal({ tipo: "grupo" })}
                  onManual={() => setModal({ tipo: "nuevo" })}
                />

                {gruposVistos.length === 0 && <p style={F.tarjetaSub}>Ninguna caja coincide.</p>}
                <GruposCajas
                  compu={compu}
                  grupos={gruposVistos}
                  onAbrir={abrirTarjeta}
                  onMenu={(card) => setModal({ tipo: "menu", caja: { ...card.caja, grupoVisto: card.grupoId } })}
                  onMenuGrupo={t ? null : (g) => setModal({ tipo: "menuGrupo", grupo: g })}
                  onSoltar={soltar}
                />

                <div style={F.grilla(compu, 2)}>
                  <div id="caja-nos-deben" style={{ scrollMarginTop: 80 }}>
                    <Card titulo={`Nos deben (${datos.porCobrar.length})`} accion={<span style={{ ...F.num, color: COLORS.amber }}>{fmtPlata(nosDeben)}</span>}>
                      {datos.porCobrar.length === 0 && <p style={F.tarjetaSub}>Nadie nos debe nada.</p>}
                      <button type="button" style={{ ...F.btnChico, marginBottom: 6 }} onClick={() => setModal({ tipo: "arqueo", caja: arqueoNosDeben })}>
                        Hacer arqueo
                      </button>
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
                  </div>

                  <div id="caja-debemos" style={{ scrollMarginTop: 80 }}>
                    <Card titulo={`Debemos (${datos.deudas.length})`} accion={<span style={{ ...F.num, color: COLORS.danger }}>{fmtPlata(debemos)}</span>}>
                      {datos.deudas.length === 0 && <p style={F.tarjetaSub}>No le debemos nada a ningún proveedor.</p>}
                      {datos.cajas.some((c) => c.tipo === "a_pagar") && (
                        <button
                          type="button"
                          style={{ ...F.btnChico, marginBottom: 6 }}
                          onClick={() => setModal({ tipo: "arqueo", caja: conControl(datos.cajas.find((c) => c.tipo === "a_pagar")) })}
                        >
                          Hacer arqueo
                        </button>
                      )}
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
                          {[fmtFechaCorta(c.fecha), c.cajas?.nombre, c.nota, c.comprobante_url && "🧾"].filter(Boolean).join(" · ")}
                        </div>
                      </div>
                      <span style={{ ...F.num, color: COLORS.green }}>{fmtPlata(c.monto)}</span>
                    </div>
                  ))}
                </Card>
              </>
            )}
          </>
        )}
      </div>

      {modal?.tipo === "cobro" && (
        <CobroModal autoId={modal.auto.auto_id} falta={modal.auto.falta} onClose={cerrar} onGuardado={listo} />
      )}
      {modal?.tipo === "editarCobro" && <EditarCobroModal cobro={modal.cobro} cajas={datos.cajas} onFoto={cargar} onClose={cerrar} onGuardado={listo} />}
      {modal?.tipo === "pagar" && <PagarModal deuda={modal.deuda} cajas={datos.cajas} onClose={cerrar} onGuardado={listo} />}
      {modal?.tipo === "mov" && (
        <MovimientoModal
          tipo={modal.mov}
          cajas={modal.mov === "transferencia" || modal.mov === "manual" ? cajasMov : cajasReales}
          origen={modal.origen}
          onClose={cerrar}
          onGuardado={listo}
        />
      )}
      {modal?.tipo === "arqueo" && <ArqueoModal caja={modal.caja} onClose={cerrar} onGuardado={listo} />}
      {modal?.tipo === "detalle" && (
        <DetalleCajaModal
          caja={modal.caja}
          onClose={cerrar}
          onArqueo={() => setModal({ tipo: "arqueo", caja: modal.caja })}
          onTransferir={() => setModal({ tipo: "mov", mov: "transferencia", origen: modal.caja.id })}
        />
      )}
      {modal?.tipo === "menu" && (
        <MenuCajaModal
          caja={modal.caja}
          grupos={datos.grupos}
          onClose={cerrar}
          onAccion={(a) => accionMenu(modal.caja, a)}
          onMover={(gid) => moverA(modal.caja, gid)}
          onListo={listo}
        />
      )}
      {modal?.tipo === "caja" && (
        <CajaFormModal
          caja={modal.caja || null}
          grupos={datos.grupos}
          grupoInicial={datos.grupos[0]?.id}
          ordenNuevo={ordenNuevo}
          onClose={cerrar}
          onGuardado={listo}
        />
      )}
      {modal?.tipo === "grupo" && (
        <GrupoFormModal grupo={modal.grupo || null} ordenNuevo={datos.grupos.length + 1} onClose={cerrar} onGuardado={listo} />
      )}
      {modal?.tipo === "menuGrupo" && (
        <Modal title={`Grupo ${modal.grupo.nombre}`} onClose={cerrar}>
          <button style={{ ...S.btnSecondary, marginBottom: 8, textAlign: "left" }} onClick={() => setModal({ tipo: "grupo", grupo: modal.grupo })}>
            Renombrar
          </button>
          <button style={{ ...S.btnSecondary, marginBottom: 8, textAlign: "left" }} onClick={() => moverGrupo(modal.grupo, -1)}>
            Subir
          </button>
          <button style={{ ...S.btnSecondary, marginBottom: 8, textAlign: "left" }} onClick={() => moverGrupo(modal.grupo, 1)}>
            Bajar
          </button>
          {modal.grupo.cards.filter((c) => !c.virtual).length === 0 && !modal.grupo.cards.some((c) => c.virtual) ? (
            <button style={{ ...S.btnSecondary, marginBottom: 8, textAlign: "left", color: COLORS.danger }} onClick={() => borrarGrupo(modal.grupo)}>
              Borrar grupo
            </button>
          ) : (
            <p style={{ ...S.rowMeta, whiteSpace: "normal", margin: "4px 0 12px" }}>Para borrarlo tiene que estar vacío.</p>
          )}
          <button style={S.btnSecondary} onClick={cerrar}>Cerrar</button>
        </Modal>
      )}
      {modal?.tipo === "movimientos" && <MovimientosModal cajas={datos.cajas} version={version} onTocar={tocarMovimiento} onClose={cerrar} />}
      {modal?.tipo === "nuevo" && (
        <NuevoMovimientoModal
          porCobrar={datos.porCobrar}
          cajasIngreso={cajasMov}
          onClose={cerrar}
          onGuardado={(r) => {
            setExito(r?.aviso || "Guardado ✓");
            listo();
          }}
        />
      )}
      {sub?.tipo === "gasto" && (
        <GastoModal
          inicial={sub.gasto}
          onClose={() => setSub(null)}
          onGuardado={subListo}
          onEliminado={subListo}
        />
      )}
      {sub?.tipo === "cobro" && <EditarCobroModal cobro={sub.cobro} cajas={datos.cajas} onFoto={refrescarMovimientos} onClose={() => setSub(null)} onGuardado={subListo} />}
      {sub?.tipo === "mov" && <EditarMovimientoModal mov={sub.mov} onClose={() => setSub(null)} onGuardado={subListo} />}
      {modal?.tipo === "menuCelu" && <MenuCajaCelu arqueosPendientes={arqueosPendientes} onElegir={elegirMenu} onClose={cerrar} />}
      {modal?.tipo === "elegirArqueo" && (
        <ElegirCajaModal titulo="¿De qué caja es el arqueo?" cajas={cuentasArqueo} onElegir={(c) => setModal({ tipo: "arqueo", caja: c })} onClose={cerrar} />
      )}
      {modal?.tipo === "arqueos" && (
        <Modal title={`Arqueos (${datos.arqueos.length})`} onClose={cerrar}>
          <ArqueosLista arqueos={datos.arqueos} onAbrir={abrirArqueo} />
          <button style={{ ...S.btnSecondary, marginTop: 14 }} onClick={cerrar}>Cerrar</button>
        </Modal>
      )}
      {modal?.tipo === "arqueoDetalle" && (
        <ArqueoDetalleModal
          arqueo={modal.arqueo}
          puedeAprobar={puedeAprobar}
          onClose={() => (compu ? cerrar() : setModal({ tipo: "arqueos" }))}
          onResuelto={(texto) => {
            setExito(texto);
            listo();
          }}
        />
      )}
    </div>
  );
}
