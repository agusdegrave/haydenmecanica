import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { useNow } from "../lib/useNow";
import EstadoOtBadge from "../components/EstadoOtBadge";
import Header from "../components/Header";

const ORIGEN_LABEL = { particular: "Particular", titus: "Titus" };

function fmtMoney(n) {
  if (n === null || n === undefined) return "-";
  return `$${Number(n).toLocaleString("es-AR")}`;
}

export default function DetalleAuto({ autoId, onBack }) {
  const [auto, setAuto] = useState(null);
  const [error, setError] = useState(null);
  const now = useNow();

  useEffect(() => {
    let activo = true;
    async function cargar() {
      const { data, error } = await supabase
        .from("autos")
        .select("*, ordenes_trabajo(*, ot_eventos(*))")
        .eq("id", autoId)
        .single();
      if (!activo) return;
      if (error) setError(error.message);
      else setAuto(data);
    }
    cargar();
    return () => { activo = false; };
  }, [autoId]);

  const ot = auto?.ordenes_trabajo
    ? [...auto.ordenes_trabajo].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0]
    : null;

  return (
    <div style={S.app}>
      <Header title={auto ? `${auto.marca} ${auto.modelo}` : "Detalle"} subtitle={auto?.patente} onBack={onBack} />
      <div style={S.page}>
        {error && <p style={{ color: "#EF4444" }}>Error: {error}</p>}
        {!error && !auto && (
          <div style={S.spinnerWrap}><p style={{ color: "#A3A3A3" }}>Cargando...</p></div>
        )}

        {auto && (
          <>
            <div style={S.card}>
              <p style={S.sectionTitle}>Auto</p>
              <p style={S.rowTitle}>{auto.patente} · {auto.marca} {auto.modelo} {auto.anio || ""}</p>
              <p style={S.rowSub}>Km de ingreso: {auto.km_ingreso ?? "-"}</p>
              <p style={S.rowSub}>Origen: {ORIGEN_LABEL[auto.origen] || auto.origen}</p>
              {auto.notas_ingreso && <p style={S.rowMeta}>Notas: {auto.notas_ingreso}</p>}
            </div>

            <div style={S.card}>
              <p style={S.sectionTitle}>Cliente</p>
              <p style={S.rowTitle}>{auto.cliente_nombre || "-"}</p>
              <p style={S.rowSub}>{auto.cliente_telefono || "-"}</p>
            </div>

            {ot && (
              <div style={S.card}>
                <p style={S.sectionTitle}>Orden de trabajo</p>
                <p style={S.rowTitle}>{ot.titulo}</p>
                {ot.descripcion && <p style={S.rowSub}>{ot.descripcion}</p>}
                <p style={S.rowMeta}>Presupuesto: {fmtMoney(ot.presupuesto)}</p>
                <EstadoOtBadge ot={ot} now={now} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
