import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { useNow } from "../lib/useNow";
import Header from "../components/Header";
import AutoCard from "../components/AutoCard";
import PullIndicador from "../components/PullIndicador";
import { usePullToRefresh } from "../lib/usePullToRefresh";
import { guardarCacheTaller, leerCacheTaller } from "../lib/cacheTaller";
import { traerDatosCapacidad } from "../lib/capacidad";
import TurnoCard from "../components/TurnoCard";
import { coincide, patenteSirve } from "../lib/clientes";

// Solo las columnas que usa la lista. El estado general del auto sale del
// estado de cada OT; para la lista no hacen falta los eventos.
const SELECT_LISTA =
  "id, patente, marca, modelo, anio, color, foto_url, cliente_nombre, fecha_ingreso, fecha_egreso, created_at, " +
  "ordenes_trabajo(id, titulo, estado, mano_obra, created_at), " +
  // Para la ganancia de los entregados (mano de obra − repuestos absorbidos).
  "gastos(tipo, total, cobrar_al_cliente, gasto_pagos(monto, cajas(tipo))), " +
  "recomendaciones(urgencia, resuelta), " +
  "peritajes(estado)";

function traerAutos() {
  return supabase.from("autos").select(SELECT_LISTA).order("fecha_ingreso", { ascending: false });
}

// La pestaña elegida se recuerda al ir y volver de la ficha.
let pestanaGuardada = "taller";

// Lo que se estaba buscando también se recuerda al ir y volver de la ficha.
let busquedaGuardada = "";

// Turnos pendientes ("Por ingresar"): se recuerdan al ir y volver.
let capacidadGuardada = null;

export default function Taller({ onSelectAuto, onNuevoAuto, onLogout, onPeritaje, onAjustes, onVerCalendario, onNuevoTurno, onIngresarTurno, verGanancia = true }) {
  const [autos, setAutos] = useState(leerCacheTaller);
  const [error, setError] = useState(null);
  const [pestana, setPestana] = useState(pestanaGuardada);
  const [busqueda, setBusqueda] = useState(busquedaGuardada);
  const now = useNow();
  const [datosCap, setDatosCap] = useState(capacidadGuardada);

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
    traerAutos().then((res) => { if (activo) aplicar(res); });
    cargarCapacidad();
    return () => { activo = false; };
  }, []);

  const pull = usePullToRefresh(async () => {
    aplicar(await traerAutos());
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
  const lista = (pestana === "taller" ? enTaller : entregados).filter(
    (a) =>
      !buscando ||
      coincide(
        busqueda,
        a.patente,
        a.cliente_nombre,
        [a.marca, a.modelo, a.anio].filter(Boolean).join(" "),
        a.color,
        ...(a.ordenes_trabajo || []).map((o) => o.titulo)
      )
  );

  return (
    <div style={S.app}>
      <Header title="Autos en el taller" subtitle="Hayden Mecánica" onLogout={onLogout} onAjustes={onAjustes} />
      <PullIndicador {...pull} />
      <div style={S.pageConTabs}>
        <div style={S.tabs}>
          <button style={S.tab(pestana === "taller")} onClick={() => elegirPestana("taller")}>
            En el taller{autos ? ` (${enTaller.length})` : ""}
          </button>
          <button style={S.tab(pestana === "entregados")} onClick={() => elegirPestana("entregados")}>
            Entregados{autos ? ` (${entregados.length})` : ""}
          </button>
        </div>

        <input
          style={{ ...S.input, marginBottom: 14 }}
          type="search"
          placeholder="Buscar patente, auto, cliente o trabajo"
          value={busqueda}
          onChange={(e) => {
            busquedaGuardada = e.target.value;
            setBusqueda(e.target.value);
          }}
          autoComplete="off"
        />

        {error && <p style={{ color: "#DC2626" }}>Error: {error}</p>}

        {!error && autos === null && (
          <div style={S.spinnerWrap}><p style={{ color: "#5F5F5F" }}>Cargando...</p></div>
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
            verGanancia={verGanancia}
          />
        ))}

        {pestana === "taller" && datosCap && !buscando && (
          <>
            <div style={{ ...S.recoHead, margin: "20px 0 12px" }}>
              <p style={{ ...S.sectionTitle, marginBottom: 0 }}>Por ingresar ({datosCap.turnos.length})</p>
              <button type="button" style={S.linkBtn} onClick={onNuevoTurno}>+ Turno</button>
            </div>
            {datosCap.turnos.length === 0 && <p style={S.rowMeta}>No hay turnos pendientes.</p>}
            {datosCap.turnos.slice(0, 10).map((t) => (
              <TurnoCard key={t.id} turno={t} onIngresar={onIngresarTurno} onCambio={cargarCapacidad} />
            ))}
            {datosCap.turnos.length > 10 && (
              <button type="button" style={{ ...S.btnSecondary, marginTop: 4 }} onClick={onVerCalendario}>
                Ver los {datosCap.turnos.length} turnos en el calendario
              </button>
            )}
          </>
        )}
      </div>

      <div style={S.fabBar}>
        <div style={S.fabInner}>
          <button style={S.btnPrimary} onClick={onNuevoAuto}>+ Ingresar auto</button>
        </div>
      </div>
    </div>
  );
}
