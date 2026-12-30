import { useState } from "react";
import { S, COLORS, F } from "../../styles";
import { fmtPlata } from "../../lib/finanzas";
import { nombreArqueo, resolverArqueo } from "../../lib/cajas";
import Modal from "../Modal";
import { Card, Fila, Tabla } from "../finanzas/Piezas";

// Historial de arqueos (pestaña Caja › Arqueos): fecha, caja, quién lo hizo,
// lo contado, lo que decía la app, la diferencia y el estado. Etapa 20: un
// arqueo con diferencia queda PENDIENTE (con su motivo) hasta que lo aprueban
// (recién ahí se ajusta el saldo) o lo rechazan. Tocar uno abre el detalle.

// Timestamp → "dd/mm/aaaa hh:mm" en hora argentina (UTC-3).
function fechaHoraAR(ts) {
  const d = new Date(new Date(ts).getTime() - 3 * 3600000);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

const colorDif = (d) => (d === 0 ? COLORS.green : d < 0 ? COLORS.danger : COLORS.amber);
const textoDif = (d) => (d === 0 ? "Coincide" : `${d > 0 ? "+" : ""}${fmtPlata(d)}`);

// Los arqueos viejos (antes de la etapa 20) no tienen estado: ya estaban aplicados.
const estadoDe = (a) => a.estado || "aprobado";
const ESTADO = {
  pendiente: { texto: "Pendiente", color: COLORS.amber },
  aprobado: { texto: "Aprobado", color: COLORS.green },
  rechazado: { texto: "Rechazado", color: COLORS.danger },
};
function Estado({ a }) {
  const e = ESTADO[estadoDe(a)];
  const texto = a.diferencia === 0 ? "Coincide" : e.texto;
  return <span style={{ ...S.badge(`${e.color}22`, e.color), marginTop: 0 }}>{texto}</span>;
}

// Celular: una fila por arqueo (sin tabla ancha).
export function ArqueosLista({ arqueos, onAbrir }) {
  if (arqueos.length === 0) return <p style={F.tarjetaSub}>Todavía no se hizo ningún arqueo.</p>;
  return arqueos.map((a) => {
    const e = ESTADO[estadoDe(a)];
    return (
      <Fila
        key={a.id}
        texto={`${fechaHoraAR(a.created_at)} · ${nombreArqueo(a)}`}
        sub={`${a.hecho_por_nombre ? `${a.hecho_por_nombre} · ` : ""}${a.diferencia === 0 ? "Coincide" : e.texto} · contado ${fmtPlata(a.contado)}`}
        valor={textoDif(a.diferencia)}
        color={estadoDe(a) === "rechazado" ? COLORS.textFaint : colorDif(a.diferencia)}
        onClick={onAbrir ? () => onAbrir(a) : undefined}
      />
    );
  });
}

export default function Arqueos({ arqueos, onAbrir }) {
  return (
    <Card titulo={`Arqueos (${arqueos.length})`}>
      <Tabla
        minWidth={820}
        vacio="Todavía no se hizo ningún arqueo. Se hacen desde cada caja: tocala y «Hacer arqueo»."
        filas={arqueos}
        onFila={onAbrir}
        columnas={[
          { titulo: "Fecha", render: (a) => fechaHoraAR(a.created_at) },
          { titulo: "Caja", render: (a) => nombreArqueo(a) + (a.sin_ajuste ? " (control)" : "") },
          { titulo: "Lo hizo", render: (a) => a.hecho_por_nombre || "—" },
          { titulo: "Contado", derecha: true, render: (a) => fmtPlata(a.contado) },
          { titulo: "Decía la app", derecha: true, render: (a) => fmtPlata(a.saldo_app) },
          {
            titulo: "Diferencia",
            derecha: true,
            render: (a) => <b style={{ color: colorDif(a.diferencia) }}>{textoDif(a.diferencia)}</b>,
          },
          { titulo: "Estado", render: (a) => <Estado a={a} /> },
        ]}
      />
      <p style={{ ...F.tarjetaSub, marginTop: 10, whiteSpace: "normal" }}>
        Diferencia = contado − lo que decía la app. Con diferencia, el arqueo queda pendiente: el saldo de la caja se ajusta
        recién cuando lo aprueban. Los de control (Nos deben y A pagar) no ajustan nada. Tocá uno para ver el detalle.
      </p>
    </Card>
  );
}

function Dato({ label, valor, color }) {
  return (
    <div style={S.filaDato}>
      <span style={{ flexShrink: 0 }}>{label}</span>
      <span style={{ ...S.filaDatoValor, color: color || S.filaDatoValor.color }}>{valor || "—"}</span>
    </div>
  );
}

// Detalle de un arqueo. Si está pendiente y el usuario puede aprobar: Aprobar
// (ajusta el saldo por la diferencia) o Rechazar (no cambia nada; pide el porqué).
export function ArqueoDetalleModal({ arqueo: a, puedeAprobar, onClose, onResuelto }) {
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(null); // "aprobar" | "rechazar" | null
  const [error, setError] = useState(null);
  const estado = estadoDe(a);
  const pendiente = estado === "pendiente";
  const ajusta = !a.sin_ajuste && a.caja_id && a.diferencia !== 0;

  async function resolver(aprobar) {
    if (!aprobar && !nota.trim()) return setError("Para rechazarlo, escribí por qué.");
    setGuardando(aprobar ? "aprobar" : "rechazar");
    setError(null);
    try {
      await resolverArqueo(a.id, aprobar, nota);
      onResuelto(aprobar ? "Arqueo aprobado ✓" : "Arqueo rechazado");
    } catch (err) {
      setError(err.message);
      setGuardando(null);
    }
  }

  return (
    <Modal title={`Arqueo de ${nombreArqueo(a)}`} onClose={() => !guardando && onClose()}>
      <div style={{ marginBottom: 10 }}>
        <Estado a={a} />
      </div>
      <Dato label="Fecha" valor={fechaHoraAR(a.created_at)} />
      <Dato label="Lo hizo" valor={a.hecho_por_nombre} />
      <Dato label={a.sin_ajuste ? "Cuenta real" : "Contado"} valor={fmtPlata(a.contado)} />
      <Dato label="Decía la app" valor={fmtPlata(a.saldo_app)} />
      <Dato label="Diferencia" valor={textoDif(a.diferencia)} color={colorDif(a.diferencia)} />
      {a.diferencia !== 0 && (
        <>
          <p style={{ ...S.label, marginTop: 12 }}>Por qué hay diferencia</p>
          <p style={{ ...S.rowSub, whiteSpace: "normal", color: COLORS.text, margin: 0 }}>{a.motivo || "No se cargó el motivo."}</p>
        </>
      )}
      {estado !== "pendiente" && a.resuelto_por_nombre && (
        <p style={{ ...S.rowMeta, whiteSpace: "normal", marginTop: 12 }}>
          {estado === "aprobado" ? "Lo aprobó" : "Lo rechazó"} {a.resuelto_por_nombre}
          {a.resuelto_at ? ` el ${fechaHoraAR(a.resuelto_at)}` : ""}
          {a.nota_resolucion ? ` · ${a.nota_resolucion}` : ""}
        </p>
      )}

      {pendiente && !puedeAprobar && (
        <p style={{ ...S.aviso, marginTop: 14, marginBottom: 0 }}>
          <span style={{ flex: 1, minWidth: 0 }}>Está pendiente de aprobación. Hasta que lo aprueben, el saldo de la caja no cambia.</span>
        </p>
      )}

      {pendiente && puedeAprobar && (
        <>
          <p style={{ ...S.rowMeta, whiteSpace: "normal", marginTop: 14 }}>
            {ajusta
              ? `Si lo aprobás, el saldo de la caja se ajusta en ${textoDif(a.diferencia)}. Si lo rechazás, no cambia nada.`
              : "Es un arqueo de control: aprobarlo no ajusta ningún saldo."}
          </p>
          <div style={{ ...S.field, marginTop: 10 }}>
            <label style={S.label}>Nota (obligatoria para rechazar)</label>
            <textarea style={{ ...S.textarea, minHeight: 60 }} value={nota} onChange={(e) => setNota(e.target.value)} />
          </div>
          {error && <p style={{ color: COLORS.danger, fontSize: 13, marginBottom: 12 }}>{error}</p>}
          <div style={{ display: "flex", gap: 10 }}>
            <button style={S.btnPeligro} onClick={() => resolver(false)} disabled={Boolean(guardando)}>
              {guardando === "rechazar" ? "Rechazando..." : "Rechazar"}
            </button>
            <button style={S.btnPrimary} onClick={() => resolver(true)} disabled={Boolean(guardando)}>
              {guardando === "aprobar" ? "Aprobando..." : "Aprobar"}
            </button>
          </div>
        </>
      )}

      {!(pendiente && puedeAprobar) && (
        <button style={{ ...S.btnSecondary, marginTop: 16 }} onClick={onClose}>Cerrar</button>
      )}
    </Modal>
  );
}
