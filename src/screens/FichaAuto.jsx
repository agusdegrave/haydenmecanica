import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S, COLORS } from "../styles";
import { useNow } from "../lib/useNow";
import { fmtMoney, gastosDeOt, repuestosAbsorbidos, repuestosCobrados, totalAuto, totalOt } from "../lib/dinero";
import { SELECT_GASTO, SELECT_GASTO_SIN_PLATA } from "../lib/gastos";
import { usePlata } from "../lib/plata";
import Repuestos from "../components/Repuestos";
import VisitasAnteriores from "../components/VisitasAnteriores";
import { formatDuracion, fmtEstadiaCorta, fmtFechaHora, tiempoTrabajadoNeto } from "../lib/tiempo";
import { fmtHorasMin } from "../lib/capacidad";
import { ESTADO_OT, estadoAuto, msEnTaller, otsOrdenadas } from "../lib/estadoAuto";
import Header from "../components/Header";
import Recomendaciones from "../components/Recomendaciones";
import CompartirCliente from "../components/CompartirCliente";
import PullIndicador from "../components/PullIndicador";
import Lightbox from "../components/Lightbox";
import OtFormModal from "../components/OtFormModal";
import CobroModal from "../components/CobroModal";
import ComprobanteCobro from "../components/ComprobanteCobro";
import EditarCobroModal from "../components/EditarCobroModal";
import { useDireccion } from "../lib/perfil";
import { nombreEnCatalogo, useCatalogo } from "../lib/catalogos";
import { fmtFechaCorta } from "../lib/gastos";
import Modal from "../components/Modal";
import { usePullToRefresh } from "../lib/usePullToRefresh";
import { olvidarCacheTaller } from "../lib/cacheTaller";
import { patenteSirve } from "../lib/clientes";
import { peritajeDe } from "../lib/peritaje";
import { textoEstimado } from "../lib/capacidad";
import { colorPuntaje } from "../lib/checklistPeritaje";

// Ficha del AUTO: el auto es el centro y cada orden de trabajo es un trabajo
// dentro de él. Desde acá se abre cada OT (cronómetro, checkpoints, repuestos).
// verPlata: false (ayudante) = no se piden montos ni cobros.
const selectFicha = (verPlata) =>
  "*, " +
  `ordenes_trabajo(id, titulo, descripcion, estado, ${verPlata ? "mano_obra, " : ""}horas_estimadas, token_publico, created_at, ot_eventos(tipo, created_at)), ` +
  `gastos(${verPlata ? SELECT_GASTO : SELECT_GASTO_SIN_PLATA}), ` +
  "recomendaciones(*), " +
  (verPlata ? "cobros(id, fecha, caja_id, monto, nota, comprobante_url, created_at), " : "") +
  "peritajes(id, estado, puntaje, firmado_at)";

function traerAuto(autoId, verPlata) {
  return supabase.from("autos").select(selectFicha(verPlata)).eq("id", autoId).single();
}

// Última ficha vista: al volver de una OT se muestra al instante y se
// refresca por detrás.
const cacheFichas = new Map();

function Dato({ label, valor }) {
  return (
    <div style={S.filaDato}>
      <span style={{ flexShrink: 0 }}>{label}</span>
      <span style={S.filaDatoValor}>{valor || "-"}</span>
    </div>
  );
}

