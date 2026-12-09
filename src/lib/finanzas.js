import { supabase } from "./supabaseClient";
import { SELECT_GASTO } from "./gastos";
import { montoDelTaller, repuestosAbsorbidos, repuestosCobrados } from "./dinero";
import { tiempoTrabajadoNeto } from "./tiempo";
import { nombreEnCatalogo } from "./catalogos";

// ── Finanzas (etapa 11) ─────────────────────────────────────────────────────
// Reglas (también en CLAUDE.md):
// - Un auto cuenta en el mes en que se ENTREGA (autos.fecha_egreso, hora
//   argentina). Los que siguen en el taller no cuentan todavía.
// - Facturado = mano de obra de los autos entregados + sus repuestos que se
//   cobran. Los repuestos que se cobran van al costo: no son ganancia.
// - Ganancia neta = mano de obra de los autos entregados − sus repuestos
//   absorbidos − gastos generales con fecha del mes.
// - Gastos del mes = gastos generales + repuestos que absorbe el taller (de
//   los autos entregados). Los repuestos que se le cobran al cliente NO van
//   (entran y salen igual): se muestran aparte como "Repuestos de clientes".
//   Lo que pagó el cliente directo (caja "Pagó el cliente") no cuenta en nada.
// - Horas = tiempo neto del cronómetro (ot_eventos).

export const INICIO_PRUEBA = "2026-12"; // primer mes del acuerdo de sociedad
export const MESES_PRUEBA = 6;
// Alerta del acuerdo: promedio de ganancia de los meses 4 a 6 de prueba.
export const PROMEDIO_MINIMO_PRUEBA = 4_000_000;
export const RETIRO_SOCIO = 2_000_000; // lo que tiene que sacar cada socio por mes

// Puntos de equilibrio (etapa 13), medidos contra la mano de obra del mes:
// - Negocio: gastos del mes + $2.000.000 de Agustín Hayden.
// - Socios: gastos del mes + $2.000.000 (Hayden) + $2.000.000 (Titus).
export function equilibrios(numeros) {
  const medir = (meta) => ({
    meta,
    pct: meta > 0 ? (numeros.manoObra / meta) * 100 : 100,
    falta: Math.max(0, meta - numeros.manoObra),
  });
  return {
    negocio: medir(numeros.gastosTotal + RETIRO_SOCIO),
    socios: medir(numeros.gastosTotal + 2 * RETIRO_SOCIO),
  };
}
export const GARANTIA_HAYDEN = 2_000_000; // lo que retira Hayden como mínimo
export const LIMITE_DEUDA = 6_000_000; // deuda acumulada de Hayden

// ── Meses ("2026-12") ───────────────────────────────────────────────────────
const NOMBRES_MES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];
const pad = (n) => String(n).padStart(2, "0");

// Argentina es siempre UTC-3 (mismo truco que src/lib/tiempo.js).
function fechaArgentina(ms) {
  return new Date(ms - 3 * 60 * 60 * 1000);
}

