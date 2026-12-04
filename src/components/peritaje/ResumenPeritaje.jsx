import { S, COLORS } from "../../styles";
import {
  FOTOS_GENERALES,
  NIVELES_NAFTA,
  PARTE_A,
  PARTE_B,
  claveItem,
  colorPuntaje,
  esProblema,
  labelZona,
  textoExtra,
  textoValor,
  VALOR_INFO,
} from "../../lib/checklistPeritaje";

// Resumen del peritaje para mostrarle al cliente antes de firmar (y para ver
// uno ya firmado): puntaje, próximo service, fotos, daños, pertenencias y lo
// que está Regular o Mal. Con `editable` se pueden tocar el próximo service y
// las observaciones.

function Dato({ label, valor }) {
  return (
    <div style={S.filaDato}>
      <span style={{ flexShrink: 0 }}>{label}</span>
      <span style={S.filaDatoValor}>{valor || "-"}</span>
    </div>
  );
}

function Miniatura({ url, onVer }) {
  if (!url) return null;
  return (
    <img
      src={url}
      alt=""
      onClick={() => onVer(url)}
      style={{ width: 52, height: 52, borderRadius: 10, objectFit: "cover", flexShrink: 0, cursor: "pointer" }}
    />
  );
}

export default function ResumenPeritaje({ campos, items, fotos, puntaje, verFoto, editable, setCampo }) {
  const danios = fotos.filter((f) => f.tipo === "danio");
  const nafta = NIVELES_NAFTA.find((n) => n.valor === campos.nivel_nafta)?.label;
  const observados = PARTE_B.flatMap((sec) =>
    sec.items
      .map((def) => ({ def, sec, fila: items[claveItem(sec.id, def.id)] }))
      .filter(({ def, fila }) => def.tipo !== "mmaa" && esProblema(fila))
  ).sort((a, b) => (a.fila.valor === "mal" ? 0 : 1) - (b.fila.valor === "mal" ? 0 : 1));

  return (
    <>
      <div style={{ ...S.card, display: "flex", gap: 12, alignItems: "stretch", cursor: "default" }}>
        <div style={{ flex: 1, minWidth: 0, textAlign: "center" }}>
          <p style={S.statLabel}>Estado general</p>
          <p style={{ fontSize: 40, fontWeight: 900, margin: 0, color: colorPuntaje(puntaje) }}>{puntaje ?? "-"}</p>
          <p style={{ ...S.rowMeta, margin: 0 }}>sobre 100</p>
        </div>
        <div style={{ flex: 1.3, minWidth: 0, display: "flex", flexDirection: "column", justifyContent: "center" }}>
          <p style={S.statLabel}>Próximo service (km)</p>
          {editable ? (
            <input
              style={{ ...S.input, fontWeight: 800 }}
              type="number"
              inputMode="numeric"
              value={campos.proximo_service_km ?? ""}
              onChange={(e) =>
                setCampo({ proximo_service_km: e.target.value === "" ? null : Math.max(0, Math.round(Number(e.target.value))) })
              }
            />
          ) : (
            <p style={S.statValue(COLORS.accent)}>
              {campos.proximo_service_km != null ? `${campos.proximo_service_km.toLocaleString("es-AR")} km` : "-"}
            </p>
          )}
        </div>
      </div>

      <div style={{ ...S.card, cursor: "default" }}>
        <p style={S.sectionTitle}>Fotos de ingreso</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
          {FOTOS_GENERALES.map((g) => {
            const f = fotos.find((x) => x.tipo === g.tipo);
            return (
              <div key={g.tipo} style={{ ...S.fotoTile, borderStyle: "solid" }} onClick={() => f && verFoto(f.url)}>
                {f ? <img src={f.url} alt={g.label} style={S.fotoTileImg} /> : <span>Sin foto</span>}
                <span style={S.fotoTileEtiqueta}>{g.label}</span>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 10 }}>
          <Dato label="Km" valor={campos.km != null ? Number(campos.km).toLocaleString("es-AR") : null} />
          <Dato label="Nafta" valor={nafta} />
          <Dato label="Testigos" valor={campos.testigos_tablero?.trim() || "Ninguno"} />
        </div>
      </div>

      <div style={{ ...S.card, cursor: "default" }}>
        <p style={S.sectionTitle}>Daños marcados ({danios.length})</p>
        {danios.length === 0 && <p style={S.rowMeta}>Sin daños de carrocería.</p>}
        {danios.map((d) => (
          <div key={d.id} style={{ ...S.checkpointRow, gap: 10 }}>
            <Miniatura url={d.url} onVer={verFoto} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={S.rowTitle}>{d.zona ? labelZona(d.zona) : d.nota || "Daño"}</p>
              {d.zona && <p style={S.rowSub}>{d.nota || "-"}</p>}
            </div>
          </div>
        ))}
      </div>

      {PARTE_A.map((sec) => (
        <div key={sec.id} style={{ ...S.card, cursor: "default" }}>
          <p style={{ ...S.sectionTitle, marginBottom: 6 }}>{sec.titulo}</p>
          {sec.items.map((def) => {
            const fila = items[claveItem(sec.id, def.id)];
            let v = textoValor(def, fila);
            if (fila?.nota?.trim() && (def.tipo === "cristal" || def.siPideFoto)) v += ` · ${fila.nota.trim()}`;
            const conFoto = fila?.foto_url && ((def.tipo === "cristal" && fila.valor === "regular") || (def.siPideFoto && fila.valor === "si"));
            return (
              <div key={def.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Dato label={def.label} valor={v} />
                </div>
                {conFoto && <Miniatura url={fila.foto_url} onVer={verFoto} />}
              </div>
            );
          })}
        </div>
      ))}

      <div style={{ ...S.card, cursor: "default" }}>
        <p style={S.sectionTitle}>A revisar ({observados.length})</p>
        {observados.length === 0 && <p style={S.rowMeta}>Todo lo revisado está bien.</p>}
        {observados.map(({ def, sec, fila }) => {
          const info = VALOR_INFO[fila.valor];
          const extra = textoExtra(def, fila);
          return (
            <div key={`${sec.id}.${def.id}`} style={{ ...S.checkpointRow, gap: 10 }}>
              <Miniatura url={fila.foto_url} onVer={verFoto} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={S.rowTitle}>
                  {def.label}
                  {extra ? ` (${extra})` : ""}
                </p>
                <p style={S.rowSub}>{fila.nota?.trim() ? `${sec.titulo} · ${fila.nota.trim()}` : sec.titulo}</p>
              </div>
              <span style={{ ...S.badge(`${info.color}22`, info.color), marginTop: 0, flexShrink: 0 }}>{info.label}</span>
            </div>
          );
        })}
      </div>

      <div style={{ ...S.card, cursor: "default" }}>
        <p style={S.sectionTitle}>Observaciones</p>
        {editable ? (
          <textarea
            style={S.textarea}
            value={campos.observaciones || ""}
            onChange={(e) => setCampo({ observaciones: e.target.value })}
            placeholder="Lo que quieras que quede escrito en la foja (opcional)"
          />
        ) : (
          <p style={{ ...S.recoTexto, margin: 0 }}>{campos.observaciones?.trim() || "Sin observaciones."}</p>
        )}
      </div>
    </>
  );
}
