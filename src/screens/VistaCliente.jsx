import { useEffect, useState } from "react";
import { S, COLORS } from "../styles";
import { fmtMoney } from "../lib/dinero";
import Lightbox from "../components/Lightbox";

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
        {error && <p style={{ color: "#EF4444", textAlign: "center", marginTop: 40 }}>{error}</p>}
        {!error && !datos && (
          <div style={S.spinnerWrap}><p style={{ color: "#A3A3A3" }}>Cargando...</p></div>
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
                <div style={filaMonto}>
                  <span>Repuestos</span>
                  <span style={{ flexShrink: 0 }}>{fmtMoney(t.repuestos_cobrados)}</span>
                </div>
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
              <div style={S.totalRow}>
                <span>Total</span>
                <span>{fmtMoney(datos.total)}</span>
              </div>
            </div>
          </>
        )}
      </div>

      <Lightbox url={fotoAmpliada} onClose={() => setFotoAmpliada(null)} />
    </div>
  );
}
