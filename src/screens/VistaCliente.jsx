import { useEffect, useState } from "react";
import { S, COLORS } from "../styles";
import { fmtMoney } from "../lib/dinero";
import Lightbox from "../components/Lightbox";

const URGENCIA_INFO = {
  urgente: { label: "Urgente", color: COLORS.danger },
  pronto: { label: "Pronto", color: COLORS.accent },
  sugerido: { label: "Sugerido", color: COLORS.textDim },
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
            <div style={S.card}>
              <p style={S.sectionTitle}>
                {datos.auto.patente?.toUpperCase()} · {datos.auto.marca} {datos.auto.modelo}
              </p>
              <p style={S.rowTitle}>{datos.ot.titulo}</p>
              <span style={S.badge(`${COLORS.accent}22`, COLORS.accent)}>{datos.ot.estado_cliente}</span>
            </div>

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
              <p style={S.sectionTitle}>Lo que hicimos</p>
              {datos.checkpoints.length === 0 && (
                <p style={S.rowMeta}>Todavía no hay pasos registrados.</p>
              )}
              {datos.checkpoints.map((cp, i) => (
                <div
                  key={i}
                  style={{ padding: "14px 0", borderBottom: `1px solid ${COLORS.cardBorder}` }}
                >
                  <p style={{ display: "flex", alignItems: "center", gap: 8, margin: 0 }}>
                    <span style={{ color: cp.completado ? COLORS.green : COLORS.textFaint, fontWeight: 800 }}>
                      {cp.completado ? "✓" : "○"}
                    </span>
                    <span style={S.rowTitle}>{cp.titulo}</span>
                  </p>
                  {cp.nota && (
                    <p style={{ ...S.rowSub, whiteSpace: "normal", marginTop: 6 }}>{cp.nota}</p>
                  )}
                  {cp.fotos.length > 0 && (
                    <div style={S.fotoGrid}>
                      {cp.fotos.map((url, j) => (
                        <img
                          key={j}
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

            <div style={S.card}>
              <p style={S.sectionTitle}>Presupuesto</p>
              <div style={{ display: "flex", justifyContent: "space-between", ...S.rowSub }}>
                <span>Mano de obra</span>
                <span>{fmtMoney(datos.ot.mano_obra)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", ...S.rowSub, marginTop: 6 }}>
                <span>Repuestos</span>
                <span>{fmtMoney(datos.ot.repuestos_cobrados)}</span>
              </div>
              <div style={S.totalRow}>
                <span>Total</span>
                <span>{fmtMoney(datos.ot.total)}</span>
              </div>
            </div>
          </>
        )}
      </div>

      <Lightbox url={fotoAmpliada} onClose={() => setFotoAmpliada(null)} />
    </div>
  );
}
