import { supabase } from "./supabaseClient";
import { rangoMes } from "./finanzas";
import { fechaInput, inicioDia, instanteDe } from "./capacidad";

// ── Calendario (etapa 13) ───────────────────────────────────────────────────
const DIA = 86_400_000;
const ABRE_TRABAJO = new Set(["iniciar", "reanudar", "volver_repuestos"]);

// Días del mes (00:00 de cada uno, hora argentina).
export function diasDelMes(mes) {
  const dias = [];
  for (let d = instanteDe(`${mes}-01`, 0); fechaInput(d).slice(0, 7) === mes; d += DIA) dias.push(d);
  return dias;
}

// Turnos del mes (menos los cancelados) y eventos del cronómetro desde una
// semana antes (un tramo puede haber arrancado antes del mes). 2 consultas.
export async function traerDatosCalendario(mes) {
  const r = rangoMes(mes);
  const desdeEventos = new Date(new Date(r.desdeISO).getTime() - 7 * DIA).toISOString();
  const [turnos, eventos] = await Promise.all([
    supabase
      .from("turnos")
      .select("*")
      .neq("estado", "cancelado")
      .gte("fecha_hora", r.desdeISO)
      .lt("fecha_hora", r.hastaISO)
      .order("fecha_hora", { ascending: true }),
    supabase
      .from("ot_eventos")
      .select("ot_id, tipo, created_at, ordenes_trabajo(titulo, autos(patente, marca, modelo))")
      .gte("created_at", desdeEventos)
      .lt("created_at", r.hastaISO)
      .order("created_at", { ascending: true }),
  ]);
  if (turnos.error) throw turnos.error;
  if (eventos.error) throw eventos.error;
  return { turnos: turnos.data, tramos: tramosDeTrabajo(eventos.data) };
}

// Tramos de trabajo (cronómetro corriendo, sin pausas ni repuestos) de cada
// trabajo: [{ otId, titulo, patente, auto, ini, fin }]. Mismo criterio que
// tiempoTrabajadoNeto (src/lib/tiempo.js): cada evento cierra el tramo abierto.
export function tramosDeTrabajo(eventos) {
  const porOt = new Map();
  for (const e of eventos || []) {
    if (!porOt.has(e.ot_id)) porOt.set(e.ot_id, []);
    porOt.get(e.ot_id).push(e);
  }
  const tramos = [];
  for (const [otId, evs] of porOt) {
    const info = evs[0].ordenes_trabajo || {};
    const auto = [info.autos?.marca, info.autos?.modelo].filter(Boolean).join(" ");
    const base = { otId, titulo: info.titulo || "Trabajo", patente: info.autos?.patente || "", auto };
    let abierto = null;
    for (const e of evs) {
      if (e.tipo === "complicacion") continue;
      const t = new Date(e.created_at).getTime();
      if (abierto !== null) {
        tramos.push({ ...base, ini: abierto, fin: t });
        abierto = null;
      }
      if (ABRE_TRABAJO.has(e.tipo)) abierto = t;
    }
    if (abierto !== null) tramos.push({ ...base, ini: abierto, fin: null }); // sigue corriendo
  }
  return tramos;
}

// Trabajos hechos un día, con el tiempo neto de ese día:
// [{ otId, titulo, patente, auto, ms }] (de mayor a menor).
export function trabajosDelDia(tramos, diaMs, ahora) {
  const fin = diaMs + DIA;
  const porOt = new Map();
  for (const t of tramos) {
    const ms = Math.max(0, Math.min(t.fin ?? ahora, fin) - Math.max(t.ini, diaMs));
    if (ms <= 0) continue;
    const x = porOt.get(t.otId) || { otId: t.otId, titulo: t.titulo, patente: t.patente, auto: t.auto, ms: 0 };
    x.ms += ms;
    porOt.set(t.otId, x);
  }
  return [...porOt.values()].sort((a, b) => b.ms - a.ms);
}

export const turnosDelDia = (turnos, diaMs) =>
  (turnos || []).filter((t) => inicioDia(new Date(t.fecha_hora).getTime()) === diaMs);