// soloLectura: se abrió desde "Visitas anteriores"; si ese ingreso ya se
// entregó, la ficha solo se mira (no se edita nada).
export default function FichaAuto({ autoId, aviso, onCerrarAviso, onBack, onAbrirOt, onEliminado, onEditar, onPeritaje, onAbrirVisita, onPerfil, soloLectura: desdeVisitas = false }) {
  const verPlata = usePlata();
  const [auto, setAuto] = useState(() => cacheFichas.get(autoId) || null);
  const [error, setError] = useState(null);
  const [agregandoOt, setAgregandoOt] = useState(false);
  const [fotoAmpliada, setFotoAmpliada] = useState(null);
  const [cobroFoto, setCobroFoto] = useState(null); // cobro con su comprobante abierto
  const [modal, setModal] = useState(null); // "entregar" | "eliminar" | "cobro" | "cobroEntrega" | null
  const [cajas] = useCatalogo("cajas"); // nombre de la caja de cada cobro
  // Dirección puede corregir o borrar un cobro desde acá.
  const direccion = useDireccion();
  const [cobroEditado, setCobroEditado] = useState(null);
  const [procesando, setProcesando] = useState(false);
  const [accionError, setAccionError] = useState(null);
  const now = useNow();

  function aplicar({ data, error }) {
    if (error) setError(error.message);
    else {
      setError(null);
      cacheFichas.set(autoId, data);
      setAuto(data);
    }
  }

  useEffect(() => {
    let activo = true;
    traerAuto(autoId, verPlata).then((res) => { if (activo) aplicar(res); });
    return () => { activo = false; };
    // aplicar solo usa setters y autoId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoId, verPlata]);

  async function cargar() {
    aplicar(await traerAuto(autoId, verPlata));
  }

  const pull = usePullToRefresh(cargar);

  const ots = auto ? otsOrdenadas(auto) : [];
  const estado = auto ? estadoAuto(auto) : null;
  const entregado = Boolean(auto?.fecha_egreso);
  const soloLectura = desdeVisitas && entregado;
  const peritaje = peritajeDe(auto);
  const firmado = peritaje?.estado === "firmado";

  // Resumen de plata de todo el auto
  // Repuestos = gastos asignados al auto. Se cobran al costo; la ganancia es
  // la mano de obra menos lo que absorbe el taller.
  const gastos = [...(auto?.gastos || [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const sumaManoObra = ots.reduce((acc, o) => acc + Number(o.mano_obra || 0), 0);
  // Gastos extras (etapa 19): nafta, lavado, trabajos de terceros... Se
  // muestran aparte de los repuestos; la plata se calcula igual.
  const soloRepuestos = gastos.filter((g) => !g.es_extra);
  const gastosExtras = gastos.filter((g) => g.es_extra);
  const sumaRepuestosCobrados = repuestosCobrados(soloRepuestos);
  const sumaExtrasCobrados = repuestosCobrados(gastosExtras);
  const absorbidos = repuestosAbsorbidos(gastos);
  const totalCobrar = totalAuto(ots, gastos);
  const ganancia = sumaManoObra - absorbidos;
  // Cobros del cliente (etapa 11): se puede cobrar en partes y con varias cajas.
  const cobros = [...(auto?.cobros || [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const cobrado = cobros.reduce((acc, c) => acc + Number(c.monto || 0), 0);
  const faltaCobrar = totalCobrar - cobrado;

  const titulo = auto ? [auto.marca, auto.modelo].filter(Boolean).join(" ") || "Auto" : "Auto";

  // Solo se entrega si todos los trabajos están terminados.
  const faltan = ots.filter((o) => o.estado !== "terminada");

  // conCobro: se acaba de registrar el cobro (ya quedó guardado aunque falle la entrega).
  async function entregar(conCobro = false) {
    setProcesando(true);
    setAccionError(null);
    const fecha_egreso = new Date().toISOString();
    const { error: err } = await supabase.from("autos").update({ fecha_egreso }).eq("id", autoId);
    setProcesando(false);
    setModal(null);
    if (err) {
      setAccionError(conCobro ? `El cobro se guardó, pero no se pudo entregar el auto: ${err.message}` : err.message);
      return;
    }
    olvidarCacheTaller();
    setAuto((prev) => ({ ...prev, fecha_egreso }));
  }

  async function eliminarAuto() {
    setProcesando(true);
    setAccionError(null);
    // Las OTs, eventos, checkpoints, fotos, repuestos y recomendaciones se
    // borran solas con el auto (on delete cascade en la base).
    const { error: err } = await supabase.from("autos").delete().eq("id", autoId);
    if (err) {
      setProcesando(false);
      setModal(null);
      setAccionError(err.message);
      return;
    }
    olvidarCacheTaller();
    cacheFichas.delete(autoId);
    onEliminado();
  }

  return (
    <div style={S.app}>
      <Header title={titulo} subtitle={auto?.patente?.toUpperCase()} onBack={onBack} />
      <PullIndicador {...pull} />
      <div style={S.page}>
        {error && <p style={{ color: "#DC2626" }}>Error: {error}</p>}
        {aviso && (
          <div style={S.aviso}>
            <span style={{ flex: 1, minWidth: 0 }}>⚠ {aviso}</span>
            <button type="button" style={S.avisoCerrar} onClick={onCerrarAviso} aria-label="Cerrar aviso">
              ✕
            </button>
          </div>
        )}
        {!error && !auto && (
          <div style={S.spinnerWrap}><p style={{ color: "#5F5F5F" }}>Cargando...</p></div>
        )}

        {auto && (
          <>
            {soloLectura && (
              <div style={{ ...S.aviso, marginBottom: 12 }}>
                <span style={{ flex: 1, minWidth: 0 }}>Visita anterior (ya entregado): solo lectura.</span>
              </div>
            )}

            <div style={{ ...S.card, position: "relative" }}>
              {/* Arriba a la derecha: editar y compartir (íconos chicos, 44px tocables) */}
              <div style={{ position: "absolute", top: 4, right: 4, display: "flex" }}>
                {!soloLectura && (
                  <button type="button" style={S.iconoBtn} onClick={onEditar} aria-label="Editar datos del auto" title="Editar datos">
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </button>
                )}
                <CompartirCliente token={ots[0]?.token_publico} auto={auto} />
              </div>

              <div style={{ display: "flex", gap: 12, alignItems: "center", paddingRight: 88, minWidth: 0 }}>
                {auto.foto_url ? (
                  <img
                    src={auto.foto_url}
                    style={S.fotoFicha}
                    alt="Foto del auto"
                    onClick={() => setFotoAmpliada(auto.foto_url)}
                  />
                ) : soloLectura ? (
                  <div style={{ ...S.fotoFicha, cursor: "default", fontSize: 28 }}>🚗</div>
                ) : (
                  <button type="button" style={S.fotoFicha} onClick={onEditar} aria-label="Agregar foto del auto">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" />
                      <circle cx="12" cy="13" r="3" />
                    </svg>
                  </button>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ ...S.rowTitle, margin: 0 }}>
                    {[auto.marca, auto.modelo, auto.anio].filter(Boolean).join(" ") || "Auto sin datos"}
                  </p>
                  <div style={{ ...S.lineaFlex, marginTop: 4 }}>
                    <span style={S.patenteMini}>{auto.patente?.toUpperCase()}</span>
                    {auto.color && <span style={{ ...S.rowSub, margin: 0 }}>{auto.color}</span>}
                  </div>
                  <span style={{ ...S.badge(`${estado.color}22`, estado.color), marginTop: 6 }}>{estado.label}</span>
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                <Dato label="Titular" valor={auto.cliente_nombre} />
                <Dato label="Teléfono" valor={auto.cliente_telefono} />
                <Dato label="Km de ingreso" valor={auto.km_ingreso != null ? auto.km_ingreso.toLocaleString("es-AR") : null} />
                <Dato label="Ingreso" valor={fmtFechaHora(auto.fecha_ingreso)} />
                {entregado && <Dato label="Egreso" valor={fmtFechaHora(auto.fecha_egreso)} />}
                {/* Estadía = de ingreso a egreso (o ahora); trabajo neto = cronómetro sin pausas. */}
                <Dato
                  label="Tiempo"
                  valor={`Estadía ${fmtEstadiaCorta(msEnTaller(auto, now))} · Trabajo neto ${fmtHorasMin(ots.reduce((acc, o) => acc + tiempoTrabajadoNeto(o.ot_eventos || [], now), 0))}`}
                />
              </div>
              {auto.notas_ingreso && (
                <p style={{ ...S.rowMeta, whiteSpace: "normal", marginTop: 8 }}>Notas: {auto.notas_ingreso}</p>
              )}
              {/* La patente es el auto; esta ficha es UNA de sus visitas. */}
              {onPerfil && patenteSirve(auto.patente) && (
                <button type="button" style={{ ...S.linkBtn, padding: "10px 0 0" }} onClick={() => onPerfil(auto.patente)}>
                  Ver todas las visitas de este auto ›
                </button>
              )}
            </div>

            <div style={S.card}>
              <p style={S.sectionTitle}>Peritaje de entrada</p>
              {firmado ? (
                <div style={{ ...S.lineaFlex, margin: "0 0 12px" }}>
                  <span style={{ ...S.badge(`${COLORS.green}22`, COLORS.green), marginTop: 0, flexShrink: 0 }}>✓ Firmado</span>
                  {peritaje.puntaje != null && (
                    <span style={{ ...S.rowSub, margin: 0, color: colorPuntaje(peritaje.puntaje), fontWeight: 800 }}>
                      {peritaje.puntaje}/100
                    </span>
                  )}
                  <span style={{ ...S.rowMeta, margin: 0 }}>{fmtFechaHora(peritaje.firmado_at)}</span>
                </div>
              ) : (
                <div style={{ ...S.lineaFlex, margin: "0 0 12px" }}>
                  <span style={{ ...S.badge(`${COLORS.amber}22`, COLORS.amber), marginTop: 0 }}>Peritaje pendiente</span>
                  {peritaje && <span style={{ ...S.rowMeta, margin: 0 }}>empezado, sin firmar</span>}
                </div>
              )}
              {(firmado || !soloLectura) && (
                <button style={firmado ? S.btnSecondary : S.btnPrimary} onClick={onPeritaje}>
                  {firmado ? "Ver peritaje" : peritaje ? "Seguir peritaje" : "Hacer peritaje"}
                </button>
              )}
            </div>


            <div style={S.card}>
              <p style={S.sectionTitle}>Trabajos ({ots.length})</p>

              {ots.length === 0 && <p style={S.rowMeta}>Todavía no hay órdenes de trabajo.</p>}

              {ots.map((ot) => {
                const info = ESTADO_OT[ot.estado] || ESTADO_OT.en_espera;
                const trabajado = tiempoTrabajadoNeto(ot.ot_eventos || [], now);
                const estimado = textoEstimado(ot.horas_estimadas, trabajado);
                return (
                  <button
                    key={ot.id}
                    onClick={soloLectura ? undefined : () => onAbrirOt(ot.id)}
                    style={{
                      ...S.checkpointRow,
                      width: "100%",
                      background: "none",
                      border: "none",
                      borderBottom: `1px solid ${COLORS.cardBorder}`,
                      textAlign: "left",
                      cursor: soloLectura ? "default" : "pointer",
                      fontFamily: "inherit",
                      padding: "12px 0",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={S.rowTitle}>{ot.titulo}</p>
                      {/* Síntomas del diagnóstico (o el detalle del trabajo) */}
                      {ot.descripcion && <p style={S.rowSub}>{ot.descripcion}</p>}
                      {verPlata && (
                        <p style={S.rowSub}>
                          {ot.mano_obra == null && gastosDeOt(gastos, ot.id).length === 0
                            ? "Sin precio todavía"
                            : `MO ${fmtMoney(ot.mano_obra)} + Rep. ${fmtMoney(repuestosCobrados(gastosDeOt(gastos, ot.id)))} = ${fmtMoney(totalOt(ot, gastosDeOt(gastos, ot.id)))}`}
                        </p>
                      )}
                      <div style={{ ...S.lineaFlex, marginTop: 6 }}>
                        <span style={{ ...S.badge(`${info.color}22`, info.color), marginTop: 0, flexShrink: 0 }}>
                          {info.label}
                        </span>
                        {estimado ? (
                          <span style={{ ...S.rowMeta, margin: 0, fontWeight: 700, color: estimado.pasado ? COLORS.danger : COLORS.textFaint }}>
                            ⏱ {estimado.texto}
                          </span>
                        ) : trabajado > 0 && (
                          <span style={{ ...S.rowMeta, margin: 0 }}>⏱ {formatDuracion(trabajado)} trabajado</span>
                        )}
                      </div>
                    </div>
                    {!soloLectura && <span style={{ color: COLORS.textFaint, fontSize: 22, flexShrink: 0 }}>›</span>}
                  </button>
                );
              })}

              {!entregado && (
                <button style={{ ...S.btnSecondary, marginTop: 14 }} onClick={() => setAgregandoOt(true)}>
                  + Agregar orden de trabajo
                </button>
              )}
            </div>

            <Repuestos
              gastos={soloRepuestos}
              preset={{ tipo: "asignado", auto_id: auto.id, patente: auto.patente, ordenes_trabajo_auto: ots }}
              onCambio={cargar}
              soloLectura={soloLectura}
            />

            <Repuestos
              extras
              gastos={gastosExtras}
              preset={{ tipo: "asignado", auto_id: auto.id, patente: auto.patente }}
              onCambio={cargar}
              soloLectura={soloLectura}
            />

            {verPlata && <div style={S.card}>
              <p style={S.sectionTitle}>Resumen del auto</p>
              <div style={S.statGrid}>
                <div style={S.statTile}>
                  <p style={S.statLabel}>Mano de obra</p>
                  <p style={S.statValue()}>{fmtMoney(sumaManoObra)}</p>
                </div>
                <div style={S.statTile}>
                  <p style={S.statLabel}>Repuestos (al costo)</p>
                  <p style={S.statValue()}>{fmtMoney(sumaRepuestosCobrados)}</p>
                </div>
                {gastosExtras.length > 0 && (
                  <div style={S.statTile}>
                    <p style={S.statLabel}>Gastos extras (se cobran)</p>
                    <p style={S.statValue()}>{fmtMoney(sumaExtrasCobrados)}</p>
                  </div>
                )}
                <div style={S.statTile}>
                  <p style={S.statLabel}>Absorbe el taller</p>
                  <p style={S.statValue(absorbidos > 0 ? COLORS.amber : COLORS.textDim)}>-{fmtMoney(absorbidos)}</p>
                </div>
                <div style={S.statTile}>
                  <p style={S.statLabel}>Ganancia total</p>
                  <p style={S.statValue(ganancia >= 0 ? COLORS.green : COLORS.danger)}>{fmtMoney(ganancia)}</p>
                </div>
              </div>
              <div style={{ ...S.totalRow, marginTop: 12 }}>
                <span>Total a cobrar</span>
                <span>{fmtMoney(totalCobrar)}</span>
              </div>

              <p
                style={{
                  ...S.rowSub,
                  marginTop: 8,
                  fontWeight: 700,
                  color: faltaCobrar > 0 ? COLORS.amber : COLORS.green,
                }}
              >
                {faltaCobrar > 0
                  ? `Cobrado ${fmtMoney(cobrado)} de ${fmtMoney(totalCobrar)} · Falta ${fmtMoney(faltaCobrar)}`
                  : `✓ Cobrado ${fmtMoney(cobrado)} de ${fmtMoney(totalCobrar)}`}
              </p>
              {cobros.map((c) => (
                <div key={c.id} style={{ ...S.filaDato, alignItems: "center" }}>
                  <span style={{ ...S.rowMeta, margin: 0, flex: 1 }}>
                    {fmtFechaCorta(c.fecha)} · {nombreEnCatalogo("cajas", c.caja_id) || "Caja"}
                    {c.nota ? ` · ${c.nota}` : ""}
                  </span>
                  <span style={{ ...S.filaDatoValor, flexShrink: 0 }}>{fmtMoney(c.monto)}</span>
                  {c.comprobante_url ? (
                    <button
                      type="button"
                      style={S.ticketBtn}
                      onClick={() => (soloLectura ? setFotoAmpliada(c.comprobante_url) : setCobroFoto(c))}
                      aria-label="Ver comprobante"
                    >
                      🧾
                    </button>
                  ) : !soloLectura && (
                    <button type="button" style={{ ...S.linkBtn, padding: "6px 0", flexShrink: 0 }} onClick={() => setCobroFoto(c)}>
                      + Foto
                    </button>
                  )}
                  {direccion && (
                    <button type="button" style={{ ...S.linkBtn, padding: "6px 0", flexShrink: 0 }} onClick={() => setCobroEditado(c)}>
                      Editar
                    </button>
                  )}
                </div>
              ))}
              {!soloLectura && (
                <button style={{ ...S.btnSecondary, marginTop: 12 }} onClick={() => setModal("cobro")}>
                  Registrar cobro
                </button>
              )}
            </div>}

            <Recomendaciones
              autoId={auto.id}
              recomendaciones={auto.recomendaciones || []}
              onChange={(recomendaciones) => setAuto((prev) => ({ ...prev, recomendaciones }))}
              soloLectura={soloLectura}
            />

            <VisitasAnteriores autoId={auto.id} patente={auto.patente} onAbrir={onAbrirVisita} />

            {accionError && <p style={{ color: "#DC2626", fontSize: 13, marginBottom: 12 }}>{accionError}</p>}

            {!entregado && (
              <button
                style={{ ...S.btnPrimary, background: COLORS.green, marginBottom: 12 }}
                onClick={() => setModal("entregar")}
                disabled={procesando}
              >
                {procesando ? "Guardando..." : "✓ Entregar auto"}
              </button>
            )}

            {/* El ayudante no elimina autos (se borrarían también sus cobros). */}
            {!soloLectura && verPlata && (
              <button style={S.btnPeligro} onClick={() => setModal("eliminar")}>
                Eliminar auto
              </button>
            )}
          </>
        )}
      </div>

      {modal === "entregar" && faltan.length > 0 && (
        <Modal title="Todavía no se puede entregar" onClose={() => setModal(null)}>
          <p style={{ ...S.rowSub, whiteSpace: "normal", marginBottom: 10 }}>
            {faltan.length === 1 ? "Falta terminar este trabajo:" : `Faltan terminar estos ${faltan.length} trabajos:`}
          </p>
          {faltan.map((o) => {
            const info = ESTADO_OT[o.estado] || ESTADO_OT.en_espera;
            return (
              <div key={o.id} style={{ ...S.checkpointRow, gap: 10 }}>
                <span style={{ ...S.rowTitle, flex: 1 }}>{o.titulo}</span>
                <span style={{ ...S.badge(`${info.color}22`, info.color), marginTop: 0, flexShrink: 0 }}>
                  {info.label}
                </span>
              </div>
            );
          })}
          <button style={{ ...S.btnPrimary, marginTop: 16 }} onClick={() => setModal(null)}>Entendido</button>
        </Modal>
      )}

      {modal === "entregar" && faltan.length === 0 && verPlata && faltaCobrar > 0 && (
        <Modal title={`Falta cobrar ${fmtMoney(faltaCobrar)}`} onClose={() => !procesando && setModal(null)}>
          <p style={{ ...S.rowSub, whiteSpace: "normal", marginBottom: 14 }}>
            Cobrado {fmtMoney(cobrado)} de {fmtMoney(totalCobrar)}.
          </p>
          <button
            style={{ ...S.btnPrimary, background: COLORS.green, marginBottom: 10 }}
            onClick={() => setModal("cobroEntrega")}
            disabled={procesando}
          >
            Registrar cobro y entregar
          </button>
          <button style={{ ...S.btnSecondary, marginBottom: 10 }} onClick={() => entregar()} disabled={procesando}>
            {procesando ? "Guardando..." : "Entregar igual (queda en Nos deben)"}
          </button>
          <button style={{ ...S.linkBtn, width: "100%", padding: "10px 0" }} onClick={() => setModal(null)} disabled={procesando}>
            Cancelar
          </button>
        </Modal>
      )}

      {/* Ayudante: no ve cuánto falta, pero carga lo que le pagaron al entregar. */}
      {modal === "entregar" && faltan.length === 0 && !verPlata && (
        <Modal title="¿Entregar el auto?" onClose={() => !procesando && setModal(null)}>
          <p style={{ ...S.rowSub, whiteSpace: "normal", marginBottom: 14 }}>
            Si el cliente te paga ahora, cargá el cobro. El auto pasa a la lista de Entregados.
          </p>
          <button
            style={{ ...S.btnPrimary, background: COLORS.green, marginBottom: 10 }}
            onClick={() => setModal("cobroEntrega")}
            disabled={procesando}
          >
            Cargar cobro y entregar
          </button>
          <button style={{ ...S.btnSecondary, marginBottom: 10 }} onClick={() => entregar()} disabled={procesando}>
            {procesando ? "Guardando..." : "Entregar sin cobrar ahora"}
          </button>
          <button style={{ ...S.linkBtn, width: "100%", padding: "10px 0" }} onClick={() => setModal(null)} disabled={procesando}>
            Cancelar
          </button>
        </Modal>
      )}

      {modal === "entregar" && faltan.length === 0 && verPlata && faltaCobrar <= 0 && (
        <Modal title="¿Entregar el auto?" onClose={() => !procesando && setModal(null)}>
          <p style={{ ...S.rowSub, whiteSpace: "normal" }}>
            Se guarda la fecha y hora de egreso (ahora) y el auto pasa a la lista de Entregados.
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
            <button style={S.btnSecondary} onClick={() => setModal(null)} disabled={procesando}>Cancelar</button>
            <button style={{ ...S.btnPrimary, background: COLORS.green }} onClick={() => entregar()} disabled={procesando}>
              {procesando ? "Guardando..." : "Sí, entregar"}
            </button>
          </div>
        </Modal>
      )}

      {modal === "eliminar" && (
        <Modal title="¿Eliminar el auto?" onClose={() => !procesando && setModal(null)}>
          <p style={{ ...S.rowSub, whiteSpace: "normal" }}>
            Se va a borrar el auto {auto.patente?.toUpperCase()}
            {ots.length === 0
              ? " (no tiene órdenes de trabajo)"
              : ` junto con ${ots.length === 1 ? "su orden de trabajo" : `sus ${ots.length} órdenes de trabajo`} (checkpoints, fotos y tiempos)`}
            {" "}y sus recomendaciones.
          </p>
          <p style={{ ...S.rowSub, whiteSpace: "normal", color: COLORS.danger, fontWeight: 700, marginTop: 8 }}>
            No se puede deshacer.
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
            <button style={S.btnSecondary} onClick={() => setModal(null)} disabled={procesando}>Cancelar</button>
            <button style={{ ...S.btnPrimary, background: COLORS.danger }} onClick={eliminarAuto} disabled={procesando}>
              {procesando ? "Eliminando..." : "Sí, eliminar"}
            </button>
          </div>
        </Modal>
      )}

      {(modal === "cobro" || modal === "cobroEntrega") && (
        <CobroModal
          autoId={autoId}
          falta={verPlata ? faltaCobrar : 0}
          textoGuardar={modal === "cobroEntrega" ? "Guardar y entregar" : undefined}
          textoCancelar={modal === "cobroEntrega" ? "Volver" : undefined}
          onClose={() => setModal(modal === "cobroEntrega" ? "entregar" : null)}
          onGuardado={async () => {
            setModal(null);
            if (modal === "cobroEntrega") await entregar(true);
            cargar();
          }}
        />
      )}

      {cobroEditado && (
        <EditarCobroModal
          cobro={{ ...cobroEditado, auto_id: autoId, autos: auto }}
          cajas={cajas || []}
          onFoto={cargar}
          onClose={() => setCobroEditado(null)}
          onGuardado={() => {
            setCobroEditado(null);
            cargar();
          }}
        />
      )}

      {cobroFoto && (
        <Modal title={`Cobro de ${fmtMoney(cobroFoto.monto)}`} onClose={() => setCobroFoto(null)}>
          <p style={{ ...S.rowSub, marginBottom: 12 }}>
            {[fmtFechaCorta(cobroFoto.fecha), nombreEnCatalogo("cajas", cobroFoto.caja_id), cobroFoto.nota].filter(Boolean).join(" · ")}
          </p>
          <ComprobanteCobro cobro={{ ...cobroFoto, auto_id: autoId }} onCambio={cargar} />
          <button style={S.btnSecondary} onClick={() => setCobroFoto(null)}>Cerrar</button>
        </Modal>
      )}

      {agregandoOt && (
        <OtFormModal
          autoId={autoId}
          onClose={() => setAgregandoOt(false)}
          onGuardado={() => {
            setAgregandoOt(false);
            cargar();
          }}
        />
      )}

      <Lightbox url={fotoAmpliada} onClose={() => setFotoAmpliada(null)} />
    </div>
  );
}
