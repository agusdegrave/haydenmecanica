import { S, COLORS } from "../styles";
import { claveNombre } from "../lib/clientes";

// Sugerencias al cargar un auto o un turno: mientras se escribe la patente
// aparecen los autos que ya vinieron; mientras se escribe el nombre, los
// clientes que ya tenemos (y, al elegir uno, sus autos). Todo sale de `autos`
// (una sola consulta, se recuerda mientras la app está abierta).

const MAX = 5;
const sinEspacios = (t) => claveNombre(t).replace(/\s/g, "");

function tituloAuto(auto) {
  const u = auto.ultimo;
  return [u.marca, u.modelo, u.anio].filter(Boolean).join(" ") || "Auto sin datos";
}

const caja = {
  border: `1px solid ${COLORS.cardBorder}`,
  borderRadius: 12,
  background: COLORS.card,
  marginTop: 6,
  overflow: "hidden",
};
const fila = (primera) => ({
  display: "flex",
  alignItems: "center",
  gap: 10,
  width: "100%",
  minHeight: 46,
  padding: "8px 12px",
  background: "none",
  border: "none",
  borderTop: primera ? "none" : `1px solid ${COLORS.cardBorder}`,
  cursor: "pointer",
  textAlign: "left",
  fontFamily: "inherit",
  minWidth: 0,
});
const titulo = { ...S.rowMeta, margin: 0, padding: "8px 12px 0", fontWeight: 700 };

function FilaAuto({ auto, primera, onElegir, conCliente = true }) {
  return (
    <button type="button" style={fila(primera)} onClick={() => onElegir(auto)}>
      <span style={S.patenteMini}>{auto.patente || "S/P"}</span>
      <span style={{ ...S.rowTitle, flex: 1, fontSize: 14 }}>
        {tituloAuto(auto)}
        {conCliente && auto.ultimo.cliente_nombre ? (
          <span style={{ fontWeight: 600, color: COLORS.textDim }}> · {auto.ultimo.cliente_nombre.trim()}</span>
        ) : null}
      </span>
      <span style={{ color: COLORS.accent, fontSize: 13, fontWeight: 800, flexShrink: 0 }}>Usar</span>
    </button>
  );
}

// Debajo del campo Patente. Desde 2 letras; se esconde cuando la patente
// escrita ya es exactamente la de un auto conocido (ahí ya se completó).
export function SugerenciasPatente({ texto, autos, onElegir }) {
  const q = sinEspacios(texto);
  if (q.length < 2) return null;
  const lista = autos.filter((a) => a.patente && sinEspacios(a.patente).includes(q));
  if (lista.length === 0 || lista.some((a) => sinEspacios(a.patente) === q)) return null;
  return (
    <div style={caja}>
      <p style={titulo}>Autos que ya vinieron</p>
      {lista.slice(0, MAX).map((a, i) => (
        <FilaAuto key={a.patente} auto={a} primera={i === 0} onElegir={onElegir} />
      ))}
    </div>
  );
}

// Debajo del campo Nombre. Mientras se escribe: clientes que coinciden. Con el
// nombre de un cliente ya elegido (o escrito igual): sus autos, para elegir
// cuál trae.
export function SugerenciasCliente({ texto, clientes, patenteActual = "", onElegirCliente, onElegirAuto }) {
  const q = claveNombre(texto);
  if (q.length < 2) return null;
  const exacto = clientes.find((c) => claveNombre(c.nombre) === q);
  if (exacto) {
    const autos = exacto.autos.filter((a) => a.patente);
    // Con una patente ya escrita (de él o nueva) no hace falta preguntar.
    if (autos.length === 0 || patenteActual.length >= 6) return null;
    return (
      <div style={caja}>
        <p style={titulo}>Autos de {exacto.nombre}: ¿cuál trae?</p>
        {autos.slice(0, 8).map((a, i) => (
          <FilaAuto key={a.patente} auto={a} primera={i === 0} onElegir={(auto) => onElegirAuto(auto, exacto)} conCliente={false} />
        ))}
      </div>
    );
  }
  const lista = clientes.filter((c) => c.nombre !== "Sin nombre" && claveNombre(c.nombre).includes(q));
  if (lista.length === 0) return null;
  return (
    <div style={caja}>
      <p style={titulo}>Clientes que ya tenemos</p>
      {lista.slice(0, MAX).map((c, i) => (
        <button key={c.clave} type="button" style={fila(i === 0)} onClick={() => onElegirCliente(c)}>
          <span style={{ ...S.rowTitle, flex: 1, fontSize: 14 }}>
            {c.nombre}
            <span style={{ fontWeight: 600, color: COLORS.textDim }}>
              {" "}· {c.autos.length} {c.autos.length === 1 ? "auto" : "autos"}
              {c.telefono ? ` · ${c.telefono}` : ""}
            </span>
          </span>
          <span style={{ color: COLORS.accent, fontSize: 13, fontWeight: 800, flexShrink: 0 }}>Usar</span>
        </button>
      ))}
    </div>
  );
}
