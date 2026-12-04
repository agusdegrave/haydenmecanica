import { useId } from "react";
import { S, COLORS } from "../../styles";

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
