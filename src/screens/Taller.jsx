import { lazy, Suspense, useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S, COLORS } from "../styles";
import { useNow } from "../lib/useNow";
import { usePlata } from "../lib/plata";
import Header from "../components/Header";
import AutoCard from "../components/AutoCard";
import PullIndicador from "../components/PullIndicador";
import { usePullToRefresh } from "../lib/usePullToRefresh";
import { guardarCacheTaller, leerCacheTaller } from "../lib/cacheTaller";
import { traerDatosCapacidad } from "../lib/capacidad";
import TurnoCard from "../components/TurnoCard";
import { coincide, patenteSirve } from "../lib/clientes";

// El formulario de gasto se baja recién al usarlo.
const GastoModal = lazy(() => import("../components/GastoModal"));

// Solo las columnas que usa la lista. El estado general del auto sale del
// estado de cada OT; para la lista no hacen falta los eventos.
const selectLista = (verPlata) =>
  "id, patente, marca, modelo, anio, color, foto_url, cliente_nombre, notas_ingreso, fecha_ingreso, fecha_egreso, created_at, " +
  // token_publico: para compartir el link del cliente desde la tarjeta.
  `ordenes_trabajo(id, titulo, descripcion, estado, ${verPlata ? "mano_obra, " : ""}token_publico, created_at), ` +
  // Para la ganancia de los entregados (mano de obra − repuestos absorbidos).
  (verPlata ? "gastos(tipo, total, cobrar_al_cliente, gasto_pagos(monto, cajas(tipo))), " : "") +
  "recomendaciones(urgencia, resuelta), " +
  "peritajes(estado)";

function traerAutos(verPlata) {
  return supabase.from("autos").select(selectLista(verPlata)).order("fecha_ingreso", { ascending: false });
}

// La pestaña elegida (taller | ingresar | entregados) se recuerda al ir y
// volver de la ficha.
let pestanaGuardada = "taller";

// Lo que se estaba buscando también se recuerda al ir y volver de la ficha.
let busquedaGuardada = "";

// Turnos pendientes ("Por ingresar"): se recuerdan al ir y volver.
let capacidadGuardada = null;

