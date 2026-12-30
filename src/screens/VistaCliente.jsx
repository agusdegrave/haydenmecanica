import { useEffect, useState } from "react";
import { S, COLORS } from "../styles";
import { fmtMoney } from "../lib/dinero";
import Lightbox from "../components/Lightbox";
import { FOTOS_GENERALES, colorPuntaje, labelZona } from "../lib/checklistPeritaje";
import { fmtFechaHoraLarga } from "../lib/tiempo";

const URGENCIA_INFO = {
  urgente: { label: "Urgente", color: COLORS.danger },
  pronto: { label: "Pronto", color: COLORS.accent },
  sugerido: { label: "Sugerido", color: COLORS.textDim },
};

const filaMonto = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  ...S.rowSub,
  marginTop: 6,
};

// Cómo entró el auto: puntaje, fotos, daños marcados y el PDF firmado.
function EstadoIngreso({ ingreso, onVerFoto }) {
  const fotos = FOTOS_GENERALES.map((g) => ({ ...g, url: ingreso.fotos.find((f) => f.tipo === g.tipo)?.url })).filter(
    (f) => f.url
  );
  return (
    <div style={S.card}>
      <p style={S.sectionTitle}>Estado de ingreso</p>
      <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 12 }}>
        <div style={{ textAlign: "center", flexShrink: 0 }}>
          <p style={{ fontSize: 34, fontWeight: 900, margin: 0, color: colorPuntaje(ingreso.puntaje) }}>{ingreso.puntaje ?? "-"}</p>
          <p style={{ ...S.rowMeta, margin: 0 }}>sobre 100</p>
        </div>
        <div style={{ minWidth: 0 }}>
          <p style={S.rowTitle}>Estado general del auto</p>
          <p style={S.rowSub}>Peritaje firmado el {fmtFechaHoraLarga(ingreso.firmado_at)}</p>
        </div>
      </div>

      {fotos.length > 0 && (
        <div style={S.fotoGrid}>
          {fotos.map((f) => (
            <div key={f.tipo} style={{ ...S.fotoTile, borderStyle: "solid" }} onClick={() => onVerFoto(f.url)}>
              <img src={f.url} alt={f.label} style={S.fotoTileImg} />
              <span style={S.fotoTileEtiqueta}>{f.label}</span>
            </div>
          ))}
        </div>
      )}

      <p style={{ ...S.rowSub, fontWeight: 700, color: COLORS.text, marginTop: 14 }}>
        Daños marcados al ingresar ({ingreso.danios.length})
      </p>
      {ingreso.danios.length === 0 && <p style={S.rowMeta}>Sin daños de carrocería.</p>}
      {ingreso.danios.map((d, i) => (
        <div key={i} style={{ ...S.checkpointRow, gap: 10 }}>
          <img
            src={d.url}
            alt=""
            onClick={() => onVerFoto(d.url)}
            style={{ width: 52, height: 52, borderRadius: 10, objectFit: "cover", flexShrink: 0, cursor: "pointer" }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={S.rowTitle}>{d.zona ? labelZona(d.zona) : d.nota || "Daño"}</p>
            {d.zona && <p style={S.rowSub}>{d.nota || "-"}</p>}
          </div>
        </div>
      ))}

      {ingreso.pdf_url && (
        <a
          href={ingreso.pdf_url}
          target="_blank"
          rel="noreferrer"
          style={{ ...S.btnSecondary, display: "block", textAlign: "center", textDecoration: "none", boxSizing: "border-box", marginTop: 14 }}
        >
          📄 Ver peritaje firmado (PDF)
        </a>
      )}
    </div>
  );
}

