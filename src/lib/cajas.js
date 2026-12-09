import { supabase } from "./supabaseClient";
import { fmtPlata, INICIO_PRUEBA, rangoMes } from "./finanzas";
import { fmtFecha, fmtHora } from "./tiempo";

// Cajas, cobros y movimientos (etapa 11).
// Saldo de una caja = saldo inicial + cobros − pagos de gastos ± movimientos
// (lo calcula la base: función saldo_caja / vista saldos_cajas).
// La caja "Titus" no es plata del taller: no se muestra su saldo.

export async function traerSaldosCajas() {
  const { data, error } = await supabase
    .from("saldos_cajas")
    .select("*")
    .eq("activa", true)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data.map((c) => ({ ...c, id: c.caja_id, saldo: Number(c.saldo) }));
}

// "Por cobrar": autos entregados (desde el inicio del acuerdo) con saldo
// pendiente. Una sola consulta (vista saldos_autos).
export async function traerPorCobrar() {
  const { data, error } = await supabase
    .from("saldos_autos")
    .select("*")
    .gte("fecha_egreso", rangoMes(INICIO_PRUEBA).desdeISO)
    .order("fecha_egreso", { ascending: true });
  if (error) throw error;
  return data
    .map((a) => ({ ...a, falta: Number(a.total) - Number(a.cobrado) }))
    .filter((a) => a.falta > 0);
}

// filas: [{ caja_id, monto }]
export async function guardarCobros(autoId, fecha, filas, nota = null) {
  const { error } = await supabase
    .from("cobros")
    .insert(filas.map((f) => ({ auto_id: autoId, fecha, caja_id: f.caja_id, monto: f.monto, nota: nota || null })));
  if (error) throw error;
}

export async function guardarMovimiento(mov) {
  const { error } = await supabase.from("movimientos_caja").insert(mov);
  if (error) throw error;
}

// Devuelve { saldo_app, contado, diferencia }.
export async function hacerArqueo(cajaId, contado) {
  const { data, error } = await supabase.rpc("hacer_arqueo", { p_caja_id: cajaId, p_contado: contado });
  if (error) throw error;
  return data;
}

// Últimos movimientos de una caja (cobros, pagos de gastos y movimientos),
// del más nuevo al más viejo. 3 consultas.
export async function traerMovimientosCaja(cajaId, limite = 40) {
  const [cobros, pagos, movs, aProveedores] = await Promise.all([
    supabase
      .from("cobros")
      .select("id, fecha, monto, created_at, autos(patente)")
      .eq("caja_id", cajaId)
      .order("fecha", { ascending: false })
      .limit(limite),
    // Gastos pagados (al menos en parte) con esta caja; solo su pago con ella.
    supabase
      .from("gastos")
      .select("fecha, concepto, created_at, gasto_pagos!inner(id, monto, caja_id)")
      .eq("gasto_pagos.caja_id", cajaId)
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limite),
    supabase
      .from("movimientos_caja")
      .select("*")
      .or(`caja_id.eq.${cajaId},caja_destino_id.eq.${cajaId}`)
      .order("fecha", { ascending: false })
      .limit(limite),
    supabase
      .from("pagos_proveedor")
      .select("id, fecha, monto, created_at, proveedores(nombre)")
      .eq("caja_id", cajaId)
      .order("fecha", { ascending: false })
      .limit(limite),
  ]);
  for (const r of [cobros, pagos, movs, aProveedores]) if (r.error) throw r.error;

  const lista = [
    ...cobros.data.map((c) => ({
      id: `c-${c.id}`,
      fecha: c.fecha,
      creado: c.created_at,
      texto: `Cobro${c.autos?.patente ? ` ${c.autos.patente}` : ""}`,
      monto: Number(c.monto),
    })),
    ...pagos.data.flatMap((g) =>
      g.gasto_pagos.map((p) => ({
        id: `p-${p.id}`,
        fecha: g.fecha,
        creado: g.created_at,
        texto: g.concepto,
        monto: -Number(p.monto),
      }))
    ),
    ...aProveedores.data.map((p) => ({
      id: `pp-${p.id}`,
      fecha: p.fecha,
      creado: p.created_at,
      texto: `Pago a ${p.proveedores?.nombre || "proveedor"}`,
      monto: -Number(p.monto),
    })),
    ...movs.data.map((m) => {
      const entra = m.tipo === "transferencia" && m.caja_destino_id === cajaId;
      const textos = {
        saldo_inicial: "Saldo inicial",
        retiro_socio: `Retiro de ${m.socio === "titus" ? "Titus" : "Hayden"}`,
        transferencia: entra ? "Transferencia recibida" : "Transferencia enviada",
        ajuste: m.nota === "Arqueo" ? "Ajuste por arqueo" : "Ajuste",
      };
      const signo = m.tipo === "retiro_socio" || (m.tipo === "transferencia" && !entra) ? -1 : 1;
      return {
        id: `m-${m.id}`,
        fecha: m.fecha,
        creado: m.created_at,
        texto: textos[m.tipo] + (m.nota && m.nota !== "Arqueo" ? ` · ${m.nota}` : ""),
        monto: signo * Number(m.monto),
      };
    }),
  ];
  return lista
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado))
    .slice(0, limite);
}

