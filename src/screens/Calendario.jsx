import { useCallback, useEffect, useMemo, useState } from "react";
import { S, COLORS, F } from "../styles";
import Header from "../components/Header";
import ResumenCapacidad from "../components/ResumenCapacidad";
import TurnoCard from "../components/TurnoCard";
import { useNow } from "../lib/useNow";
import { useEsCompu } from "../lib/useEsCompu";
import { mesActual, nombreMes, sumarMeses } from "../lib/finanzas";
import {
  calcularCapacidad,
  DIAS_LARGOS,
  diaSemana,
  fechaInput,
  fmtDiaCorto,
  fmtHoraCorta,
  fmtHorasMin,
  fmtHorasNum,
  horasOcupadasDia,
  horasPorDia,
  inicioDia,
  traerDatosCapacidad,
  ventanaDelDia,
} from "../lib/capacidad";
import { diasDelMes, trabajosDelDia, traerDatosCalendario, turnosDelDia } from "../lib/calendario";

const H = 3_600_000;
const SEMANA = ["L", "M", "M", "J", "V", "S", "D"];

// Pestaña Calendario: vista de mes con la ocupación de cada día. Tocar un día
// muestra sus turnos (+ Turno con ese día elegido) y los trabajos que se
// hicieron con cuánto llevó cada uno (tiempo neto del cronómetro).
export default function Calendario({ onNuevoTurno, onIngresar }) {
  const compu = useEsCompu();
  const now = useNow();
  const hoy = inicioDia(now);
  const [mes, setMes] = useState(mesActual());
  const [diaSel, setDiaSel] = useState(hoy);
  const [cap, setCap] = useState(null); // datos de capacidad
  const [cal, setCal] = useState(null); // { mes, turnos, tramos }
  const [error, setError] = useState(null);

  const cargarCap = useCallback(() => {
    traerDatosCapacidad().then(setCap, (err) => setError(err.message));
  }, []);
  useEffect(() => {
    cargarCap();
  }, [cargarCap]);

  const [recarga, setRecarga] = useState(0);
  useEffect(() => {
    let vivo = true;
    traerDatosCalendario(mes).then(
      (d) => vivo && setCal({ mes, ...d }),
      (err) => vivo && setError(err.message)
    );
    return () => {
      vivo = false;
    };
  }, [mes, recarga]);

  const recargar = () => {
    cargarCap();
    setRecarga((n) => n + 1);
  };

  const capacidad = useMemo(() => (cap ? calcularCapacidad(cap, now) : null), [cap, now]);
  const cfg = cap?.cfg;
  const listo = capacidad && cal?.mes === mes;

  // Horas ocupadas de un día: lo trabajado (pasado y hoy) + lo que viene
  // según el cálculo de capacidad (hoy y después).
  function ocupacion(dia) {
    const trabajadas = dia <= hoy ? trabajosDelDia(cal.tramos, dia, now).reduce((a, t) => a + t.ms, 0) / H : 0;
    const futuras = dia >= hoy ? horasOcupadasDia(capacidad.bloques, dia, cfg) : 0;
    return trabajadas + futuras;
  }

  function cambiarMes(n) {
    const nuevo = sumarMeses(mes, n);
    setMes(nuevo);
    setDiaSel(nuevo === mesActual() ? hoy : diasDelMes(nuevo)[0]);
  }

  const dias = diasDelMes(mes);
  const huecos = dias.length ? diaSemana(dias[0]) - 1 : 0;

  const mesVista = listo && (
    <div style={{ ...F.card, padding: compu ? 16 : 10 }}>
      <div style={F.selectorMes}>
        <button type="button" style={F.flechaMes} onClick={() => cambiarMes(-1)} aria-label="Mes anterior">‹</button>
        <span style={F.nombreMes}>{nombreMes(mes)}</span>
        <button type="button" style={F.flechaMes} onClick={() => cambiarMes(1)} aria-label="Mes siguiente">›</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: compu ? 6 : 3 }}>
        {SEMANA.map((d, i) => (
          <div key={i} style={{ textAlign: "center", fontSize: 11, fontWeight: 800, color: COLORS.textFaint, padding: "2px 0 4px" }}>{d}</div>
        ))}
        {Array.from({ length: huecos }, (_, i) => <div key={`h${i}`} />)}
        {dias.map((dia) => {
          const laborable = Boolean(ventanaDelDia(dia, cfg));
          const horas = ocupacion(dia);
          const pct = (horas / horasPorDia(cfg)) * 100;
          const turnos = turnosDelDia(cal.turnos, dia);
          const elegido = dia === diaSel;
          return (
            <button
              key={dia}
              type="button"
              onClick={() => setDiaSel(dia)}
              style={{
                minWidth: 0,
                height: compu ? 74 : 56,
                borderRadius: 10,
                border: `1.5px solid ${elegido ? COLORS.accent : dia === hoy ? `${COLORS.accent}66` : COLORS.cardBorder}`,
                background: elegido ? `${COLORS.accent}1A` : laborable ? COLORS.inputBg : "transparent",
                color: laborable ? COLORS.text : COLORS.textFaint,
                fontFamily: "inherit",
                cursor: "pointer",
                padding: "4px 4px 5px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                alignItems: "stretch",
              }}
            >
              <span style={{ fontSize: compu ? 14 : 12.5, fontWeight: dia === hoy ? 900 : 700, textAlign: "left" }}>
                {Number(fechaInput(dia).slice(8))}
              </span>
              <span style={{ display: "flex", gap: 2, justifyContent: "center", minHeight: 6 }}>
                {turnos.slice(0, 4).map((t) => (
                  <span
                    key={t.id}
                    style={{ width: 5, height: 5, borderRadius: "50%", background: t.sobreturno ? COLORS.amber : t.estado === "ingresado" ? COLORS.textFaint : COLORS.accent }}
                  />
                ))}
              </span>
              {(laborable || horas > 0) && (
                <span style={{ ...F.barra, height: 4, marginTop: 0 }}>
                  <span style={{ ...F.barraRelleno(pct, pct >= 100 ? COLORS.danger : pct >= 70 ? COLORS.amber : COLORS.green), display: "block" }} />
                </span>
              )}
            </button>
          );
        })}
      </div>
      <p style={{ ...F.tarjetaSub, marginTop: 10, fontSize: 11.5 }}>
        Barra: horas ocupadas sobre {fmtHorasNum(horasPorDia(cfg))} · puntito naranja: turno · amarillo: sobreturno
      </p>
    </div>
  );

  let panelDia = null;
  if (listo && diaSel) {
    const turnos = turnosDelDia(cal.turnos, diaSel);
    const hechos = trabajosDelDia(cal.tramos, diaSel, now);
    const horas = ocupacion(diaSel);
    panelDia = (
      <div style={F.card}>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
          <p style={{ ...S.rowTitle, margin: 0, fontSize: 17 }}>
            {diaSel === hoy ? "Hoy · " : ""}
            {DIAS_LARGOS[diaSemana(diaSel)]} {fmtDiaCorto(diaSel).split(" ")[1]}
          </p>
          <span style={{ ...F.num, fontSize: 13, color: COLORS.textDim }}>
            {ventanaDelDia(diaSel, cfg) ? `${fmtHorasNum(Math.round(horas * 2) / 2).replace(" h", "")} de ${fmtHorasNum(horasPorDia(cfg))}` : "No se trabaja"}
          </span>
        </div>

        <button style={{ ...S.btnPrimary, margin: "12px 0 14px" }} onClick={() => onNuevoTurno(fechaInput(diaSel))}>
          + Turno este día
        </button>

        <p style={S.sectionTitle}>Turnos ({turnos.length})</p>
        {turnos.length === 0 && <p style={{ ...S.rowMeta, marginBottom: 12 }}>No hay turnos dados este día.</p>}
        {turnos.map((t) =>
          t.estado === "pendiente" ? (
            <TurnoCard key={t.id} turno={t} sinHora onIngresar={onIngresar} onCambio={recargar} />
          ) : (
            <div key={t.id} style={F.fila}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={F.filaTexto}>
                  {fmtHoraCorta(new Date(t.fecha_hora).getTime())} · {t.patente || "sin patente"} · {t.cliente_nombre || "Sin nombre"}
                </div>
                <div style={{ ...F.tarjetaSub, fontSize: 11.5, marginTop: 2 }}>
                  {[t.descripcion, t.horas_estimadas != null ? fmtHorasNum(t.horas_estimadas) : null].filter(Boolean).join(" · ")}
                </div>
              </div>
              <span style={{ ...S.badge(`${COLORS.green}22`, COLORS.green), marginTop: 0, flexShrink: 0 }}>Ingresado</span>
            </div>
          )
        )}

        <p style={{ ...S.sectionTitle, marginTop: 16 }}>Trabajos hechos ({hechos.length})</p>
        {hechos.length === 0 && <p style={S.rowMeta}>{diaSel > hoy ? "Todavía no pasó." : "No se trabajó con el cronómetro este día."}</p>}
        {hechos.map((h) => (
          <div key={h.otId} style={F.fila}>
            <span style={F.filaTexto}>
              <b>{h.patente?.toUpperCase()}</b>
              {h.auto ? ` · ${h.auto}` : ""} · {h.titulo}
            </span>
            <span style={F.num}>{fmtHorasMin(h.ms)}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={S.app}>
      <Header title="Calendario" subtitle="Hayden Mecánica" />
      <div style={F.page(compu)}>
        {error && <p style={{ color: COLORS.danger }}>Error: {error}</p>}
        {capacidad && <ResumenCapacidad cap={capacidad} />}
        {!listo && !error && <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>}
        {listo &&
          (compu ? (
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.7fr) minmax(0, 1fr)", gap: 12, alignItems: "start" }}>
              {mesVista}
              <div style={{ position: "sticky", top: 90 }}>{panelDia}</div>
            </div>
          ) : (
            <>
              {mesVista}
              <div style={{ height: 12 }} />
              {panelDia}
            </>
          ))}
      </div>
    </div>
  );
}
