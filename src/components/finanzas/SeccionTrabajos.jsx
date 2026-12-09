import { useState } from "react";
import { S, F, COLORS } from "../../styles";
import { fmtHoras, fmtPlata, nombreTipo, porHora } from "../../lib/finanzas";
import { fmtHorasNum } from "../../lib/capacidad";
import { Card, Tabla } from "./Piezas";

// Todos los trabajos de los autos entregados en el mes, con filtro por tipo.
export default function SeccionTrabajos({ res, onAbrirAuto }) {
  const [tipo, setTipo] = useState(""); // "" = todos, "sin_tipo", o el id
  const tiposDelMes = res.porTipo.map((t) => t.tipoId || "sin_tipo");
  const filas = res.trabajos.filter((t) => !tipo || (t.tipoId || "sin_tipo") === tipo);
  const tot = filas.reduce(
    (acc, t) => ({ horasMs: acc.horasMs + t.horasMs, manoObra: acc.manoObra + t.manoObra }),
    { horasMs: 0, manoObra: 0 }
  );

  return (
    <Card titulo={`Trabajos de los autos entregados (${filas.length})`}>
      <div style={{ ...S.field, maxWidth: 320 }}>
        <label style={S.label}>Tipo de trabajo</label>
        <select style={S.select} value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Todos</option>
          {tiposDelMes.map((k) => (
            <option key={k} value={k}>{nombreTipo(k === "sin_tipo" ? null : k)}</option>
          ))}
        </select>
      </div>
      <Tabla
        minWidth={840}
        conTotal
        vacio="No hay trabajos de autos entregados este mes."
        filas={filas}
        onFila={(t) => onAbrirAuto?.(t.auto.id)}
        columnas={[
          { titulo: "Auto", render: (t) => [t.auto.patente?.toUpperCase(), t.auto.modelo].filter(Boolean).join(" · "), total: "Total" },
          { titulo: "Trabajo", render: (t) => t.titulo },
          { titulo: "Tipo", render: (t) => nombreTipo(t.tipoId) },
          { titulo: "Horas", derecha: true, render: (t) => fmtHoras(t.horasMs), total: fmtHoras(tot.horasMs) },
          {
            titulo: "Estimado vs real",
            derecha: true,
            render: (t) =>
              t.horasEstimadas == null ? (
                <span style={{ color: COLORS.textFaint }}>sin estimar</span>
              ) : (
                <span style={{ color: t.horasMs > t.horasEstimadas * 3_600_000 ? COLORS.danger : COLORS.green }}>
                  {fmtHorasNum(t.horasEstimadas)} / {fmtHoras(t.horasMs)}
                </span>
              ),
          },
          { titulo: "Mano de obra", derecha: true, render: (t) => fmtPlata(t.manoObra), total: fmtPlata(tot.manoObra) },
          { titulo: "$ / hora", derecha: true, render: (t) => fmtPlata(porHora(t.manoObra, t.horasMs)), total: fmtPlata(porHora(tot.manoObra, tot.horasMs)) },
        ]}
      />
      <p style={{ ...F.tarjetaSub, marginTop: 10 }}>Las horas son el tiempo neto del cronómetro de cada trabajo.</p>
    </Card>
  );
}