// "Último arqueo: hoy 18:40 · coincide" / "· diferencia −$5.000".
export function textoArqueo(caja, ahora = Date.now()) {
  if (!caja?.ultimo_arqueo_at) return "Sin arqueos todavía";
  const dia = fmtFecha(caja.ultimo_arqueo_at);
  const cuando =
    dia === fmtFecha(new Date(ahora).toISOString())
      ? "hoy"
      : dia === fmtFecha(new Date(ahora - 86_400_000).toISOString())
        ? "ayer"
        : dia;
  const dif = Number(caja.ultimo_arqueo_diferencia || 0);
  return `Último arqueo: ${cuando} ${fmtHora(caja.ultimo_arqueo_at)} · ${dif === 0 ? "coincide" : `diferencia ${fmtPlata(dif)}`}`;
}

// ── Debemos (etapa 13) ─────────────────────────────────────────────────────
// Compras con la caja "A pagar (cuenta corriente)" − pagos al proveedor.
export async function traerDeudasProveedores() {
  const { data, error } = await supabase.from("deudas_proveedores").select("*");
  if (error) throw error;
  return data
    .map((d) => ({ ...d, deuda: Number(d.deuda), nombre: d.nombre || "Sin proveedor" }))
    .filter((d) => d.deuda > 0)
    .sort((a, b) => b.deuda - a.deuda);
}

export async function pagarProveedor({ proveedor_id, caja_id, monto, fecha, nota }) {
  const { error } = await supabase
    .from("pagos_proveedor")
    .insert({ proveedor_id: proveedor_id || null, caja_id, monto, fecha, nota: nota || null });
  if (error) throw error;
}

// "Titus puso este mes": lo pagado con la caja Titus en gastos con fecha del mes.
export async function traerTitusPusoMes(cajaTitusId, mes) {
  if (!cajaTitusId) return 0;
  const r = rangoMes(mes);
  const { data, error } = await supabase
    .from("gastos")
    .select("id, gasto_pagos!inner(monto, caja_id)")
    .eq("gasto_pagos.caja_id", cajaTitusId)
    .gte("fecha", r.desdeFecha)
    .lt("fecha", r.hastaFecha);
  if (error) throw error;
  return data.flatMap((g) => g.gasto_pagos).reduce((acc, p) => acc + Number(p.monto || 0), 0);
}

// ── Cobros editables (pestaña Caja) ────────────────────────────────────────
export async function traerCobros(limite = 60) {
  const { data, error } = await supabase
    .from("cobros")
    .select("id, fecha, caja_id, monto, nota, created_at, autos(id, patente, marca, modelo), cajas(nombre)")
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limite);
  if (error) throw error;
  return data.map((c) => ({ ...c, monto: Number(c.monto) }));
}

export async function editarCobro(id, { caja_id, monto, fecha }) {
  const { error } = await supabase.from("cobros").update({ caja_id, monto, fecha }).eq("id", id);
  if (error) throw error;
}

export async function borrarCobro(id) {
  const { error } = await supabase.from("cobros").delete().eq("id", id);
  if (error) throw error;
}