export function mesActual(ahora = Date.now()) {
  const d = fechaArgentina(ahora);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

export function sumarMeses(mes, n) {
  const [a, m] = mes.split("-").map(Number);
  const total = a * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${pad((total % 12) + 1)}`;
}

// Cuántos meses van de `desde` a `hasta` (0 si es el mismo).
export function mesesEntre(desde, hasta) {
  const [a1, m1] = desde.split("-").map(Number);
  const [a2, m2] = hasta.split("-").map(Number);
  return (a2 * 12 + m2) - (a1 * 12 + m1);
}

export function nombreMes(mes) {
  const [a, m] = mes.split("-").map(Number);
  return `${NOMBRES_MES[m - 1]} ${a}`;
}

export function nombreMesCorto(mes) {
  const [a, m] = mes.split("-").map(Number);
  return `${NOMBRES_MES[m - 1].slice(0, 3)} ${String(a).slice(2)}`;
}

// Fechas límite del mes: [desde, hasta) como fecha y como instante (00:00 de
// Argentina = 03:00 UTC).
export function rangoMes(mes) {
  const sig = sumarMeses(mes, 1);
  return {
    desdeFecha: `${mes}-01`,
    hastaFecha: `${sig}-01`,
    desdeISO: `${mes}-01T03:00:00.000Z`,
    hastaISO: `${sig}-01T03:00:00.000Z`,
  };
}

export function mesDeTimestamp(iso) {
  return mesActual(new Date(iso).getTime());
}

export function mesDeFecha(fecha) {
  return fecha ? fecha.slice(0, 7) : null;
}

// Número de mes del período de prueba (1 = diciembre 2026). 0 o menos = antes.
export function numeroMesPrueba(mes) {
  return mesesEntre(INICIO_PRUEBA, mes) + 1;
}

// ── Formatos ────────────────────────────────────────────────────────────────
// "$1.234.567" / "−$500.000" (redondeado al peso).
export function fmtPlata(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "-";
  const v = Math.round(Number(n));
  const abs = Math.abs(v).toLocaleString("es-AR");
  return v < 0 ? `−$${abs}` : `$${abs}`;
}

// 45000000 ms -> "12,5 h"
export function fmtHoras(ms) {
  const h = (ms || 0) / 3_600_000;
  if (h === 0) return "0 h";
  const txt = h >= 10 ? Math.round(h).toLocaleString("es-AR") : h.toFixed(1).replace(".", ",").replace(",0", "");
  return `${txt} h`;
}

// Mano de obra por hora trabajada (null si no hay horas).
export function porHora(plata, ms) {
  const h = (ms || 0) / 3_600_000;
  return h > 0 ? Math.round(plata / h) : null;
}

export function nombreTipo(tipoId) {
  if (!tipoId) return "Sin tipo";
  return nombreEnCatalogo("tipos_trabajo", tipoId) || "Otro tipo";
}

export const esCajaTitus = (caja) => caja?.tipo === "titus" || (!caja?.tipo && caja?.nombre?.trim().toLowerCase() === "titus");

// ── Datos ───────────────────────────────────────────────────────────────────
const SELECT_AUTO_FIN =
  "id, patente, marca, modelo, fecha_ingreso, fecha_egreso, " +
  "ordenes_trabajo(id, titulo, mano_obra, tipo_trabajo_id, horas_estimadas, created_at, ot_eventos(tipo, created_at)), " +
  "gastos(id, tipo, fecha, concepto, ot_id, total, cobrar_al_cliente, gasto_pagos(caja_id, monto, cajas(tipo)))";

// Todo lo de los meses desde..hasta (inclusive) en 2 consultas: autos
// entregados (con trabajos, eventos y repuestos) y gastos con fecha en el rango.
export async function traerDatosMeses(desde, hasta) {
  const a = rangoMes(desde);
  const b = rangoMes(hasta);
  const [autos, gastos] = await Promise.all([
    supabase
      .from("autos")
      .select(SELECT_AUTO_FIN)
      .gte("fecha_egreso", a.desdeISO)
      .lt("fecha_egreso", b.hastaISO),
    supabase
      .from("gastos")
      .select(SELECT_GASTO)
      .gte("fecha", a.desdeFecha)
      .lt("fecha", b.hastaFecha)
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);
  if (autos.error) throw autos.error;
  if (gastos.error) throw gastos.error;
  return { autos: autos.data, gastos: gastos.data };
}

// "Esperado del mes" (etapa 13): además de lo facturado, la mano de obra de
// los trabajos de los autos que siguen en el taller (solo en el mes actual:
// todavía no se entregaron ni se cobraron) y el monto estimado de los turnos
// pendientes del mes (mes actual o futuro). 2 consultas.
export async function traerEsperado(mes) {
  const actual = mesActual();
  if (mes < actual) return { trabajos: [], turnos: [] };
  const r = rangoMes(mes);
  const [autos, turnos] = await Promise.all([
    mes === actual
      ? supabase.from("autos").select("id, patente, marca, modelo, ordenes_trabajo(id, titulo, mano_obra, estado)").is("fecha_egreso", null)
      : Promise.resolve({ data: [] }),
    supabase
      .from("turnos")
      .select("id, fecha_hora, patente, cliente_nombre, descripcion, monto_estimado")
      .eq("estado", "pendiente")
      .gte("fecha_hora", r.desdeISO)
      .lt("fecha_hora", r.hastaISO)
      .order("fecha_hora", { ascending: true }),
  ]);
  if (autos.error) throw autos.error;
  if (turnos.error) throw turnos.error;
  return {
    trabajos: autos.data.flatMap((a) =>
      (a.ordenes_trabajo || []).map((o) => ({
        id: o.id,
        autoId: a.id,
        patente: a.patente,
        titulo: o.titulo,
        terminado: o.estado === "terminada",
        manoObra: Number(o.mano_obra || 0),
      }))
    ),
    turnos: turnos.data.map((t) => ({ ...t, monto: Number(t.monto_estimado || 0) })),
  };
}

export async function traerCierres() {
  const { data, error } = await supabase.from("cierres_mensuales").select("*").order("mes", { ascending: true });
  if (error) throw error;
  return data.map((c) => ({ ...c, mesKey: c.mes.slice(0, 7) }));
}

// Meses cerrados ("2026-12"), para avisar al editar un gasto viejo.
export async function traerMesesCerrados() {
  const { data, error } = await supabase.from("cierres_mensuales").select("mes");
  if (error) throw error;
  return new Set(data.map((c) => c.mes.slice(0, 7)));
}

const suma = (lista, f) => lista.reduce((acc, x) => acc + Number(f(x) || 0), 0);

function resumenTitulos(trabajos) {
  if (trabajos.length === 0) return "Sin trabajos";
  const resto = trabajos.length - 1;
  return resto > 0 ? `${trabajos[0].titulo} + ${resto} más` : trabajos[0].titulo;
}

// Números de un mes a partir de los datos traídos (pueden ser de varios meses).
export function resumenMes(mes, datos, { cajaTitusId = null, ahora = Date.now() } = {}) {
  const autos = (datos?.autos || [])
    .filter((a) => a.fecha_egreso && mesDeTimestamp(a.fecha_egreso) === mes)
    .map((a) => {
      const auto = { id: a.id, patente: a.patente, marca: a.marca, modelo: a.modelo };
      const trabajos = [...(a.ordenes_trabajo || [])]
        .sort((x, y) => x.created_at.localeCompare(y.created_at))
        .map((o) => ({
          id: o.id,
          titulo: o.titulo,
          tipoId: o.tipo_trabajo_id || null,
          manoObra: Number(o.mano_obra || 0),
          horasEstimadas: o.horas_estimadas == null ? null : Number(o.horas_estimadas),
          horasMs: tiempoTrabajadoNeto(o.ot_eventos || [], ahora),
          auto,
        }));
      const asignados = (a.gastos || []).filter((g) => g.tipo === "asignado");
      // Repuestos que se cobran de cada trabajo (los que no tienen trabajo van
      // en un renglón aparte del detalle de Facturado).
      const idsOt = new Set(trabajos.map((t) => t.id));
      for (const t of trabajos) t.repCobrados = repuestosCobrados(asignados.filter((g) => g.ot_id === t.id));
      const repSueltos = repuestosCobrados(asignados.filter((g) => !idsOt.has(g.ot_id)));
      const manoObra = suma(trabajos, (t) => t.manoObra);
      const repCobrados = repuestosCobrados(asignados);
      return {
        ...auto,
        fecha_egreso: a.fecha_egreso,
        trabajos,
        resumen: resumenTitulos(trabajos),
        manoObra,
        repCobrados,
        repAbsorbidos: repuestosAbsorbidos(asignados),
        repSueltos,
        // Repuestos que absorbe el taller (van en el detalle de Gastos del mes).
        absorbidos: asignados.filter((g) => !g.cobrar_al_cliente && montoDelTaller(g) > 0),
        horasMs: suma(trabajos, (t) => t.horasMs),
        // Estadía: de que entró hasta que se entregó (etapa 13).
        estadiaMs: a.fecha_ingreso ? new Date(a.fecha_egreso) - new Date(a.fecha_ingreso) : 0,
        total: manoObra + repCobrados,
      };
    })
    .sort((x, y) => x.fecha_egreso.localeCompare(y.fecha_egreso));

  const trabajos = autos.flatMap((a) => a.trabajos);
  const gastos = (datos?.gastos || []).filter((g) => mesDeFecha(g.fecha) === mes);
  const generales = gastos.filter((g) => g.tipo === "general");

  const manoObra = suma(autos, (a) => a.manoObra);
  const repCobrados = suma(autos, (a) => a.repCobrados);
  const repAbsorbidos = suma(autos, (a) => a.repAbsorbidos);
  const totalGenerales = suma(generales, (g) => g.total);

  // Por tipo de trabajo (los que no tienen tipo, juntos en "Sin tipo").
  const tipos = new Map();
  for (const t of trabajos) {
    const k = t.tipoId || "sin_tipo";
    const x = tipos.get(k) || { tipoId: t.tipoId, cantidad: 0, horasMs: 0, manoObra: 0 };
    x.cantidad += 1;
    x.horasMs += t.horasMs;
    x.manoObra += t.manoObra;
    tipos.set(k, x);
  }

  // Gastos generales por concepto (mismo concepto sin importar mayúsculas).
  const conceptos = new Map();
  for (const g of generales) {
    const k = g.concepto.trim().toLowerCase();
    const x = conceptos.get(k) || { concepto: g.concepto.trim(), total: 0, cantidad: 0 };
    x.total += Number(g.total || 0);
    x.cantidad += 1;
    conceptos.set(k, x);
  }

  const titusPuso = cajaTitusId
    ? suma(gastos.flatMap((g) => g.gasto_pagos || []).filter((p) => p.caja_id === cajaTitusId), (p) => p.monto)
    : 0;

  // Detalle de "Gastos del mes": generales del mes + repuestos absorbidos de
  // los autos entregados (los que suman al número).
  const detalleGastos = [
    ...generales.map((g) => ({ id: g.id, fecha: g.fecha, concepto: g.concepto, auto: null, pagos: g.gasto_pagos || [], monto: Number(g.total || 0) })),
    ...autos.flatMap((a) =>
      a.absorbidos.map((g) => ({ id: g.id, fecha: g.fecha, concepto: g.concepto, auto: a, pagos: g.gasto_pagos || [], monto: montoDelTaller(g) }))
    ),
  ].sort((x, y) => (y.fecha || "").localeCompare(x.fecha || ""));

  return {
    mes,
    autos,
    trabajos,
    gastos,
    detalleGastos,
    numeros: {
      cantAutos: autos.length,
      cantTrabajos: trabajos.length,
      manoObra,
      repCobrados,
      repAbsorbidos,
      generales: totalGenerales,
      facturado: manoObra + repCobrados,
      gastosTotal: repAbsorbidos + totalGenerales,
      ganancia: manoObra - repAbsorbidos - totalGenerales,
      horasMs: suma(autos, (a) => a.horasMs),
      estadiaPromedioMs: autos.length ? suma(autos, (a) => a.estadiaMs) / autos.length : 0,
      titusPuso,
    },
    porTipo: [...tipos.values()].sort((x, y) => y.manoObra - x.manoObra),
    generalesPorConcepto: [...conceptos.values()].sort((x, y) => y.total - x.total),
  };
}

// ── Reparto entre socios (acuerdo 50/50) ────────────────────────────────────
// parte = ganancia / 2.
// - parte >= 2.000.000: Hayden paga deuda con lo que pasa de 2.000.000 (hasta
//   saldarla) y retira el resto.
// - parte < 2.000.000: Hayden retira igual 2.000.000 (garantía) y la
//   diferencia se suma a su deuda.
// Titus recibe = ganancia − lo que retira Hayden (negativo = Titus pone).
export function calcularReparto(ganancia, deudaAnterior = 0) {
  const parte = ganancia / 2;
  let pagoDeuda = 0;
  let retiroHayden;
  let deudaFinal;
  if (parte >= GARANTIA_HAYDEN) {
    pagoDeuda = Math.min(deudaAnterior, parte - GARANTIA_HAYDEN);
    retiroHayden = parte - pagoDeuda;
    deudaFinal = deudaAnterior - pagoDeuda;
  } else {
    retiroHayden = GARANTIA_HAYDEN;
    deudaFinal = deudaAnterior + (GARANTIA_HAYDEN - parte);
  }
  return {
    ganancia,
    parte,
    retiroHayden,
    pagoDeuda,
    deudaAnterior,
    deudaFinal,
    titusRecibe: ganancia - retiroHayden,
  };
}

// Historial mes a mes desde el inicio del acuerdo hasta `hasta`. Los meses
// cerrados salen de su cierre (no cambian); los demás se calculan con la
// ganancia provisoria y la deuda que viene del mes anterior.
export function cadenaSocios(cierres, gananciaDe, hasta) {
  const porMes = new Map(cierres.map((c) => [c.mesKey, c]));
  const filas = [];
  let deuda = 0;
  for (let mes = INICIO_PRUEBA; mesesEntre(mes, hasta) >= 0; mes = sumarMeses(mes, 1)) {
    const c = porMes.get(mes);
    const fila = c
      ? {
          mes,
          cerrado: true,
          cerradoAt: c.cerrado_at,
          ganancia: Number(c.ganancia_neta),
          parte: Number(c.parte),
          retiroHayden: Number(c.retiro_hayden),
          pagoDeuda: Number(c.pago_deuda),
          deudaAnterior: Number(c.deuda_anterior),
          deudaFinal: Number(c.deuda_final),
          titusRecibe: Number(c.titus_recibe),
          detalle: c.detalle || {},
        }
      : { mes, cerrado: false, ...calcularReparto(gananciaDe(mes) ?? 0, deuda) };
    filas.push(fila);
    deuda = fila.deudaFinal;
  }
  return filas;
}

// Alertas del acuerdo para el mes `mes` (en rojo cuando pasan).
export function alertasAcuerdo(filas, mes) {
  const i = filas.findIndex((f) => f.mes === mes);
  if (i < 0) return [];
  const alertas = [];
  const f = filas[i];
  if (f.deudaFinal > LIMITE_DEUDA) {
    alertas.push(`La deuda acumulada de Hayden (${fmtPlata(f.deudaFinal)}) pasa el límite de ${fmtPlata(LIMITE_DEUDA)}.`);
  }
  if (i >= 2 && filas.slice(i - 2, i + 1).every((x) => x.ganancia < 0)) {
    alertas.push("3 meses seguidos con ganancia neta negativa.");
  }
  // Al cumplir el mes 6: promedio de los meses 4, 5 y 6.
  if (i >= MESES_PRUEBA - 1) {
    const ult = filas.slice(MESES_PRUEBA - 3, MESES_PRUEBA);
    const promedio = ult.reduce((acc, x) => acc + x.ganancia, 0) / ult.length;
    if (promedio < PROMEDIO_MINIMO_PRUEBA) {
      alertas.push(
        `Al cumplir el mes ${MESES_PRUEBA}, el promedio de los últimos 3 meses fue ${fmtPlata(promedio)} (menos de ${fmtPlata(PROMEDIO_MINIMO_PRUEBA)}).`
      );
    }
  }
  return alertas;
}

// ── Cierre de mes ───────────────────────────────────────────────────────────
export async function cerrarMes(fila, numeros) {
  const { error } = await supabase.from("cierres_mensuales").insert({
    mes: `${fila.mes}-01`,
    ganancia_neta: fila.ganancia,
    parte: fila.parte,
    retiro_hayden: fila.retiroHayden,
    pago_deuda: fila.pagoDeuda,
    deuda_anterior: fila.deudaAnterior,
    deuda_final: fila.deudaFinal,
    titus_recibe: fila.titusRecibe,
    detalle: numeros,
  });
  if (error) throw error.code === "23505" ? new Error("Ese mes ya está cerrado.") : error;
}

export async function reabrirMes(mes) {
  const { error } = await supabase.from("cierres_mensuales").delete().eq("mes", `${mes}-01`);
  if (error) throw error;
}
