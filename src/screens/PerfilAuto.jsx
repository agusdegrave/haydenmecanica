import { useEffect, useState } from "react";
import { S, COLORS } from "../styles";
import Header from "../components/Header";
import Lightbox from "../components/Lightbox";
import CompartirCliente from "../components/CompartirCliente";
import PullIndicador from "../components/PullIndicador";
import { usePullToRefresh } from "../lib/usePullToRefresh";
import { useNow } from "../lib/useNow";
import { usePlata } from "../lib/plata";
import { traerPerfilAuto } from "../lib/perfilAuto";
import { ESTADO_OT, msEnTaller, otsOrdenadas } from "../lib/estadoAuto";
import { fmtEstadiaCorta, fmtFechaHora, tiempoTrabajadoNeto } from "../lib/tiempo";
import { fmtHorasMin } from "../lib/capacidad";
import { fmtMoney, totalAuto } from "../lib/dinero";
import { claveNombre } from "../lib/clientes";

// Perfil del AUTO (se abre desde Clientes): los datos del auto arriba y,
// debajo, cada vez que vino con su ingreso, egreso, tiempo, km y trabajos.
// Tocar una visita abre su ficha. El ícono de compartir manda al cliente el
// perfil (/a/:token): las visitas con lo que se hizo y las fotos, sin plata.

const cache = new Map();

function Dato({ label, valor }) {
  return (
    <div style={S.filaDato}>
      <span style={{ flexShrink: 0 }}>{label}</span>
      <span style={S.filaDatoValor}>{valor || "-"}</span>
    </div>
  );
}

const km = (n) => (n != null ? `${n.toLocaleString("es-AR")} km` : null);

