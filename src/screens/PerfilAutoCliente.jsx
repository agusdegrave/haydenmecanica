import { useEffect, useState } from "react";
import { S, COLORS } from "../styles";
import Lightbox from "../components/Lightbox";

// Perfil del auto para el cliente (/a/:token), sin login: los datos del auto
// y cada vez que vino al taller, con lo que se le hizo y las fotos. Sin plata.

const fmtDia = (iso) =>
  new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Argentina/Buenos_Aires" });

function Dato({ label, valor }) {
  return (
    <div style={S.filaDato}>
      <span style={{ flexShrink: 0 }}>{label}</span>
      <span style={S.filaDatoValor}>{valor || "-"}</span>
    </div>
  );
}

export default function PerfilAutoCliente({ token }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [foto, setFoto] = useState(null);

  useEffect(() => {
    let activo = true;
    fetch(`/api/a/${token}`)
      .then((r) => {
        if (!r.ok) throw new Error(r.status === 404 ? "No encontramos este link." : "No se pudo cargar.");
        return r.json();
      })
      .then(
        (d) => activo && setDatos(d),
        (e) => activo && setError(e.message)
      );
    return () => {
      activo = false;
    };
  }, [token]);

  const auto = datos?.auto;
  const visitas = datos?.visitas || [];

  return (
    <div style={S.app}>
      <div style={S.header}>
        <div style={S.logoBox}>H</div>
        <div style={{ minWidth: 0 }}>
          <h1 style={S.headerTitle}>Hayden Mecánica</h1>
          <p style={S.headerSub}>Historial de tu auto</p>
        </div>
      </div>

      <div style={S.page}>
        {error && <p style={{ color: COLORS.danger, textAlign: "center", marginTop: 40 }}>{error}</p>}
        {!error && !datos && (
          <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>
        )}

        {datos && (
          <>
            {auto.foto_url && (
              <img src={auto.foto_url} style={S.fotoGrande} alt="Foto del auto" onClick={() => setFoto(auto.foto_url)} />
            )}

            <div style={{ ...S.card, cursor: "default" }}>
              <p style={{ ...S.sectionTitle, marginBottom: 6 }}>Tu auto</p>
              <p style={S.rowTitle}>{[auto.marca, auto.modelo, auto.anio].filter(Boolean).join(" ") || "Auto"}</p>
              <p style={S.rowSub}>{[auto.patente?.toUpperCase(), auto.color].filter(Boolean).join(" · ")}</p>
              <div style={{ marginTop: 10 }}>
                <Dato label="Km (último ingreso)" valor={auto.km != null ? auto.km.toLocaleString("es-AR") : null} />
                <Dato label="Veces que vino al taller" valor={String(visitas.length)} />
              </div>
            </div>

            {visitas.map((v, i) => (
              <div key={i} style={{ ...S.card, cursor: "default" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, marginBottom: 6 }}>
                  <p style={{ ...S.sectionTitle, marginBottom: 0, flex: 1 }}>Visita {visitas.length - i}</p>
                  {v.en_taller && <span style={{ ...S.badge(`${COLORS.accent}22`, COLORS.accent), marginTop: 0 }}>En el taller</span>}
                </div>
                <Dato label="Ingresó" valor={fmtDia(v.fecha_ingreso)} />
                <Dato label="Se entregó" valor={v.fecha_egreso ? fmtDia(v.fecha_egreso) : "Todavía en el taller"} />
                <Dato label="Km" valor={v.km != null ? v.km.toLocaleString("es-AR") : null} />

                {v.trabajos.length === 0 && <p style={{ ...S.rowMeta, marginTop: 10 }}>Sin trabajos cargados.</p>}
                {v.trabajos.map((t, j) => (
                  <div key={j} style={{ marginTop: 12, paddingTop: 12, borderTop: `1px solid ${COLORS.cardBorder}` }}>
                    <p style={S.rowTitle}>{t.titulo}</p>
                    <span style={S.badge(`${t.terminado ? COLORS.green : COLORS.accent}22`, t.terminado ? COLORS.green : COLORS.accent)}>
                      {t.terminado ? "✓ " : ""}
                      {t.estado_cliente}
                    </span>
                    {t.checkpoints.map((cp, k) => (
                      <div key={k} style={{ paddingTop: 10 }}>
                        <p style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, minWidth: 0 }}>
                          <span style={{ color: cp.completado ? COLORS.green : COLORS.textFaint, fontWeight: 800, flexShrink: 0 }}>
                            {cp.completado ? "✓" : "○"}
                          </span>
                          <span style={{ ...S.rowSub, margin: 0, color: COLORS.text, fontWeight: 700 }}>{cp.titulo}</span>
                        </p>
                        {cp.nota && <p style={{ ...S.rowSub, whiteSpace: "normal", marginTop: 4 }}>{cp.nota}</p>}
                        {cp.fotos.length > 0 && (
                          <div style={S.fotoGrid}>
                            {cp.fotos.map((url, m) => (
                              <img key={m} src={url} style={S.fotoThumb} loading="lazy" onClick={() => setFoto(url)} alt="Foto del trabajo realizado" />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </>
        )}
      </div>

      <Lightbox url={foto} onClose={() => setFoto(null)} />
    </div>
  );
}
