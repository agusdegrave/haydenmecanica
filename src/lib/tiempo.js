// Mapea cada evento al tramo que abre. `terminar` cierra el tramo sin abrir uno nuevo.
const TRAMO_QUE_ABRE = {
  iniciar: "trabajo",
  reanudar: "trabajo",
  volver_repuestos: "trabajo",
  pausar: "pausas",
  ir_repuestos: "repuestos",
  terminar: null,
};

export function formatDuracion(ms) {
  if (!ms || ms < 0) ms = 0;
  const totalMin = Math.floor(ms / 60000);
  const dias = Math.floor(totalMin / 1440);
  const horas = Math.floor((totalMin % 1440) / 60);
  const min = totalMin % 60;

  if (dias > 0) return `${dias}d ${horas}h`;
  if (horas > 0) return `${horas}h ${min}m`;
  return `${min}m`;
}

// Tiempo que un auto lleva en el taller: "3 días 4 h", "5 h 20 min", "12 min".
export function formatEstadia(ms) {
  if (!ms || ms < 0) ms = 0;
  const totalMin = Math.floor(ms / 60000);
  const dias = Math.floor(totalMin / 1440);
  const horas = Math.floor((totalMin % 1440) / 60);
  const min = totalMin % 60;

  if (dias > 0) return `${dias} ${dias === 1 ? "día" : "días"} ${horas} h`;
  if (horas > 0) return `${horas} h ${min} min`;
  return `${min} min`;
}

// Fecha y hora (DD/MM HH:MM) para ingreso y egreso del auto.
export function fmtFechaHora(fechaISO) {
  if (!fechaISO) return "-";
  return `${fmtFecha(fechaISO)} ${fmtHora(fechaISO)}`;
}

// HH:MM:SS para el cronómetro grande.
export function fmtHHMMSS(ms) {
  if (!ms || ms < 0) ms = 0;
  const totalSeg = Math.floor(ms / 1000);
  const h = Math.floor(totalSeg / 3600);
  const m = Math.floor((totalSeg % 3600) / 60);
  const s = totalSeg % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

// M:SS (o H:MM:SS si pasa la hora) para los sub-tiempos de repuestos/pausas.
export function fmtCorto(ms) {
  if (!ms || ms < 0) ms = 0;
  const totalSeg = Math.floor(ms / 1000);
  const h = Math.floor(totalSeg / 3600);
  const m = Math.floor((totalSeg % 3600) / 60);
  const s = totalSeg % 60;
  const pad = (n) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// iOS ignora la opción `timeZone` de toLocaleTimeString. Argentina es
// siempre UTC-3 (sin horario de verano), así que se resta a mano.
export function fmtHora(fechaISO) {
  const ms = new Date(fechaISO).getTime() - 3 * 60 * 60 * 1000;
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

// Fecha corta (DD/MM) para recomendaciones, que pueden verse días o semanas
// después. Mismo truco de UTC-3 a mano que fmtHora.
export function fmtFecha(fechaISO) {
  const ms = new Date(fechaISO).getTime() - 3 * 60 * 60 * 1000;
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getUTCDate())}/${pad(d.getUTCMonth() + 1)}`;
}

export function tiempoDesde(fechaISO, ahora = Date.now()) {
  return ahora - new Date(fechaISO).getTime();
}

// Los tiempos no se guardan como contador: se recalculan siempre recorriendo
// los eventos con su timestamp, para que nunca queden desincronizados.
// Devuelve { trabajo, repuestos, pausas } en ms.
export function computeTramos(eventos = [], ahora = Date.now()) {
  const ordenados = [...eventos].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );

  const totales = { trabajo: 0, repuestos: 0, pausas: 0 };
  let tramoActual = null;
  let inicioTramo = null;

  for (const ev of ordenados) {
    if (ev.tipo === "complicacion") continue; // no abre ni cierra tramo

    const t = new Date(ev.created_at).getTime();
    if (tramoActual !== null) {
      totales[tramoActual] += t - inicioTramo;
    }

    const siguiente = TRAMO_QUE_ABRE[ev.tipo] ?? null;
    tramoActual = siguiente;
    inicioTramo = siguiente !== null ? t : null;
  }

  if (tramoActual !== null) {
    totales[tramoActual] += ahora - inicioTramo;
  }

  return totales;
}

export function tiempoTrabajadoNeto(eventos = [], ahora = Date.now()) {
  return computeTramos(eventos, ahora).trabajo;
}

// dd/mm/aaaa hh:mm (hora argentina, mismo truco de UTC-3 a mano) para la
// firma del peritaje y su PDF.
export function fmtFechaHoraLarga(fechaISO) {
  if (!fechaISO) return "-";
  const d = new Date(new Date(fechaISO).getTime() - 3 * 60 * 60 * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

// Estadía corta: "3 d 4 h", "5 h 20 m", "40 m" (etapa 13).
export function fmtEstadiaCorta(ms) {
  if (!ms || ms < 0) ms = 0;
  const totalMin = Math.floor(ms / 60000);
  const dias = Math.floor(totalMin / 1440);
  const horas = Math.floor((totalMin % 1440) / 60);
  const min = totalMin % 60;
  if (dias > 0) return `${dias} d ${horas} h`;
  if (horas > 0) return `${horas} h ${min} m`;
  return `${min} m`;
}

// "2,5 días" (promedio de estadía).
export function fmtDias(ms) {
  const d = (ms || 0) / 86_400_000;
  return `${String(Math.round(d * 10) / 10).replace(".", ",")} ${Math.round(d * 10) / 10 === 1 ? "día" : "días"}`;
}
