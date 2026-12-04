import { S, COLORS } from "../../styles";
import { PARTE_B, claveItem, itemRespondido, pideFoto, progresoB, RE_MMAA } from "../../lib/checklistPeritaje";
import { OPCIONES_DIAG, OPCIONES_ESTADO } from "../../lib/opcionesPeritaje";
import { BotonFoto, Opciones } from "./Piezas";

// Pantalla 2 del peritaje: revisión técnica. Cada ítem: Bien / Regular /
// Mal / No aplica (algunos con % o un número). Regular y Mal piden foto
// (obligatoria) y nota (opcional). Se guarda solo con cada toque.

// "05/27": se agrega la barra sola y solo se aceptan números.
function formatearMmaa(texto) {
  const d = texto.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

function ItemRevision({ sec, def, fila, ctx }) {
  const { setItem, subiendo, subir, verFoto } = ctx;
  const clave = claveItem(sec.id, def.id);
  const cambiar = (cambios) => setItem(sec.id, def.id, cambios);
  const hecho = itemRespondido(def, fila);

  async function foto(file) {
    const url = await subir(clave, file, `${sec.id}-${def.id}`);
    if (url) cambiar({ foto_url: url });
  }

  const cabecera = (
    <div style={S.itemCabecera}>
      <span style={{ color: hecho ? COLORS.green : COLORS.textFaint, fontWeight: 800, flexShrink: 0 }}>{hecho ? "✓" : "○"}</span>
      <span style={{ ...S.rowTitle, flex: 1 }}>{def.label}</span>
    </div>
  );

  if (def.tipo === "mmaa") {
    const noAplica = fila?.valor === "no_aplica";
    const nota = noAplica ? "" : fila?.nota || "";
    const invalido = nota.length === 5 && !RE_MMAA.test(nota);
    return (
      <div style={S.itemBloque}>
        {cabecera}
        <div style={{ display: "flex", gap: 6 }}>
          <input
            style={{ ...S.input, flex: 2, minWidth: 0, borderColor: invalido ? COLORS.danger : COLORS.inputBorder }}
            inputMode="numeric"
            value={nota}
            onChange={(e) => cambiar({ nota: formatearMmaa(e.target.value), valor: null })}
            placeholder="MM/AA"
          />
          <button type="button" style={{ ...S.opcion(noAplica, COLORS.textFaint), flex: 1 }} onClick={() => cambiar({ valor: "no_aplica", nota: null })}>
            No aplica
          </button>
        </div>
        {invalido && <p style={{ ...S.rowMeta, color: COLORS.danger }}>Mes entre 01 y 12</p>}
      </div>
    );
  }

  const opciones = def.tipo === "diag" ? OPCIONES_DIAG : OPCIONES_ESTADO;
  const problema = fila?.valor === "regular" || fila?.valor === "mal";

  return (
    <div style={S.itemBloque}>
      {cabecera}
      <Opciones opciones={opciones} valor={fila?.valor} onElegir={(v) => cambiar({ valor: v })} />

      {def.extra && fila?.valor !== "no_aplica" && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
          <span style={{ ...S.label, margin: 0, flexShrink: 0 }}>
            {def.extra === "pct" ? "Estado %" : def.extra.unidad === "V" ? "Voltios" : def.extra.unidad}
          </span>
          {def.extra === "pct" ? (
            <input
              style={{ ...S.input, flex: 1, minWidth: 0 }}
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              value={fila?.porcentaje ?? ""}
              onChange={(e) => {
                const t = e.target.value;
                cambiar({ porcentaje: t === "" ? null : Math.min(100, Math.max(0, Math.round(Number(t)))) });
              }}
              placeholder="0 a 100"
            />
          ) : (
            <input
              style={{ ...S.input, flex: 1, minWidth: 0 }}
              type="text"
              inputMode="decimal"
              value={fila?.numero != null ? String(fila.numero).replace(".", ",") : ""}
              onChange={(e) => {
                const t = e.target.value.replace(",", ".").replace(/[^\d.]/g, "");
                // Se guarda como número, pero se deja escribir "12," sin que se borre la coma.
                cambiar({ numero: t === "" || t === "." ? null : t.endsWith(".") ? t : Number(t) });
              }}
              placeholder={def.extra.unidad === "V" ? "13,8" : "32"}
            />
          )}
        </div>
      )}

      {problema && (
        <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
          {pideFoto(def, fila) && (
            <BotonFoto url={fila?.foto_url} subiendo={subiendo[clave]} requerida onArchivo={foto} onVer={verFoto} />
          )}
          <input
            style={S.input}
            value={fila?.nota || ""}
            onChange={(e) => cambiar({ nota: e.target.value })}
            placeholder={def.tipo === "diag" ? "Códigos de falla *" : "Nota (opcional)"}
          />
        </div>
      )}
    </div>
  );
}

export default function ParteRevision({ ctx }) {
  const { items, setItem } = ctx;
  const { hechos, total } = progresoB(items);

  function seccionNoAplica(sec) {
    for (const def of sec.items) setItem(sec.id, def.id, { valor: "no_aplica", nota: null });
  }

  return (
    <>
      {/* Barra de progreso fija arriba, debajo del encabezado */}
      <div style={{ position: "sticky", top: "calc(64px + env(safe-area-inset-top))", zIndex: 50, background: "#111111", padding: "6px 0 10px", marginBottom: 6 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
          <span style={{ ...S.rowSub, margin: 0, fontWeight: 800, color: COLORS.text }}>{hechos} de {total}</span>
          <span style={{ ...S.rowMeta, margin: 0 }}>{Math.round((hechos / total) * 100)}%</span>
        </div>
        <div style={S.barraProgreso}>
          <div style={S.barraRelleno((hechos / total) * 100)} />
        </div>
      </div>

      {PARTE_B.map((sec) => {
        const hechosSec = sec.items.filter((def) => itemRespondido(def, items[claveItem(sec.id, def.id)])).length;
        const todaNoAplica = sec.items.every((def) => items[claveItem(sec.id, def.id)]?.valor === "no_aplica");
        return (
          <div key={sec.id} style={S.card}>
            <div style={{ ...S.recoHead, marginBottom: 0 }}>
              <p style={{ ...S.sectionTitle, marginBottom: 0, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {sec.titulo}
              </p>
              <span style={{ ...S.rowMeta, margin: 0, flexShrink: 0 }}>{hechosSec}/{sec.items.length}</span>
            </div>
            {sec.noAplicaEntera && (
              <button
                type="button"
                style={{ ...S.opcion(todaNoAplica, COLORS.textDim), width: "100%", marginTop: 10 }}
                onClick={() => seccionNoAplica(sec)}
              >
                {todaNoAplica ? "✓ No tiene GNC (no aplica)" : "No tiene GNC → No aplica todo"}
              </button>
            )}
            {sec.items.map((def) => (
              <ItemRevision key={def.id} sec={sec} def={def} fila={items[claveItem(sec.id, def.id)]} ctx={ctx} />
            ))}
          </div>
        );
      })}
    </>
  );
}
