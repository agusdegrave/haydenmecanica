import { useEffect, useState } from "react";
import { S, COLORS } from "../styles";
import { fmtMoney, totalAuto } from "../lib/dinero";
import { visitasAnteriores } from "../lib/visitas";
import { usePlata } from "../lib/plata";

const fmtFecha = (iso) =>
  new Date(iso).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit", year: "2-digit" });

// "Visitas anteriores": los otros ingresos de la misma patente (cada ingreso
// es una fila de `autos`). Tocar uno abre esa ficha.
export default function VisitasAnteriores({ autoId, patente, onAbrir }) {
  const [visitas, setVisitas] = useState(null);
  const verPlata = usePlata();

  useEffect(() => {
    let vivo = true;
    visitasAnteriores({ id: autoId, patente }, verPlata).then(
      (v) => vivo && setVisitas(v),
      (err) => {
        console.error("No se pudieron traer las visitas anteriores", err);
        if (vivo) setVisitas([]);
      }
    );
    return () => {
      vivo = false;
    };
  }, [autoId, patente, verPlata]);

  if (!visitas || visitas.length === 0) return null;

  return (
    <div style={S.card}>
      <p style={S.sectionTitle}>Visitas anteriores ({visitas.length})</p>
      {visitas.map((v) => {
        const trabajos = [...(v.ordenes_trabajo || [])].sort((a, b) => a.created_at.localeCompare(b.created_at));
        const resumen =
          trabajos.length === 0
            ? "Sin trabajos"
            : trabajos.length === 1
              ? trabajos[0].titulo
              : `${trabajos[0].titulo} + ${trabajos.length - 1} más`;
        return (
          <button key={v.id} type="button" style={S.filaGasto} onClick={() => onAbrir(v.id)}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ ...S.rowTitle, margin: 0 }}>{resumen}</p>
              <p style={{ ...S.rowMeta, margin: "2px 0 0" }}>
                {[
                  fmtFecha(v.fecha_ingreso),
                  v.km_ingreso != null ? `${v.km_ingreso.toLocaleString("es-AR")} km` : null,
                  v.fecha_egreso ? null : "En el taller",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            {verPlata && (
              <span style={{ fontSize: 15, fontWeight: 800, color: COLORS.text, flexShrink: 0 }}>
                {fmtMoney(totalAuto(trabajos, v.gastos))}
              </span>
            )}
            <span style={{ color: COLORS.textFaint, fontSize: 22, flexShrink: 0 }}>›</span>
          </button>
        );
      })}
    </div>
  );
}
