const EVENTOS_INICIO = ["iniciar", "reanudar", "volver_repuestos"];
const EVENTOS_FIN = ["pausar", "ir_repuestos", "terminar"];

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

export function tiempoDesde(fechaISO, ahora = Date.now()) {
  return ahora - new Date(fechaISO).getTime();
}

// Los tiempos no se guardan como contador: se recalculan siempre a partir
// de los eventos con timestamp, para que nunca queden desincronizados.
export function tiempoTrabajadoNeto(eventos = [], ahora = Date.now()) {
  const ordenados = [...eventos].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );
  let total = 0;
  let inicio = null;

  for (const ev of ordenados) {
    const t = new Date(ev.created_at).getTime();
    if (EVENTOS_INICIO.includes(ev.tipo)) {
      if (inicio === null) inicio = t;
    } else if (EVENTOS_FIN.includes(ev.tipo)) {
      if (inicio !== null) {
        total += t - inicio;
        inicio = null;
      }
    }
  }

  if (inicio !== null) total += ahora - inicio;
  return total;
}
