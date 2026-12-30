import { useEffect, useMemo, useState } from "react";
import { S, COLORS } from "../styles";
import Header from "../components/Header";
import PullIndicador from "../components/PullIndicador";
import { usePullToRefresh } from "../lib/usePullToRefresh";
import { fmtFecha } from "../lib/tiempo";
import { armarAutos, armarClientes, coincide, traerIngresos } from "../lib/clientes";

// Pestaña Clientes: todos los autos que atendimos y sus dueños. Un cliente
// con varios autos va en una sola tarjeta con todos sus autos juntos.
// Tocar un auto abre su perfil (todas sus visitas); sin patente, su ficha.

// Se recuerdan al ir y volver de la ficha.
let vistaGuardada = "clientes";
let busquedaGuardada = "";
let ingresosGuardados = null;

function textoVisitas(auto) {
  const n = auto.visitas.length;
  return `${n} ${n === 1 ? "visita" : "visitas"} · última ${fmtFecha(auto.ultimo.fecha_ingreso)}`;
}

function FilaAuto({ auto, onAbrir, mostrarCliente = false }) {
  const u = auto.ultimo;
  const titulo = [u.marca, u.modelo, u.anio].filter(Boolean).join(" ") || "Auto sin datos";
  return (
    <button
      type="button"
      onClick={() => onAbrir(auto)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        width: "100%",
        padding: "10px 0",
        background: "none",
        border: "none",
        borderTop: `1px solid ${COLORS.cardBorder}`,
        cursor: "pointer",
        textAlign: "left",
        fontFamily: "inherit",
        minWidth: 0,
      }}
    >
      <span style={S.patenteMini}>{auto.patente || "S/P"}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ ...S.rowTitle, display: "block", fontSize: 14 }}>
          {titulo}
          {u.color ? <span style={{ fontWeight: 600, color: COLORS.textDim }}> · {u.color}</span> : null}
        </span>
        <span style={{ ...S.rowMeta, display: "block" }}>
          {mostrarCliente ? `${(u.cliente_nombre || "Sin nombre").trim()} · ` : ""}
          {textoVisitas(auto)}
        </span>
      </span>
      {auto.enTaller && <span style={S.badge(`${COLORS.accent}22`, COLORS.accent)}>En el taller</span>}
      <span style={{ color: COLORS.textFaint, fontSize: 18, flexShrink: 0 }}>›</span>
    </button>
  );
}

function TarjetaCliente({ cliente, onAbrir }) {
  const varios = cliente.autos.length > 1;
  return (
    <div style={{ ...S.card, cursor: "default", padding: "12px 14px 4px", ...(varios ? { borderColor: `${COLORS.accent}66` } : null) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, marginBottom: 8 }}>
        <p style={{ ...S.rowTitle, flex: 1 }}>{cliente.nombre}</p>
        {varios && (
          <span style={S.badge(`${COLORS.accent}22`, COLORS.accent)}>{cliente.autos.length} autos</span>
        )}
      </div>
      {cliente.telefono && (
        <a href={`tel:${cliente.telefono}`} style={{ ...S.rowMeta, display: "block", margin: "-4px 0 8px", color: COLORS.textDim, textDecoration: "none" }}>
          📞 {cliente.telefono}
        </a>
      )}
      {cliente.autos.map((a) => (
        <FilaAuto key={a.patente || a.ultimo.id} auto={a} onAbrir={onAbrir} />
      ))}
    </div>
  );
}

export default function Clientes({ onAbrirAuto, onAbrirPerfil }) {
  // Patentes de relleno ("000000") no sirven para juntar visitas: va la ficha.
  const abrir = (auto) =>
    auto.patente && auto.patente.length >= 6 && !/^(.)\1+$/.test(auto.patente) ? onAbrirPerfil(auto.patente) : onAbrirAuto(auto.ultimo.id);
  const [ingresos, setIngresos] = useState(ingresosGuardados);
  const [error, setError] = useState(null);
  const [vista, setVista] = useState(vistaGuardada);
  const [busqueda, setBusqueda] = useState(busquedaGuardada);

  function cargar() {
    return traerIngresos().then(
      (data) => {
        ingresosGuardados = data;
        setIngresos(data);
        setError(null);
      },
      (e) => setError(e.message)
    );
  }

  useEffect(() => {
    let activo = true;
    traerIngresos().then(
      (data) => {
        if (!activo) return;
        ingresosGuardados = data;
        setIngresos(data);
        setError(null);
      },
      (e) => activo && setError(e.message)
    );
    return () => {
      activo = false;
    };
  }, []);

  const pull = usePullToRefresh(cargar);

  const clientes = useMemo(() => (ingresos ? armarClientes(ingresos) : []), [ingresos]);
  const autos = useMemo(
    () =>
      ingresos
        ? armarAutos(ingresos).sort((a, b) => new Date(b.ultimo.fecha_ingreso) - new Date(a.ultimo.fecha_ingreso))
        : [],
    [ingresos]
  );

  const clientesFiltrados = clientes.filter(
    (c) =>
      coincide(busqueda, c.nombre, c.telefono) ||
      c.autos.some((a) => coincide(busqueda, a.patente, a.ultimo.marca, a.ultimo.modelo))
  );
  const autosFiltrados = autos.filter((a) =>
    coincide(busqueda, a.patente, a.ultimo.marca, a.ultimo.modelo, a.ultimo.cliente_nombre, a.ultimo.cliente_telefono)
  );

  function elegirVista(v) {
    vistaGuardada = v;
    setVista(v);
  }

  return (
    <div style={S.app}>
      <Header
        title="Clientes"
        subtitle={ingresos ? `${clientes.length} clientes · ${autos.length} autos` : "Hayden Mecánica"}
      />
      <PullIndicador {...pull} />
      <div style={S.pageConTabs}>
        <div style={S.tabs}>
          <button style={S.tab(vista === "clientes")} onClick={() => elegirVista("clientes")}>
            Clientes{ingresos ? ` (${clientes.length})` : ""}
          </button>
          <button style={S.tab(vista === "autos")} onClick={() => elegirVista("autos")}>
            Autos{ingresos ? ` (${autos.length})` : ""}
          </button>
        </div>

        <input
          style={{ ...S.input, marginBottom: 14 }}
          type="search"
          placeholder="Buscar nombre, teléfono o patente"
          value={busqueda}
          onChange={(e) => {
            busquedaGuardada = e.target.value;
            setBusqueda(e.target.value);
          }}
        />

        {error && <p style={{ color: COLORS.danger }}>Error: {error}</p>}
        {!error && ingresos === null && (
          <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>
        )}

        {ingresos && vista === "clientes" && (
          <>
            {clientesFiltrados.length === 0 && (
              <div style={S.emptyState}><p>{busqueda ? "No hay clientes con esa búsqueda." : "Todavía no hay clientes."}</p></div>
            )}
            {clientesFiltrados.map((c) => (
              <TarjetaCliente key={c.clave} cliente={c} onAbrir={abrir} />
            ))}
          </>
        )}

        {ingresos && vista === "autos" && (
          <>
            {autosFiltrados.length === 0 && (
              <div style={S.emptyState}><p>{busqueda ? "No hay autos con esa búsqueda." : "Todavía no hay autos."}</p></div>
            )}
            {autosFiltrados.length > 0 && (
              <div style={{ ...S.card, cursor: "default", padding: "0 14px" }}>
                {autosFiltrados.map((a, idx) => (
                  <div key={a.patente || a.ultimo.id} style={idx === 0 ? { marginTop: -1 } : null}>
                    <FilaAuto auto={a} onAbrir={abrir} mostrarCliente />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
