import { S } from "../styles";
import { fmtHora } from "../lib/tiempo";

const LABEL = {
  iniciar: () => "Inició trabajo",
  pausar: () => "Pausó",
  reanudar: () => "Reanudó trabajo",
  ir_repuestos: () => "Fue a comprar repuestos",
  volver_repuestos: () => "Volvió de comprar repuestos",
  terminar: () => "Terminó el trabajo",
  complicacion: (nota) => `Complicación: ${nota || "-"}`,
};

export default function HistorialEventos({ eventos = [] }) {
  const ordenados = [...eventos].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );

  if (ordenados.length === 0) {
    return <p style={S.rowMeta}>Todavía no hay eventos registrados.</p>;
  }

  return (
    <div>
      {ordenados.map((ev) => (
        <div key={ev.id} style={S.historialItem}>
          <span style={S.historialHora}>{fmtHora(ev.created_at)}</span>
          <span style={S.historialTexto}>{(LABEL[ev.tipo] || (() => ev.tipo))(ev.nota)}</span>
        </div>
      ))}
    </div>
  );
}
