import { useCallback, useEffect, useMemo, useState } from "react";
import { S, COLORS, F } from "../styles";
import Header from "../components/Header";
import ResumenCapacidad from "../components/ResumenCapacidad";
import TurnoCard from "../components/TurnoCard";
import { useNow } from "../lib/useNow";
import {
  calcularCapacidad,
  DIAS_LARGOS,
  diaSemana,
  fmtDiaCorto,
  fmtHorasNum,
  horasOcupadasDia,
  horasPorDia,
  inicioDia,
  proximosDiasLaborables,
  traerDatosCapacidad,
} from "../lib/capacidad";

// Agenda: los próximos 14 días laborables, cada uno con su barra de ocupación
// (horas ocupadas sobre las del día) y sus turnos. Los sobreturnos van
// marcados y no ocupan la barra.
export default function Agenda({ onBack, onNuevoTurno, onIngresar }) {
  const now = useNow();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);

  const cargar = useCallback(() => {
    traerDatosCapacidad().then(
      (d) => {
        setDatos(d);
        setError(null);
      },
      (err) => setError(err.message)
    );
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const cap = useMemo(() => (datos ? calcularCapacidad(datos, now) : null), [datos, now]);
  const cfg = datos?.cfg;
  const dias = cfg ? proximosDiasLaborables(now, 14, cfg) : [];
  const hoy = inicioDia(now);
  const turnosDe = (dia) => (datos?.turnos || []).filter((t) => inicioDia(new Date(t.fecha_hora).getTime()) === dia);
  const atrasados = (datos?.turnos || []).filter((t) => new Date(t.fecha_hora).getTime() < hoy);
  const fuera = (datos?.turnos || []).filter((t) => {
    const d = inicioDia(new Date(t.fecha_hora).getTime());
    return d >= hoy && !dias.includes(d);
  });

  return (
    <div style={S.app}>
      <Header title="Agenda" subtitle="Turnos" onBack={onBack} />
      <div style={S.page}>
        {error && <p style={{ color: COLORS.danger }}>Error: {error}</p>}
        {!cap && !error && <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>}

        {cap && (
          <>
            <ResumenCapacidad cap={cap} />
            <button style={{ ...S.btnPrimary, marginBottom: 16 }} onClick={onNuevoTurno}>+ Turno</button>

            {atrasados.length > 0 && (
              <>
                <p style={{ ...S.sectionTitle, color: COLORS.danger }}>Turnos atrasados (sin ingresar)</p>
                {atrasados.map((t) => (
                  <TurnoCard key={t.id} turno={t} onIngresar={onIngresar} onCambio={cargar} />
                ))}
              </>
            )}

            {dias.map((dia) => {
              const ocupadas = horasOcupadasDia(cap.bloques, dia, cfg);
              const total = horasPorDia(cfg);
              const pct = (ocupadas / total) * 100;
              const turnos = turnosDe(dia);
              return (
                <div key={dia} style={{ ...S.card, cursor: "default" }}>
                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
                    <p style={{ ...S.rowTitle, margin: 0 }}>
                      {dia === hoy ? "Hoy · " : ""}
                      {DIAS_LARGOS[diaSemana(dia)]} {fmtDiaCorto(dia).split(" ")[1]}
                    </p>
                    <span style={{ ...F.num, fontSize: 13, color: pct >= 100 ? COLORS.danger : COLORS.textDim }}>
                      {fmtHorasNum(Math.round(ocupadas * 2) / 2).replace(" h", "")} de {fmtHorasNum(total)}
                    </span>
                  </div>
                  <div style={F.barra}>
                    <div style={F.barraRelleno(pct, pct >= 100 ? COLORS.danger : pct >= 70 ? COLORS.amber : COLORS.green)} />
                  </div>
                  {turnos.length > 0 && (
                    <div style={{ marginTop: 12 }}>
                      {turnos.map((t) => (
                        <TurnoCard key={t.id} turno={t} sinHora onIngresar={onIngresar} onCambio={cargar} />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {fuera.length > 0 && (
              <>
                <p style={S.sectionTitle}>Más adelante</p>
                {fuera.map((t) => (
                  <TurnoCard key={t.id} turno={t} onIngresar={onIngresar} onCambio={cargar} />
                ))}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