export default function VistaCliente({ token }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [fotoAmpliada, setFotoAmpliada] = useState(null);

  useEffect(() => {
    let activo = true;
    async function cargar() {
      try {
        const r = await fetch(`/api/c/${token}`);
        if (!r.ok) throw new Error(r.status === 404 ? "No encontramos este link." : "No se pudo cargar.");
        const data = await r.json();
        if (activo) setDatos(data);
      } catch (err) {
        if (activo) setError(err.message);
      }
    }
    cargar();
    return () => { activo = false; };
  }, [token]);

  const auto = datos?.auto;

  return (
    <div style={S.app}>
      <div style={S.header}>
        <div style={S.logoBox}>H</div>
        <div style={{ minWidth: 0 }}>
          <h1 style={S.headerTitle}>Hayden Mecánica</h1>
        </div>
      </div>

      <div style={S.page}>
        {error && <p style={{ color: "#DC2626", textAlign: "center", marginTop: 40 }}>{error}</p>}
        {!error && !datos && (
          <div style={S.spinnerWrap}><p style={{ color: "#5F5F5F" }}>Cargando...</p></div>
        )}

        {datos && (
          <>
            {auto.foto_url && (
              <img
                src={auto.foto_url}
                style={S.fotoGrande}
                alt="Foto del auto"
                onClick={() => setFotoAmpliada(auto.foto_url)}
              />
            )}

            <div style={S.card}>
              <p style={{ ...S.sectionTitle, marginBottom: 6 }}>Tu auto</p>
              <p style={S.rowTitle}>
                {[auto.marca, auto.modelo, auto.anio].filter(Boolean).join(" ")}
              </p>
              <p style={S.rowSub}>
                {[auto.patente?.toUpperCase(), auto.color].filter(Boolean).join(" · ")}
              </p>
            </div>

            {datos.estado_ingreso && (
              <EstadoIngreso ingreso={datos.estado_ingreso} onVerFoto={setFotoAmpliada} />
            )}

            {datos.trabajos.map((t, i) => (
              <div key={i} style={S.card}>
                <p style={{ ...S.sectionTitle, marginBottom: 6 }}>
                  Trabajo {datos.trabajos.length > 1 ? `${i + 1} de ${datos.trabajos.length}` : ""}
                </p>
                <p style={S.rowTitle}>{t.titulo}</p>
                <span
                  style={S.badge(
                    `${t.terminado ? COLORS.green : COLORS.accent}22`,
                    t.terminado ? COLORS.green : COLORS.accent
                  )}
                >
                  {t.terminado ? "✓ " : ""}{t.estado_cliente}
                </span>

                {t.checkpoints.length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    {t.checkpoints.map((cp, j) => (
                      <div
                        key={j}
                        style={{ padding: "12px 0", borderBottom: `1px solid ${COLORS.cardBorder}` }}
                      >
                        <p style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, minWidth: 0 }}>
                          <span style={{ color: cp.completado ? COLORS.green : COLORS.textFaint, fontWeight: 800, flexShrink: 0 }}>
                            {cp.completado ? "✓" : "○"}
                          </span>
                          <span style={S.rowTitle}>{cp.titulo}</span>
                        </p>
                        {cp.nota && (
                          <p style={{ ...S.rowSub, whiteSpace: "normal", marginTop: 6 }}>{cp.nota}</p>
                        )}
                        {cp.fotos.length > 0 && (
                          <div style={S.fotoGrid}>
                            {cp.fotos.map((url, k) => (
                              <img
                                key={k}
                                src={url}
                                style={S.fotoThumb}
                                onClick={() => setFotoAmpliada(url)}
                                alt="Foto del trabajo realizado"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ ...filaMonto, marginTop: 12 }}>
                  <span>Mano de obra</span>
                  <span style={{ flexShrink: 0 }}>{fmtMoney(t.mano_obra)}</span>
                </div>
                {(t.repuestos || []).map((r, j) => (
                  <div key={j} style={filaMonto}>
                    <span style={S.lineaRecortada}>{r.concepto}</span>
                    <span style={{ flexShrink: 0, color: r.pago_el_cliente && !r.monto ? "#16A34A" : undefined }}>{r.pago_el_cliente && !r.monto ? "Lo pagó el cliente" : fmtMoney(r.monto)}</span>
                  </div>
                ))}
              </div>
            ))}

            {datos.recomendaciones.length > 0 && (
              <div style={S.card}>
                <p style={S.sectionTitle}>Recomendaciones</p>
                {datos.recomendaciones.map((r, i) => {
                  const info = URGENCIA_INFO[r.urgencia] || URGENCIA_INFO.sugerido;
                  return (
                    <div key={i} style={S.recoRow}>
                      <span style={{ ...S.badge(`${info.color}22`, info.color), marginTop: 0 }}>
                        {info.label}
                      </span>
                      <p style={S.recoTexto}>{r.texto}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <div style={S.card}>
              <p style={S.sectionTitle}>Presupuesto</p>
              {datos.trabajos.map((t, i) => (
                <div key={i} style={filaMonto}>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{t.titulo}</span>
                  <span style={{ flexShrink: 0 }}>{fmtMoney(t.total)}</span>
                </div>
              ))}
              {(datos.otros_repuestos || []).map((r, i) => (
                <div key={`r${i}`} style={filaMonto}>
                  <span style={S.lineaRecortada}>{r.concepto}</span>
                  <span style={{ flexShrink: 0, color: r.pago_el_cliente && !r.monto ? "#16A34A" : undefined }}>{r.pago_el_cliente && !r.monto ? "Lo pagó el cliente" : fmtMoney(r.monto)}</span>
                </div>
              ))}
              <div style={S.totalRow}>
                <span>Total</span>
                <span>{fmtMoney(datos.total)}</span>
              </div>
            </div>

            <a
              href={`/a/${token}`}
              style={{ ...S.btnSecondary, display: "block", textAlign: "center", textDecoration: "none", boxSizing: "border-box" }}
            >
              Ver el historial de tu auto
            </a>
          </>
        )}
      </div>

      <Lightbox url={fotoAmpliada} onClose={() => setFotoAmpliada(null)} />
    </div>
  );
}