export default function PerfilAuto({ patente, onBack, onAbrirVisita }) {
  const verPlata = usePlata();
  const [visitas, setVisitas] = useState(() => cache.get(patente) || null);
  const [error, setError] = useState(null);
  const [foto, setFoto] = useState(null);
  const now = useNow();

  function cargar() {
    return traerPerfilAuto(patente, verPlata).then(
      (v) => {
        cache.set(patente, v);
        setVisitas(v);
        setError(null);
      },
      (e) => setError(e.message)
    );
  }

  useEffect(() => {
    let vivo = true;
    traerPerfilAuto(patente, verPlata).then(
      (v) => {
        if (!vivo) return;
        cache.set(patente, v);
        setVisitas(v);
      },
      (e) => vivo && setError(e.message)
    );
    return () => {
      vivo = false;
    };
  }, [patente, verPlata]);

  const pull = usePullToRefresh(cargar);

  const ultimo = visitas?.[0];
  const fotoUrl = visitas?.find((v) => v.foto_url)?.foto_url;
  const kmUltimo = visitas?.find((v) => v.km_ingreso != null)?.km_ingreso;
  // Para compartir: el link de cualquier trabajo del auto sirve.
  const token = visitas?.flatMap((v) => otsOrdenadas(v)).find((o) => o.token_publico)?.token_publico;

  return (
    <div style={S.app}>
      <Header title="Perfil del auto" subtitle={patente} onBack={onBack} />
      <PullIndicador {...pull} />
      <div style={S.page}>
        {error && <p style={{ color: COLORS.danger }}>Error: {error}</p>}
        {!error && !visitas && (
          <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>
        )}
        {visitas && visitas.length === 0 && <div style={S.emptyState}><p>No encontramos este auto.</p></div>}

        {ultimo && (
          <>
            <div style={{ ...S.card, position: "relative", cursor: "default" }}>
              <div style={{ position: "absolute", top: 4, right: 4, display: "flex" }}>
                <CompartirCliente
                  token={token}
                  auto={ultimo}
                  ruta="a"
                  texto="el historial de tu"
                  titulo="Compartir el perfil con el cliente"
                />
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "center", paddingRight: 44, minWidth: 0 }}>
                {fotoUrl ? (
                  <img src={fotoUrl} style={S.fotoFicha} alt="Foto del auto" onClick={() => setFoto(fotoUrl)} />
                ) : (
                  <div style={{ ...S.fotoFicha, cursor: "default", fontSize: 28 }}>🚗</div>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ ...S.rowTitle, margin: 0 }}>
                    {[ultimo.marca, ultimo.modelo, ultimo.anio].filter(Boolean).join(" ") || "Auto sin datos"}
                  </p>
                  <div style={{ ...S.lineaFlex, marginTop: 4 }}>
                    <span style={S.patenteMini}>{ultimo.patente?.toUpperCase()}</span>
                    {ultimo.color && <span style={{ ...S.rowSub, margin: 0 }}>{ultimo.color}</span>}
                  </div>
                  <span style={{ ...S.badge(`${COLORS.accent}22`, COLORS.accent), marginTop: 6 }}>
                    {visitas.length} {visitas.length === 1 ? "visita" : "visitas"}
                  </span>
                </div>
              </div>

              <div style={{ marginTop: 12 }}>
                <Dato label="Titular" valor={ultimo.cliente_nombre} />
                <Dato label="Teléfono" valor={ultimo.cliente_telefono} />
                <Dato label="Km (último ingreso)" valor={kmUltimo != null ? kmUltimo.toLocaleString("es-AR") : null} />
                <Dato label="Origen" valor={ultimo.origenes?.nombre} />
              </div>
            </div>

            <p style={{ ...S.sectionTitle, marginTop: 20 }}>Visitas ({visitas.length})</p>

            {visitas.map((v, i) => {
              const ots = otsOrdenadas(v);
              const neto = ots.reduce((acc, o) => acc + tiempoTrabajadoNeto(o.ot_eventos || [], now), 0);
              const otroTitular = claveNombre(v.cliente_nombre) !== claveNombre(ultimo.cliente_nombre);
              return (
                <button
                  key={v.id}
                  type="button"
                  style={{ ...S.card, fontFamily: "inherit", color: COLORS.text }}
                  onClick={() => onAbrirVisita(v.id)}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, marginBottom: 6 }}>
                    <p style={{ ...S.rowTitle, flex: 1 }}>Visita {visitas.length - i}</p>
                    {!v.fecha_egreso && <span style={{ ...S.badge(`${COLORS.accent}22`, COLORS.accent), marginTop: 0 }}>En el taller</span>}
                    <span style={{ color: COLORS.textFaint, fontSize: 20, flexShrink: 0 }}>›</span>
                  </div>
                  <Dato label="Ingreso" valor={fmtFechaHora(v.fecha_ingreso)} />
                  <Dato label="Egreso" valor={v.fecha_egreso ? fmtFechaHora(v.fecha_egreso) : "Todavía en el taller"} />
                  <Dato label="Tiempo" valor={`Estadía ${fmtEstadiaCorta(msEnTaller(v, now))} · Trabajo neto ${fmtHorasMin(neto)}`} />
                  <Dato label="Km" valor={km(v.km_ingreso)} />
                  {otroTitular && <Dato label="Titular" valor={v.cliente_nombre} />}

                  <div style={{ marginTop: 8, borderTop: `1px solid ${COLORS.cardBorder}`, paddingTop: 8 }}>
                    {ots.length === 0 && <p style={{ ...S.rowMeta, margin: 0 }}>Sin trabajos cargados.</p>}
                    {ots.map((o) => {
                      const e = ESTADO_OT[o.estado] || ESTADO_OT.en_espera;
                      return (
                        <div key={o.id} style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, padding: "3px 0" }}>
                          <span style={{ ...S.rowSub, margin: 0, flex: 1, color: COLORS.text, fontWeight: 600 }}>{o.titulo}</span>
                          <span style={{ ...S.rowMeta, margin: 0, flexShrink: 0, color: e.color, fontWeight: 700 }}>{e.label}</span>
                        </div>
                      );
                    })}
                  </div>
                  {verPlata && (
                    <div style={{ ...S.totalRow, marginTop: 8 }}>
                      <span>Total</span>
                      <span>{fmtMoney(totalAuto(ots, v.gastos || []))}</span>
                    </div>
                  )}
                </button>
              );
            })}
          </>
        )}
      </div>
      <Lightbox url={foto} onClose={() => setFoto(null)} />
    </div>
  );
}
