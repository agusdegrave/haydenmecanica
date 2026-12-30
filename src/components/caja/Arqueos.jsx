import { COLORS, F } from "../../styles";
import { fmtPlata } from "../../lib/finanzas";
import { nombreArqueo } from "../../lib/cajas";
import { Card, Fila, Tabla } from "../finanzas/Piezas";

// Historial de arqueos (pestaña Caja › Arqueos): fecha, caja, lo contado, lo
// que decía la app y la diferencia.

// Timestamp → "dd/mm/aaaa hh:mm" en hora argentina (UTC-3).
function fechaHoraAR(ts) {
  const d = new Date(new Date(ts).getTime() - 3 * 3600000);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

const colorDif = (d) => (d === 0 ? COLORS.green : d < 0 ? COLORS.danger : COLORS.amber);
const textoDif = (d) => (d === 0 ? "Coincide" : `${d > 0 ? "+" : ""}${fmtPlata(d)}`);

// Celular: una fila por arqueo (sin tabla ancha).
export function ArqueosLista({ arqueos }) {
  if (arqueos.length === 0) return <p style={F.tarjetaSub}>Todavía no se hizo ningún arqueo.</p>;
  return arqueos.map((a) => (
    <Fila
      key={a.id}
      texto={`${fechaHoraAR(a.created_at)} · ${nombreArqueo(a)}`}
      sub={`${a.sin_ajuste ? "Real" : "Contado"} ${fmtPlata(a.contado)} · la app decía ${fmtPlata(a.saldo_app)}${a.sin_ajuste ? " · sin ajuste" : ""}`}
      valor={textoDif(a.diferencia)}
      color={colorDif(a.diferencia)}
    />
  ));
}

export default function Arqueos({ arqueos }) {
  return (
    <Card titulo={`Arqueos (${arqueos.length})`}>
      <Tabla
        minWidth={600}
        vacio="Todavía no se hizo ningún arqueo. Se hacen desde cada caja: tocala y «Hacer arqueo»."
        filas={arqueos}
        columnas={[
          { titulo: "Fecha", render: (a) => fechaHoraAR(a.created_at) },
          { titulo: "Caja", render: (a) => nombreArqueo(a) + (a.sin_ajuste ? " (control)" : "") },
          { titulo: "Contado", derecha: true, render: (a) => fmtPlata(a.contado) },
          { titulo: "Decía la app", derecha: true, render: (a) => fmtPlata(a.saldo_app) },
          {
            titulo: "Diferencia",
            derecha: true,
            render: (a) => (
              <b style={{ color: a.diferencia === 0 ? COLORS.green : a.diferencia < 0 ? COLORS.danger : COLORS.amber }}>
                {a.diferencia === 0 ? "Coincide" : `${a.diferencia > 0 ? "+" : ""}${fmtPlata(a.diferencia)}`}
              </b>
            ),
          },
        ]}
      />
      <p style={{ ...F.tarjetaSub, marginTop: 10, whiteSpace: "normal" }}>
        Diferencia = contado − lo que decía la app. Los de control (Nos deben y A pagar) anotan la diferencia sin ajustar nada.
      </p>
    </Card>
  );
}
