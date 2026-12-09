import { supabase } from "./supabaseClient";
import { tiempoTrabajadoNeto } from "./tiempo";
import { telefonoWhatsapp } from "./compartirPeritaje";

// ── Turnos y capacidad (etapa 12) ───────────────────────────────────────────
// Cálculo simple (también en CLAUDE.md): un solo mecánico, un trabajo detrás
// de otro.
// 1) Horas pendientes = por cada trabajo no terminado de los autos en el
//    taller: horas estimadas − horas ya trabajadas (mínimo 0; sin estimado no
//    suma y se avisa) + horas estimadas de los turnos pendientes (no
//    sobreturnos), en el orden de sus fechas.
// 2) Esas horas se reparten desde ahora sobre el horario del taller (solo días
//    y horas laborables) → "Tenemos trabajo hasta".
// 3) Primer turno libre = el primer momento laborable después de eso.
// Los sobreturnos no corren el cálculo: se muestran aparte.

export const CONFIG_DEFECTO = { dias_laborables: [1, 2, 3, 4, 5], hora_inicio: 9, hora_fin: 19 };
export const DIAS_CORTOS = ["", "lun", "mar", "mié", "jue", "vie", "sáb", "dom"]; // 1 = lunes
export const DIAS_LARGOS = ["", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

const H = 3_600_000;
const DIA = 24 * H;
const AR = 3 * H; // Argentina = UTC-3 siempre (mismo truco que src/lib/tiempo.js)
const pad = (n) => String(n).padStart(2, "0");

// ── Config del taller ───────────────────────────────────────────────────────
export function normalizarConfig(c) {
  return {
    dias_laborables: (c?.dias_laborables?.length ? c.dias_laborables : CONFIG_DEFECTO.dias_laborables).map(Number),
    hora_inicio: Number(c?.hora_inicio ?? CONFIG_DEFECTO.hora_inicio),
    hora_fin: Number(c?.hora_fin ?? CONFIG_DEFECTO.hora_fin),
  };
}

export async function traerConfig() {
  const { data, error } = await supabase.from("config_taller").select("*").eq("id", true).maybeSingle();
  if (error) throw error;
  return normalizarConfig(data);
}

export async function guardarConfig(cfg) {
  const { error } = await supabase
    .from("config_taller")
    .upsert({ id: true, ...normalizarConfig(cfg), updated_at: new Date().toISOString() });
  if (error) throw error;
}

export const horasPorDia = (cfg) => cfg.hora_fin - cfg.hora_inicio;

// ── Fechas en hora argentina ────────────────────────────────────────────────
// 00:00 (Argentina) del día de `ms`, como instante.
export function inicioDia(ms) {
  return Math.floor((ms - AR) / DIA) * DIA + AR;
}

export function diaSemana(ms) {
  const d = new Date(ms - AR).getUTCDay(); // 0 = domingo
  return d === 0 ? 7 : d;
}

// [inicio, fin] del horario de ese día, o null si no se trabaja.
export function ventanaDelDia(diaMs, cfg) {
  if (!cfg.dias_laborables.includes(diaSemana(diaMs))) return null;
  return { ini: diaMs + cfg.hora_inicio * H, fin: diaMs + cfg.hora_fin * H };
}

export function esLaborable(ms, cfg) {
  const w = ventanaDelDia(inicioDia(ms), cfg);
  return Boolean(w && ms >= w.ini && ms < w.fin);
}

// El primer momento laborable desde `ms` (él mismo si ya lo es).
export function siguienteLaborable(ms, cfg) {
  let t = ms;
  for (let i = 0; i < 400; i++) {
    const dia = inicioDia(t);
    const w = ventanaDelDia(dia, cfg);
    if (w && t < w.fin) return Math.max(t, w.ini);
    t = dia + DIA;
  }
  return ms;
}

// Cuándo se terminan `horas` de trabajo arrancando en `ms` (solo horario laborable).
export function avanzar(ms, horas, cfg) {
  let t = siguienteLaborable(ms, cfg);
  let resto = Math.max(0, horas) * H;
  for (let i = 0; i < 2000 && resto > 0; i++) {
    const w = ventanaDelDia(inicioDia(t), cfg);
    const disponible = w.fin - t;
    if (resto <= disponible) return t + resto;
    resto -= disponible;
    t = siguienteLaborable(w.fin, cfg);
  }
  return t;
}

// Los próximos `n` días laborables desde hoy (00:00 de cada uno).
export function proximosDiasLaborables(ahora, n, cfg) {
  const dias = [];
  let dia = inicioDia(ahora);
  for (let i = 0; dias.length < n && i < 400; i++, dia += DIA) {
    if (ventanaDelDia(dia, cfg)) dias.push(dia);
  }
  return dias;
}

// ── Formatos ────────────────────────────────────────────────────────────────
function partes(ms) {
  const d = new Date(ms - AR);
  return { dia: d.getUTCDate(), mes: d.getUTCMonth() + 1, anio: d.getUTCFullYear(), h: d.getUTCHours(), m: d.getUTCMinutes() };
}

export const fmtHoraCorta = (ms) => {
  const p = partes(ms);
  return `${p.h}:${pad(p.m)}`;
};
// "jue 11/12"
export const fmtDiaCorto = (ms) => {
  const p = partes(ms);
  return `${DIAS_CORTOS[diaSemana(ms)]} ${pad(p.dia)}/${pad(p.mes)}`;
};
// "jueves 11/12"
export const fmtDiaLargo = (ms) => {
  const p = partes(ms);
  return `${DIAS_LARGOS[diaSemana(ms)].toLowerCase()} ${pad(p.dia)}/${pad(p.mes)}`;
};
// "jue 11/12 15:00"
export const fmtDiaHora = (ms) => `${fmtDiaCorto(ms)} ${fmtHoraCorta(ms)}`;

// "YYYY-MM-DD" (Argentina) de un instante, para <input type="date">.
export function fechaInput(ms) {
  const p = partes(ms);
  return `${p.anio}-${pad(p.mes)}-${pad(p.dia)}`;
}

// "2026-12-11" + 9.5 → instante (Argentina).
export function instanteDe(fecha, horaDecimal) {
  const [a, m, d] = fecha.split("-").map(Number);
  return Date.UTC(a, m - 1, d) + AR + horaDecimal * H;
}

export function horaDecimal(ms) {
  const p = partes(ms);
  return p.h + p.m / 60;
}

// 6 -> "6 h", 6.5 -> "6,5 h"
export function fmtHorasNum(h) {
  if (h == null) return "-";
  return `${String(Math.round(Number(h) * 10) / 10).replace(".", ",")} h`;
}

// 15600000 -> "4 h 20 m"
export function fmtHorasMin(ms) {
  const min = Math.round((ms || 0) / 60000);
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m} m`;
  return m === 0 ? `${h} h` : `${h} h ${m} m`;
}

// "Estimado 6 h · Real 4 h 20 m" (pasado = el real ya superó el estimado).
export function textoEstimado(horasEstimadas, realMs) {
  if (horasEstimadas == null) return null;
  return {
    texto: `Estimado ${fmtHorasNum(horasEstimadas)} · Real ${fmtHorasMin(realMs)}`,
    pasado: realMs > Number(horasEstimadas) * H,
  };
}

// ── Datos ───────────────────────────────────────────────────────────────────
export const SELECT_TURNO = "*";

// Autos en el taller (con trabajos, estimados y eventos), turnos pendientes y
// horario del taller: 3 consultas.
export async function traerDatosCapacidad() {
  const [autos, turnos, cfg] = await Promise.all([
    supabase
      .from("autos")
      .select("id, patente, ordenes_trabajo(id, titulo, estado, horas_estimadas, ot_eventos(tipo, created_at))")
      .is("fecha_egreso", null),
    supabase.from("turnos").select(SELECT_TURNO).eq("estado", "pendiente").order("fecha_hora", { ascending: true }),
    traerConfig(),
  ]);
  if (autos.error) throw autos.error;
  if (turnos.error) throw turnos.error;
  return { autos: autos.data, turnos: turnos.data, cfg };
}

// ── Cálculo ─────────────────────────────────────────────────────────────────
// Devuelve { horasTrabajos, horasTurnos, sinEstimar, finTrabajo, primerLibre,
//            bloques: [{ ini, fin, turno? }], sobreturnos }.
// excluirTurnoId: para calcular "ocupado" sin contar el turno que se edita.
export function calcularCapacidad(datos, ahora, { excluirTurnoId = null } = {}) {
  const cfg = datos.cfg;
  let horasTrabajos = 0;
  let sinEstimar = 0;
  for (const a of datos.autos || []) {
    for (const o of a.ordenes_trabajo || []) {
      if (o.estado === "terminada") continue;
      if (o.horas_estimadas == null) {
        sinEstimar++;
        continue;
      }
      const real = tiempoTrabajadoNeto(o.ot_eventos || [], ahora) / H;
      horasTrabajos += Math.max(0, Number(o.horas_estimadas) - real);
    }
  }

  const turnos = (datos.turnos || []).filter((t) => t.estado === "pendiente" && t.id !== excluirTurnoId);
  const normales = turnos.filter((t) => !t.sobreturno).sort((a, b) => a.fecha_hora.localeCompare(b.fecha_hora));
  const sobreturnos = turnos.filter((t) => t.sobreturno);

  const bloques = [];
  let cursor = siguienteLaborable(ahora, cfg);
  const inicio = cursor;
  if (horasTrabajos > 0) {
    const fin = avanzar(cursor, horasTrabajos, cfg);
    bloques.push({ ini: cursor, fin });
    cursor = fin;
  }
  let horasTurnos = 0;
  for (const t of normales) {
    if (t.horas_estimadas == null) {
      sinEstimar++;
      continue;
    }
    horasTurnos += Number(t.horas_estimadas);
    const fin = avanzar(cursor, Number(t.horas_estimadas), cfg);
    bloques.push({ ini: cursor, fin, turno: t });
    cursor = fin;
  }

  return {
    horasTrabajos,
    horasTurnos,
    sinEstimar,
    hayTrabajo: cursor > inicio,
    finTrabajo: cursor,
    primerLibre: siguienteLaborable(cursor, cfg),
    bloques,
    sobreturnos,
  };
}

// Horas ocupadas de un día (según los bloques encadenados).
export function horasOcupadasDia(bloques, diaMs, cfg) {
  const w = ventanaDelDia(diaMs, cfg);
  if (!w) return 0;
  let ms = 0;
  for (const b of bloques) ms += Math.max(0, Math.min(b.fin, w.fin) - Math.max(b.ini, w.ini));
  return ms / H;
}

// Para "+ Turno": la hora sugerida para una fecha elegida.
// - Si ese día es antes del primer turno libre: el primer turno libre.
// - Si es ese mismo día: la hora del primer turno libre.
// - Si es después: el arranque del horario.
export function sugerenciaParaFecha(fecha, cap, cfg) {
  const dia = instanteDe(fecha, 0);
  const diaLibre = inicioDia(cap.primerLibre);
  if (dia < diaLibre) return cap.primerLibre;
  if (dia === diaLibre) return cap.primerLibre;
  return siguienteLaborable(dia + cfg.hora_inicio * H, cfg);
}

// ── Turnos ──────────────────────────────────────────────────────────────────
export async function guardarTurno(turno) {
  const { data, error } = await supabase.from("turnos").insert(turno).select("*").single();
  if (error) throw error;
  return data;
}

export async function cambiarEstadoTurno(id, estado, extra = {}) {
  const { error } = await supabase.from("turnos").update({ estado, ...extra }).eq("id", id);
  if (error) throw error;
}

// "Hola Juan, te confirmamos el turno en Hayden Mecánica el jueves 11/12 a las 9:00 para service."
export function mensajeTurno(turno) {
  const ms = new Date(turno.fecha_hora).getTime();
  const nombre = turno.cliente_nombre?.trim().split(/\s+/)[0];
  const para = turno.descripcion?.trim() ? ` para ${turno.descripcion.trim().replace(/\.$/, "")}` : "";
  const auto = [turno.marca, turno.modelo].filter(Boolean).join(" ");
  const conAuto = auto ? ` (${auto}${turno.patente ? ` ${turno.patente}` : ""})` : turno.patente ? ` (${turno.patente})` : "";
  return `Hola${nombre ? ` ${nombre}` : ""}, te confirmamos el turno en Hayden Mecánica el ${fmtDiaLargo(ms)} a las ${fmtHoraCorta(ms)}${para}${conAuto}. ¡Te esperamos!`;
}

// "Confirmar por WhatsApp": abre WhatsApp al cliente con el mensaje armado.
export function abrirWhatsappTurno(turno) {
  const tel = telefonoWhatsapp(turno.cliente_telefono);
  window.open(`https://wa.me/${tel || ""}?text=${encodeURIComponent(mensajeTurno(turno))}`, "_blank");
}
