import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { useNow } from "../lib/useNow";
import Header from "../components/Header";
import AutoCard from "../components/AutoCard";
import PullIndicador from "../components/PullIndicador";
import { usePullToRefresh } from "../lib/usePullToRefresh";
import { guardarCacheTaller, leerCacheTaller } from "../lib/cacheTaller";

// Solo las columnas que usa la lista. El estado general del auto sale del
// estado de cada OT; para la lista no hacen falta los eventos.
const SELECT_LISTA =
  "id, patente, marca, modelo, anio, color, foto_url, cliente_nombre, fecha_ingreso, fecha_egreso, created_at, " +
  "ordenes_trabajo(id, titulo, estado, created_at), " +
  "recomendaciones(urgencia, resuelta), " +
  "peritajes(estado)";

function traerAutos() {
  return supabase.from("autos").select(SELECT_LISTA).order("fecha_ingreso", { ascending: false });
}

// La pestaña elegida se recuerda al ir y volver de la ficha.
let pestanaGuardada = "taller";

export default function Taller({ onSelectAuto, onNuevoAuto, onLogout, onPeritaje, onAjustes }) {
  const [autos, setAutos] = useState(leerCacheTaller);
  const [error, setError] = useState(null);
  const [pestana, setPestana] = useState(pestanaGuardada);
  const now = useNow();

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
    return () => { activo = false; };
  }, []);

  const pull = usePullToRefresh(async () => aplicar(await traerAutos()));

  function elegirPestana(p) {
    pestanaGuardada = p;
    setPestana(p);
  }

  const enTaller = (autos || []).filter((a) => !a.fecha_egreso);
  const entregados = (autos || [])
    .filter((a) => a.fecha_egreso)
    .sort((a, b) => new Date(b.fecha_egreso) - new Date(a.fecha_egreso));
  const lista = pestana === "taller" ? enTaller : entregados;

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

        {error && <p style={{ color: "#EF4444" }}>Error: {error}</p>}

        {!error && autos === null && (
          <div style={S.spinnerWrap}><p style={{ color: "#A3A3A3" }}>Cargando...</p></div>
        )}

        {autos && lista.length === 0 && (
          <div style={S.emptyState}>
            <p>{pestana === "taller" ? "No hay autos en el taller." : "Todavía no se entregó ningún auto."}</p>
          </div>
        )}

        {lista.map((auto) => (
          <AutoCard
            key={auto.id}
            auto={auto}
            now={now}
            onClick={() => onSelectAuto(auto.id)}
            onPeritaje={() => onPeritaje(auto.id)}
          />
        ))}
      </div>

      <div style={S.fabBar}>
        <div style={S.fabInner}>
          <button style={S.btnPrimary} onClick={onNuevoAuto}>+ Ingresar auto</button>
        </div>
      </div>
    </div>
  );
}
