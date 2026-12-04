import { useId } from "react";
import { S, COLORS } from "../../styles";
import Modal from "../Modal";
import { LETRA } from "../../lib/opcionesPeritaje";

// Piezas chicas de las pantallas del peritaje.

// Fila de botones grandes. opciones: [{ valor, label, color }].
// Tocar la opción ya elegida no la borra (evita perder datos de un toque).
export function Opciones({ opciones, valor, onElegir, deshabilitado }) {
  return (
    <div style={S.opcionesFila(opciones.length)}>
      {opciones.map((op) => (
        <button
          key={op.valor}
          type="button"
          disabled={deshabilitado}
          style={S.opcion(valor === op.valor, op.color)}
          onClick={() => valor !== op.valor && onElegir(op.valor)}
        >
          {op.label}
        </button>
      ))}
    </div>
  );
}

// Botón para sacar/elegir una foto. Si ya hay foto, muestra la miniatura.
export function BotonFoto({ url, subiendo, onArchivo, onVer, requerida, texto = "Foto", deshabilitado }) {
  const id = useId();

  function elegir(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onArchivo(file);
  }

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
      {url && (
        <img
          src={url}
          alt=""
          onClick={() => onVer?.(url)}
          style={{ width: 52, height: 52, borderRadius: 10, objectFit: "cover", flexShrink: 0, cursor: "pointer", border: `1px solid ${COLORS.cardBorder}` }}
        />
      )}
      {!deshabilitado && (
        <>
          <input id={id} type="file" accept="image/*" onChange={elegir} style={{ display: "none" }} disabled={subiendo} />
          <label
            htmlFor={id}
            style={{
              ...S.opcion(false, COLORS.accent),
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxSizing: "border-box",
              color: !url && requerida ? COLORS.accent : COLORS.textDim,
              borderColor: !url && requerida ? COLORS.accent : COLORS.inputBorder,
            }}
          >
            {subiendo ? "Subiendo foto..." : url ? `📷 Cambiar ${texto.toLowerCase()}` : `📷 ${texto}${requerida ? " *" : ""}`}
          </label>
        </>
      )}
    </div>
  );
}

// Estado del guardado automático, chiquito arriba de la pantalla.
export function EstadoGuardado({ estado }) {
  const info =
    estado === "error"
      ? { texto: "Sin conexión · se guarda en el celular y se reintenta", color: COLORS.amber }
      : estado === "guardando"
        ? { texto: "Guardando...", color: COLORS.textFaint }
        : { texto: "✓ Guardado", color: COLORS.green };
  return <p style={{ ...S.rowMeta, color: info.color, textAlign: "right", margin: "0 0 10px" }}>{info.texto}</p>;
}

// Lista de cosas que faltan para poder seguir.
export function Faltantes({ lista }) {
  if (!lista || lista.length === 0) return null;
  return (
    <div style={{ ...S.aviso, flexDirection: "column", gap: 4 }}>
      <span>Falta completar:</span>
      {lista.slice(0, 8).map((f) => (
        <span key={f} style={{ ...S.rowSub, color: COLORS.amber, margin: 0, maxWidth: "100%" }}>• {f}</span>
      ))}
      {lista.length > 8 && <span style={{ ...S.rowSub, color: COLORS.amber, margin: 0 }}>… y {lista.length - 8} más</span>}
    </div>
  );
}

// ── Formato compacto (como Peritajes Titus) ─────────────────────────────────
// Cada ítem en UN renglón: nombre a la izquierda y botones chicos a la
// derecha. Si el ítem tiene un problema, debajo va una línea chica en el
// color del estado (📷 + nota) que se toca para cargar foto y nota.

// Renglón: izquierda (nombre), derecha (inputs y botones), debajo (opcional).
export function FilaItem({ nombre, hecho, derecha, debajo }) {
  return (
    <div style={S.filaItem}>
      <div style={S.filaItemLinea}>
        {hecho !== undefined && (
          <span style={{ color: hecho ? COLORS.green : COLORS.textFaint, fontWeight: 800, flexShrink: 0, fontSize: 13 }}>
            {hecho ? "✓" : "○"}
          </span>
        )}
        <span style={S.filaItemNombre}>{nombre}</span>
        <div style={S.filaItemDerecha}>{derecha}</div>
      </div>
      {debajo}
    </div>
  );
}

// Botones chicos. opciones: [{ valor, letra, color, ancho? } | null] (null =
// hueco, para que las columnas queden alineadas con el encabezado).
// Tocar la opción ya elegida no la borra.
export function BotonesChicos({ opciones, valor, onElegir }) {
  return opciones.map((op, i) =>
    op ? (
      <button
        key={op.valor}
        type="button"
        title={op.titulo}
        style={S.botonChico(valor === op.valor, op.color, op.ancho)}
        onClick={() => valor !== op.valor && onElegir(op.valor)}
      >
        {op.letra}
      </button>
    ) : (
      <span key={`hueco-${i}`} style={S.botonHueco} />
    )
  );
}

// Encabezado de columnas de una sección (B R M N/A), alineado con los botones.
export function EncabezadoColumnas({ columnas }) {
  return (
    <div style={{ ...S.filaItemLinea, padding: "8px 0 2px" }}>
      <span style={{ flex: 1 }} />
      {columnas.map((c) => (
        <span key={c} style={S.columnaEncabezado}>{LETRA[c]}</span>
      ))}
    </div>
  );
}

// Línea chica debajo de un ítem con problema: "📷 Raspones".
export function LineaProblema({ color, texto, falta, onTocar }) {
  return (
    <button type="button" style={S.lineaProblema(falta ? COLORS.danger : color)} onClick={onTocar}>
      {texto}
    </button>
  );
}

// Cuadro para cargar foto y nota de un ítem con problema. Se guarda solo
// (cada cambio va al guardado automático).
export function DetalleItemModal({ titulo, conFoto, fotoUrl, subiendo, onFoto, nota, onNota, placeholder, onVer, onClose }) {
  return (
    <Modal title={titulo} onClose={onClose}>
      {conFoto && (
        <div style={{ marginBottom: 12 }}>
          <BotonFoto url={fotoUrl} subiendo={subiendo} requerida onArchivo={onFoto} onVer={onVer} />
        </div>
      )}
      <div style={S.field}>
        <input style={S.input} value={nota || ""} onChange={(e) => onNota(e.target.value)} placeholder={placeholder} />
      </div>
      <button type="button" style={S.btnPrimary} onClick={onClose}>
        Listo
      </button>
    </Modal>
  );
}
