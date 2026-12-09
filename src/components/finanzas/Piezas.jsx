import { F } from "../../styles";

// Piezas chicas de la pantalla Finanzas.

export function Card({ titulo, accion, children, style }) {
  return (
    <div style={{ ...F.card, ...style }}>
      {(titulo || accion) && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
          {titulo && <p style={{ ...F.tarjetaLabel, color: "#F97316", letterSpacing: 1.2 }}>{titulo}</p>}
          {accion}
        </div>
      )}
      {children}
    </div>
  );
}

// Tarjeta de un número grande (Resumen).
// Con onClick se despliega su detalle (abierta = marcada en naranja).
export function Tarjeta({ label, valor, color, sub, children, onClick, abierta }) {
  return (
    <div
      style={{ ...F.card, cursor: onClick ? "pointer" : "default", ...(abierta ? { border: "1px solid #F97316" } : null) }}
      onClick={onClick}
      role={onClick ? "button" : undefined}
    >
      <p style={F.tarjetaLabel}>
        {label}
        {onClick && <span style={{ float: "right", color: abierta ? "#F97316" : undefined }}>{abierta ? "▴" : "▾"}</span>}
      </p>
      <p style={F.tarjetaValor(color)}>{valor}</p>
      {sub && <p style={F.tarjetaSub}>{sub}</p>}
      {children}
    </div>
  );
}

export function Barra({ pct, color }) {
  return (
    <div style={F.barra}>
      <div style={F.barraRelleno(pct, color)} />
    </div>
  );
}

// Renglón "texto ........ número".
export function Fila({ texto, valor, color, sub, onClick }) {
  return (
    <div style={{ ...F.fila, cursor: onClick ? "pointer" : "default" }} onClick={onClick}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={F.filaTexto}>{texto}</div>
        {sub && <div style={{ ...F.tarjetaSub, fontSize: 11.5, marginTop: 2 }}>{sub}</div>}
      </div>
      <span style={{ ...F.num, color: color || F.num.color }}>{valor}</span>
    </div>
  );
}

// Tabla ancha con scroll horizontal dentro de su caja.
// columnas: [{ titulo, derecha, render(fila), total }]
export function Tabla({ columnas, filas, minWidth = 560, conTotal = false, onFila, vacio = "Sin datos." }) {
  if (filas.length === 0) return <p style={F.tarjetaSub}>{vacio}</p>;
  return (
    <div style={F.tablaWrap} data-no-swipe>
      <table style={F.tabla(minWidth)}>
        <thead>
          <tr>
            {columnas.map((c, i) => (
              <th key={i} style={F.th(c.derecha)}>{c.titulo}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, j) => (
            <tr key={f.id || j} onClick={onFila ? () => onFila(f) : undefined} style={{ cursor: onFila ? "pointer" : "default" }}>
              {columnas.map((c, i) => (
                <td key={i} style={F.td(c.derecha)}>{c.render(f)}</td>
              ))}
            </tr>
          ))}
        </tbody>
        {conTotal && (
          <tfoot>
            <tr>
              {columnas.map((c, i) => (
                <td key={i} style={F.tdTotal(c.derecha)}>{c.total ?? ""}</td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