export default function Taller({ onSelectAuto, onNuevoAuto, onLogout, onPeritaje, onAjustes, onVerCalendario, onNuevoTurno, onIngresarTurno }) {
  const verPlata = usePlata();
  const [autos, setAutos] = useState(leerCacheTaller);
  const [error, setError] = useState(null);
  const [pestana, setPestana] = useState(pestanaGuardada);
  const [busqueda, setBusqueda] = useState(busquedaGuardada);
  const now = useNow();
  const [datosCap, setDatosCap] = useState(capacidadGuardada);
  // El ayudante no tiene la pestaña Caja: carga los gastos desde acá.
  const [cargandoGasto, setCargandoGasto] = useState(false);

  function cargarCapacidad() {
    return traerDatosCapacidad().then(
      (d) => {
        capacidadGuardada = d;
        setDatosCap(d);
      },
      (err) => console.error("No se pudieron traer los turnos", err)
    );
  }

  function aplicar({ data, error }) {
    if (error) setError(error.message);
    else {
      setError(null);
      guardarCacheTaller(data);
      setAutos(data);
    }
  }

  useEffect(() => {
    let activo = true;
    traerAutos(verPlata).then((res) => { if (activo) aplicar(res); });
    cargarCapacidad();
    return () => { activo = false; };
  }, [verPlata]);

  const pull = usePullToRefresh(async () => {
    aplicar(await traerAutos(verPlata));
    await cargarCapacidad();
  });

  function elegirPestana(p) {
    pestanaGuardada = p;
    setPestana(p);
  }

  const enTaller = (autos || []).filter((a) => !a.fecha_egreso);
  const entregados = (autos || [])
    .filter((a) => a.fecha_egreso)
    .sort((a, b) => new Date(b.fecha_egreso) - new Date(a.fecha_egreso));
  // La patente es el auto: cada tarjeta es UNA visita. Si vino más de una
  // vez, la tarjeta dice "Visita 2 de 3" (no son autos duplicados).
  const visitaDe = new Map();
  const porPatente = new Map();
  for (const a of autos || []) {
    if (!patenteSirve(a.patente)) continue;
    if (!porPatente.has(a.patente)) porPatente.set(a.patente, []);
    porPatente.get(a.patente).push(a);
  }
  for (const lista of porPatente.values()) {
    if (lista.length < 2) continue;
    [...lista]
      .sort((x, y) => new Date(x.fecha_ingreso) - new Date(y.fecha_ingreso))
      .forEach((a, i) => visitaDe.set(a.id, { n: i + 1, total: lista.length }));
  }

  // Buscador: patente, marca, modelo, color, cliente o algún trabajo.
  const buscando = busqueda.trim().length > 0;
  const lista = (pestana === "entregados" ? entregados : enTaller).filter(
    (a) =>
      !buscando ||
      coincide(
        busqueda,
        a.patente,
        a.cliente_nombre,
        [a.marca, a.modelo, a.anio].filter(Boolean).join(" "),
        a.color,
        a.notas_ingreso,
        ...(a.ordenes_trabajo || []).flatMap((o) => [o.titulo, o.descripcion])
      )
  );
  // Pestaña "Por ingresar": los turnos pendientes, con el mismo buscador.
  const turnosPendientes = datosCap?.turnos || [];
  const turnos = turnosPendientes.filter(
    (t) =>
      !buscando ||
      coincide(busqueda, t.patente, t.cliente_nombre, [t.marca, t.modelo].filter(Boolean).join(" "), t.descripcion)
  );
  // Tres pestañas en el ancho del celular: cada una ocupa lo que mide su texto.
  const tab = (p) => ({
    ...S.tab(pestana === p),
    flex: "1 1 auto",
    fontSize: 13,
    padding: "10px 4px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    minWidth: 0,
  });

  return (
    <div style={S.app}>
      <Header title="Autos en el taller" subtitle="Hayden Mecánica" onLogout={onLogout} onAjustes={onAjustes} />
      <PullIndicador {...pull} />
      <div style={S.pageConTabs}>
        <div style={{ ...S.tabs, gap: 4 }}>
          <button style={tab("taller")} onClick={() => elegirPestana("taller")}>
            En taller{autos ? ` (${enTaller.length})` : ""}
          </button>
          <button style={tab("ingresar")} onClick={() => elegirPestana("ingresar")}>
            Por ingresar{datosCap ? ` (${turnosPendientes.length})` : ""}
          </button>
          <button style={tab("entregados")} onClick={() => elegirPestana("entregados")}>
            Entregados{autos ? ` (${entregados.length})` : ""}
          </button>
        </div>

        <div style={{ position: "relative", marginBottom: 12 }}>
          <svg
            width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={COLORS.textFaint} strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
            style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            style={S.buscadorLista}
            type="search"
            placeholder="Buscar patente, auto o cliente"
            value={busqueda}
            onChange={(e) => {
              busquedaGuardada = e.target.value;
              setBusqueda(e.target.value);
            }}
            autoComplete="off"
          />
        </div>

        {pestana !== "ingresar" && (
          <>
            {error && <p style={{ color: COLORS.danger }}>Error: {error}</p>}

            {!error && autos === null && (
              <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>
            )}

            {autos && lista.length === 0 && (
              <div style={S.emptyState}>
                <p>
                  {buscando
                    ? `Ningún auto ${pestana === "taller" ? "en el taller" : "entregado"} coincide con la búsqueda.`
                    : pestana === "taller"
                      ? "No hay autos en el taller."
                      : "Todavía no se entregó ningún auto."}
                </p>
              </div>
            )}

            {lista.map((auto) => (
              <AutoCard
                key={auto.id}
                auto={auto}
                now={now}
                onClick={() => onSelectAuto(auto.id)}
                onPeritaje={() => onPeritaje(auto.id)}
                visita={visitaDe.get(auto.id) || null}
              />
            ))}
          </>
        )}

        {pestana === "ingresar" && (
          <>
            <div style={{ ...S.recoHead, margin: "2px 0 12px" }}>
              <p style={{ ...S.rowMeta, margin: 0 }}>Turnos pendientes, por fecha</p>
              <button type="button" style={{ ...S.linkBtn, fontSize: 14, flexShrink: 0 }} onClick={onNuevoTurno}>+ Turno</button>
            </div>

            {!datosCap && (
              <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>
            )}

            {datosCap && turnos.length === 0 && (
              <div style={S.emptyState}>
                <p>{buscando ? "Ningún turno coincide con la búsqueda." : "No hay turnos pendientes."}</p>
              </div>
            )}

            {turnos.slice(0, 30).map((t) => (
              <TurnoCard key={t.id} turno={t} lista onIngresar={onIngresarTurno} onCambio={cargarCapacidad} />
            ))}
            {turnos.length > 30 && (
              <button type="button" style={{ ...S.btnSecondary, marginTop: 4 }} onClick={onVerCalendario}>
                Ver los {turnos.length} turnos en el calendario
              </button>
            )}
          </>
        )}
      </div>

      <div style={S.fabBar}>
        <div style={{ ...S.fabInner, display: "flex", gap: 10 }}>
          {!verPlata && (
            <button
              style={{ ...S.btnSecondary, width: "auto", flexShrink: 0, padding: "14px 18px", background: COLORS.card, whiteSpace: "nowrap" }}
              onClick={() => setCargandoGasto(true)}
            >
              + Gasto
            </button>
          )}
          <button style={S.btnPrimary} onClick={onNuevoAuto}>+ Ingresar auto</button>
        </div>
      </div>

      {cargandoGasto && (
        <Suspense fallback={null}>
          <GastoModal onClose={() => setCargandoGasto(false)} onGuardado={() => setCargandoGasto(false)} />
        </Suspense>
      )}
    </div>
  );
}
