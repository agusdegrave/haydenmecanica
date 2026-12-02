import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S, COLORS } from "../styles";
import { useNow } from "../lib/useNow";
import { fmtMoney, totalOt } from "../lib/dinero";
import { formatDuracion, formatEstadia, fmtFechaHora, tiempoTrabajadoNeto } from "../lib/tiempo";
import { ESTADO_OT, estadoAuto, msEnTaller, otsOrdenadas } from "../lib/estadoAuto";
import Header from "../components/Header";
import Recomendaciones from "../components/Recomendaciones";
import CompartirCliente from "../components/CompartirCliente";
import PullIndicador from "../components/PullIndicador";
import Lightbox from "../components/Lightbox";
import OtFormModal from "../components/OtFormModal";
import { usePullToRefresh } from "../lib/usePullToRefresh";

// Ficha del AUTO: el auto es el centro y cada orden de trabajo es un trabajo
// dentro de él. Desde acá se abre cada OT (cronómetro, checkpoints, repuestos).
const SELECT_FICHA =
  "*, origenes(nombre), " +
  "ordenes_trabajo(id, titulo, estado, mano_obra, repuestos_cobrados, token_publico, created_at, ot_eventos(tipo, created_at), repuestos(costo)), " +
  "recomendaciones(*)";

function traerAuto(autoId) {
  return supabase.from("autos").select(SELECT_FICHA).eq("id", autoId).single();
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

export default function FichaAuto({ autoId, onBack, onAbrirOt }) {
  const [auto, setAuto] = useState(() => cacheFichas.get(autoId) || null);
  const [error, setError] = useState(null);
  const [agregandoOt, setAgregandoOt] = useState(false);
  const [fotoAmpliada, setFotoAmpliada] = useState(null);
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
    traerAuto(autoId).then((res) => { if (activo) aplicar(res); });
    return () => { activo = false; };
    // aplicar solo usa setters y autoId
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoId]);

  async function cargar() {
    aplicar(await traerAuto(autoId));
  }

  const pull = usePullToRefresh(cargar);

  const ots = auto ? otsOrdenadas(auto) : [];
  const estado = auto ? estadoAuto(auto) : null;
  const entregado = Boolean(auto?.fecha_egreso);

  // Resumen de plata de todo el auto
  const sumaManoObra = ots.reduce((acc, o) => acc + Number(o.mano_obra || 0), 0);
  const sumaRepuestosCobrados = ots.reduce((acc, o) => acc + Number(o.repuestos_cobrados || 0), 0);
  const totalCobrar = sumaManoObra + sumaRepuestosCobrados;
  const costoRepuestos = ots.reduce(
    (acc, o) => acc + (o.repuestos || []).reduce((a, r) => a + Number(r.costo || 0), 0),
    0
  );
  const ganancia = totalCobrar - costoRepuestos;

  const titulo = auto ? [auto.marca, auto.modelo].filter(Boolean).join(" ") || "Auto" : "Auto";

  return (
    <div style={S.app}>
      <Header title={titulo} subtitle={auto?.patente?.toUpperCase()} onBack={onBack} />
      <PullIndicador {...pull} />
      <div style={S.page}>
        {error && <p style={{ color: "#EF4444" }}>Error: {error}</p>}
        {!error && !auto && (
          <div style={S.spinnerWrap}><p style={{ color: "#A3A3A3" }}>Cargando...</p></div>
        )}

        {auto && (
          <>
            {auto.foto_url ? (
              <img
                src={auto.foto_url}
                style={S.fotoGrande}
                alt="Foto del auto"
                onClick={() => setFotoAmpliada(auto.foto_url)}
              />
            ) : (
              <div style={{ ...S.fotoGrandeVacia, cursor: "default" }}>
                <span style={{ fontSize: 44 }}>🚗</span>
                <span>Sin foto</span>
              </div>
            )}

            <div style={S.card}>
              <p style={S.rowTitle}>
                {[auto.marca, auto.modelo, auto.anio].filter(Boolean).join(" ") || "Auto sin datos"}
              </p>
              <div style={S.lineaFlex}>
                <span style={S.patenteMini}>{auto.patente?.toUpperCase()}</span>
                {auto.color && <span style={{ ...S.rowSub, margin: 0 }}>{auto.color}</span>}
              </div>
              <span style={S.badge(`${estado.color}22`, estado.color)}>{estado.label}</span>

              <div style={{ marginTop: 12 }}>
                <Dato label="Titular" valor={auto.cliente_nombre} />
                <Dato label="Teléfono" valor={auto.cliente_telefono} />
                <Dato label="Km de ingreso" valor={auto.km_ingreso != null ? auto.km_ingreso.toLocaleString("es-AR") : null} />
                <Dato label="Origen" valor={auto.origenes?.nombre} />
                <Dato label="Ingreso" valor={fmtFechaHora(auto.fecha_ingreso)} />
                {entregado && <Dato label="Egreso" valor={fmtFechaHora(auto.fecha_egreso)} />}
                <Dato label="Tiempo en el taller" valor={formatEstadia(msEnTaller(auto, now))} />
              </div>
              {auto.notas_ingreso && (
                <p style={{ ...S.rowMeta, whiteSpace: "normal", marginTop: 8 }}>Notas: {auto.notas_ingreso}</p>
              )}
            </div>

            <CompartirCliente token={ots[0]?.token_publico} auto={auto} />

            <div style={S.card}>
              <p style={S.sectionTitle}>Trabajos ({ots.length})</p>

              {ots.length === 0 && <p style={S.rowMeta}>Todavía no hay órdenes de trabajo.</p>}

              {ots.map((ot) => {
                const info = ESTADO_OT[ot.estado] || ESTADO_OT.en_espera;
                const trabajado = tiempoTrabajadoNeto(ot.ot_eventos || [], now);
                return (
                  <button
                    key={ot.id}
                    onClick={() => onAbrirOt(ot.id)}
                    style={{
                      ...S.checkpointRow,
                      width: "100%",
                      background: "none",
                      border: "none",
                      borderBottom: `1px solid ${COLORS.cardBorder}`,
                      textAlign: "left",
                      cursor: "pointer",
                      fontFamily: "inherit",
                      padding: "12px 0",
                    }}
                  >
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={S.rowTitle}>{ot.titulo}</p>
                      <p style={S.rowSub}>
                        MO {fmtMoney(ot.mano_obra)} + Rep. {fmtMoney(ot.repuestos_cobrados)} = {fmtMoney(totalOt(ot))}
                      </p>
                      <div style={{ ...S.lineaFlex, marginTop: 6 }}>
                        <span style={{ ...S.badge(`${info.color}22`, info.color), marginTop: 0, flexShrink: 0 }}>
                          {info.label}
                        </span>
                        {trabajado > 0 && (
                          <span style={{ ...S.rowMeta, margin: 0 }}>⏱ {formatDuracion(trabajado)} trabajado</span>
                        )}
                      </div>
                    </div>
                    <span style={{ color: COLORS.textFaint, fontSize: 22, flexShrink: 0 }}>›</span>
                  </button>
                );
              })}

              {!entregado && (
                <button style={{ ...S.btnSecondary, marginTop: 14 }} onClick={() => setAgregandoOt(true)}>
                  + Agregar orden de trabajo
                </button>
              )}
            </div>

            <div style={S.card}>
              <p style={S.sectionTitle}>Resumen del auto</p>
              <div style={S.statGrid}>
                <div style={S.statTile}>
                  <p style={S.statLabel}>Mano de obra</p>
                  <p style={S.statValue()}>{fmtMoney(sumaManoObra)}</p>
                </div>
                <div style={S.statTile}>
                  <p style={S.statLabel}>Repuestos cobrados</p>
                  <p style={S.statValue()}>{fmtMoney(sumaRepuestosCobrados)}</p>
                </div>
                <div style={S.statTile}>
                  <p style={S.statLabel}>Costo real repuestos</p>
                  <p style={S.statValue(COLORS.textDim)}>-{fmtMoney(costoRepuestos)}</p>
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
            </div>

            <Recomendaciones
              autoId={auto.id}
              recomendaciones={auto.recomendaciones || []}
              onChange={(recomendaciones) => setAuto((prev) => ({ ...prev, recomendaciones }))}
            />
          </>
        )}
      </div>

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
