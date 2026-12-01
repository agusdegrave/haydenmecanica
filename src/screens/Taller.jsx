import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { useNow } from "../lib/useNow";
import EstadoOtBadge from "../components/EstadoOtBadge";
import Header from "../components/Header";
import PullIndicador from "../components/PullIndicador";
import { usePullToRefresh } from "../lib/usePullToRefresh";

function ultimaOt(auto) {
  const ots = auto.ordenes_trabajo || [];
  if (ots.length === 0) return null;
  return [...ots].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
}

function tieneRecomendacionUrgente(auto) {
  return (auto.recomendaciones || []).some((r) => r.urgencia === "urgente" && !r.resuelta);
}

// Última lista cargada: al volver del detalle se muestra al instante y se
// refresca por detrás, en vez de dejar la pantalla en "Cargando..." cada vez.
let cacheAutos = null;

// Solo las columnas que usa la lista (antes traía todo, incluidas las notas
// de cada evento de cada OT de cada auto).
const SELECT_LISTA =
  "id, patente, marca, modelo, cliente_nombre, created_at, " +
  "ordenes_trabajo(id, titulo, estado, created_at, ot_eventos(tipo, created_at)), " +
  "recomendaciones(urgencia, resuelta)";

function traerAutos() {
  return supabase.from("autos").select(SELECT_LISTA).order("created_at", { ascending: false });
}

export default function Taller({ onSelectAuto, onNuevoAuto, onLogout }) {
  const [autos, setAutos] = useState(cacheAutos);
  const [error, setError] = useState(null);
  const now = useNow();

  function aplicar({ data, error }) {
    if (error) setError(error.message);
    else {
      setError(null);
      cacheAutos = data;
      setAutos(data);
    }
  }

  useEffect(() => {
    let activo = true;
    traerAutos().then((res) => { if (activo) aplicar(res); });
    return () => { activo = false; };
  }, []);

  const pull = usePullToRefresh(async () => aplicar(await traerAutos()));

  return (
    <div style={S.app}>
      <Header title="Autos en el taller" subtitle="Hayden Mecánica" onLogout={onLogout} />
      <PullIndicador {...pull} />
      <div style={S.page}>
        {error && <p style={{ color: "#EF4444" }}>Error: {error}</p>}

        {!error && autos === null && (
          <div style={S.spinnerWrap}><p style={{ color: "#A3A3A3" }}>Cargando...</p></div>
        )}

        {autos && autos.length === 0 && (
          <div style={S.emptyState}>
            <p>No hay autos cargados todavía.</p>
          </div>
        )}

        {autos && autos.map((auto) => {
          const ot = ultimaOt(auto);
          return (
            <button key={auto.id} style={{ ...S.card, position: "relative" }} onClick={() => onSelectAuto(auto.id)}>
              {tieneRecomendacionUrgente(auto) && <span style={S.alertaDot} />}
              <div style={S.cardRow}>
                <div style={S.patenteBadge}>{auto.patente?.toUpperCase()}</div>
                <div style={S.cardBody}>
                  <p style={S.rowTitle}>{auto.marca} {auto.modelo}</p>
                  <p style={S.rowSub}>{ot ? ot.titulo : "Sin orden de trabajo"}</p>
                  <p style={S.rowMeta}>{auto.cliente_nombre}</p>
                  <EstadoOtBadge ot={ot} now={now} />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div style={S.fabBar}>
        <div style={S.fabInner}>
          <button style={S.btnPrimary} onClick={onNuevoAuto}>+ Ingresar auto</button>
        </div>
      </div>
    </div>
  );
}
