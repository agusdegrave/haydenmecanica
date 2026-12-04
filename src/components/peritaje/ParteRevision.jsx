import { useState } from "react";
import { S, COLORS } from "../../styles";
import { PARTE_B, VALOR_INFO, claveItem, itemRespondido, pideFoto, progresoB, RE_MMAA } from "../../lib/checklistPeritaje";
import { LETRA, OPCIONES_DIAG, OPCIONES_ESTADO } from "../../lib/opcionesPeritaje";
import { BotonesChicos, DetalleItemModal, EncabezadoColumnas, FilaItem, LineaProblema } from "./Piezas";

// Pantalla 2 del peritaje: revisión técnica. Cada ítem en UN renglón: nombre
// y botones chicos B / R / M / N/A (algunos con % o un número antes). Regular
// y Mal piden foto (obligatoria) y nota (opcional): se cargan tocando la línea
// de debajo. Se guarda solo con cada toque.

// "05/27": se agrega la barra sola y solo se aceptan números.
function formatearMmaa(texto) {
  const d = texto.replace(/\D/g, "").slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
}

// Columnas (B R M N/A) que usa cada tipo de ítem.
function columnasDe(def) {
  if (def.tipo === "diag") return ["bien", "regular"];
  if (def.tipo === "mmaa") return ["no_aplica"];
  return ["bien", "regular", "mal", "no_aplica"];
}

const ORDEN_COLUMNAS = ["bien", "regular", "mal", "no_aplica"];

// Columnas de una sección: las que use algún ítem, en orden.
function columnasSeccion(sec) {
  const usadas = new Set(sec.items.flatMap(columnasDe));
  return ORDEN_COLUMNAS.filter((c) => usadas.has(c));
}

function ItemRevision({ sec, def, fila, ctx, columnas }) {
  const { setItem, subiendo, subir, verFoto } = ctx;
  const [detalleAbierto, setDetalleAbierto] = useState(false);
  const clave = claveItem(sec.id, def.id);
  const cambiar = (cambios) => setItem(sec.id, def.id, cambios);
  const hecho = itemRespondido(def, fila);

  async function foto(file) {
    const url = await subir(clave, file, `${sec.id}-${def.id}`);
    if (url) cambiar({ foto_url: url });
  }

  // Botones en las columnas de la sección (huecos donde el ítem no tiene esa opción).
  const propias = columnasDe(def);
  const etiquetas = def.tipo === "diag" ? OPCIONES_DIAG : OPCIONES_ESTADO;
  const opciones = columnas.map((c) => {
    if (!propias.includes(c)) return null;
    const op = etiquetas.find((o) => o.valor === c) || OPCIONES_ESTADO.find((o) => o.valor === c);
    return { valor: c, letra: LETRA[c], color: op.color, titulo: op.label };
  });

  if (def.tipo === "mmaa") {
    const noAplica = fila?.valor === "no_aplica";
    const nota = noAplica ? "" : fila?.nota || "";
    const invalido = nota.length === 5 && !RE_MMAA.test(nota);
    return (
      <FilaItem
        nombre={def.label}
        hecho={hecho}
        derecha={
          <>
            <input
              style={{ ...S.inputChico, width: 66, borderColor: invalido ? COLORS.danger : COLORS.inputBorder }}
              inputMode="numeric"
              value={nota}
              onChange={(e) => cambiar({ nota: formatearMmaa(e.target.value), valor: null })}
              placeholder="MM/AA"
            />
            <BotonesChicos opciones={opciones} valor={fila?.valor} onElegir={() => cambiar({ valor: "no_aplica", nota: null })} />
          </>
        }
        debajo={invalido && <p style={{ ...S.rowMeta, color: COLORS.danger, margin: "4px 0 0" }}>Mes entre 01 y 12</p>}
      />
    );
  }

  const problema = fila?.valor === "regular" || fila?.valor === "mal";
  const conFoto = pideFoto(def, fila);
  const color = VALOR_INFO[fila?.valor]?.color;
  const nota = fila?.nota?.trim();

  // Al pasar a R o M sin foto, se abre directo el cuadro de foto y nota.
  function elegir(v) {
    const antesProblema = problema;
    cambiar({ valor: v });
    const ahoraProblema = v === "regular" || v === "mal";
    const necesitaFoto = def.tipo !== "diag";
    if (ahoraProblema && !antesProblema && (necesitaFoto ? !fila?.foto_url : !nota)) setDetalleAbierto(true);
  }

  let textoLinea = null;
  let falta = false;
  if (problema) {
    if (def.tipo === "diag") {
      falta = !nota;
      textoLinea = nota ? `✎ ${nota}` : "✎ Faltan los códigos de falla";
    } else if (conFoto && !fila?.foto_url) {
      falta = true;
      textoLinea = `📷 Falta la foto${nota ? ` · ${nota}` : ""}`;
    } else {
      textoLinea = `📷 ${nota || "Agregar nota"}`;
    }
  }

  const extra =
    def.extra && fila?.valor !== "no_aplica" ? (
      def.extra === "pct" ? (
        <input
          style={S.inputChico}
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          value={fila?.porcentaje ?? ""}
          onChange={(e) => {
            const t = e.target.value;
            cambiar({ porcentaje: t === "" ? null : Math.min(100, Math.max(0, Math.round(Number(t)))) });
          }}
          placeholder="%"
          aria-label="Estado %"
        />
      ) : (
        <input
          style={S.inputChico}
          type="text"
          inputMode="decimal"
          value={fila?.numero != null ? String(fila.numero).replace(".", ",") : ""}
          onChange={(e) => {
            const t = e.target.value.replace(",", ".").replace(/[^\d.]/g, "");
            // Se guarda como número, pero se deja escribir "12," sin que se borre la coma.
            cambiar({ numero: t === "" || t === "." ? null : t.endsWith(".") ? t : Number(t) });
          }}
          placeholder={def.extra.unidad}
          aria-label={def.extra.unidad === "V" ? "Voltios" : def.extra.unidad}
        />
      )
    ) : null;

  return (
    <>
      <FilaItem
        nombre={def.label}
        hecho={hecho}
        derecha={
          <>
            {extra}
            <BotonesChicos opciones={opciones} valor={fila?.valor} onElegir={elegir} />
          </>
        }
        debajo={
          textoLinea && <LineaProblema color={color} texto={textoLinea} falta={falta} onTocar={() => setDetalleAbierto(true)} />
        }
      />
      {detalleAbierto && (
        <DetalleItemModal
          titulo={def.label}
          conFoto={def.tipo !== "diag"}
          fotoUrl={fila?.foto_url}
          subiendo={subiendo[clave]}
          onFoto={foto}
          nota={fila?.nota}
          onNota={(t) => cambiar({ nota: t })}
          placeholder={def.tipo === "diag" ? "Códigos de falla *" : "Qué tiene (ej. Raspones)"}
          onVer={verFoto}
          onClose={() => setDetalleAbierto(false)}
        />
      )}
    </>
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
            <EncabezadoColumnas columnas={columnasSeccion(sec)} />
            {sec.items.map((def) => (
              <ItemRevision
                key={def.id}
                sec={sec}
                def={def}
                fila={items[claveItem(sec.id, def.id)]}
                ctx={ctx}
                columnas={columnasSeccion(sec)}
              />
            ))}
          </div>
        );
      })}
    </>
  );
}
