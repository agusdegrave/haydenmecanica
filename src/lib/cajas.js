import { supabase } from "./supabaseClient";
import { refrescarCatalogo } from "./catalogos";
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
    .order("orden", { ascending: true })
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

// Lo cobrado en efectivo no lleva comprobante; todo lo demás (transferencia,
// Mercado Pago, Titus...) sí. Se marca en cada caja (cajas.es_efectivo, etapa 16).
export const esCajaEfectivo = (c) => Boolean(c?.es_efectivo);

// filas: [{ caja_id, monto }]. La foto del comprobante (etapa 15) es una por
// cobro: si se cobró con varias cajas, queda en todos sus renglones.
export async function guardarCobros(autoId, fecha, filas, nota = null, comprobanteUrl = null) {
  const { error } = await supabase
    .from("cobros")
    .insert(
      filas.map((f) => ({
        auto_id: autoId,
        fecha,
        caja_id: f.caja_id,
        monto: f.monto,
        nota: nota || null,
        comprobante_url: comprobanteUrl,
      }))
    );
  if (error) throw error;
}

export async function guardarMovimiento(mov) {
  const { error } = await supabase.from("movimientos_caja").insert(mov);
  if (error) throw error;
}

// Arqueo de una caja real o Titus. Si no coincide lleva el motivo y queda
// pendiente de aprobación (etapa 20): el saldo se ajusta recién al aprobarlo.
// Devuelve { saldo_app, contado, diferencia, estado }.
export async function hacerArqueo(cajaId, contado, motivo = null) {
  const { data, error } = await supabase.rpc("hacer_arqueo", { p_caja_id: cajaId, p_contado: contado, p_motivo: motivo || null });
  if (error) throw error;
  return data;
}

// Aprobar (ajusta el saldo por la diferencia) o rechazar un arqueo pendiente.
export async function resolverArqueo(arqueoId, aprobar, nota = null) {
  const { data, error } = await supabase.rpc("resolver_arqueo", { p_arqueo_id: arqueoId, p_aprobar: aprobar, p_nota: nota || null });
  if (error) throw error;
  return data;
}

// ¿Este usuario puede aprobar arqueos? (perfiles.aprueba_arqueos, etapa 20).
// Ante cualquier duda, no.
export async function puedeAprobarArqueos() {
  const { data: ses } = await supabase.auth.getSession();
  const userId = ses?.session?.user?.id;
  if (!userId) return false;
  const { data, error } = await supabase.from("perfiles").select("*").eq("user_id", userId).maybeSingle();
  if (error) return false;
  return Boolean(data?.aprueba_arqueos);
}

// Arqueo de control (etapa 18): "Nos deben" (cuenta: "nos_deben", sin caja) y
// "A pagar" (cajaId). Anota lo real, lo que decía la app y la diferencia; no
// ajusta nada. Devuelve { saldo_app, contado, diferencia }.
export async function registrarArqueoControl({ cajaId = null, cuenta = null, contado, saldoApp, motivo = null }) {
  const { data, error } = await supabase.rpc("registrar_arqueo_control", {
    p_caja_id: cajaId,
    p_cuenta: cuenta,
    p_contado: contado,
    p_saldo_app: saldoApp,
    p_motivo: motivo || null,
  });
  if (error) throw error;
  return data;
}

// Nombre de un arqueo del historial (el de "Nos deben" no tiene caja).
export const nombreArqueo = (a) => a.cajas?.nombre || (a.cuenta === "nos_deben" ? "Nos deben (clientes)" : "Caja borrada");

// Últimos movimientos de una caja (cobros, pagos de gastos y movimientos),
// del más nuevo al más viejo. 4 consultas.
export async function traerMovimientosCaja(cajaId, limite = 40) {
  return traerMovimientos({ cajaId, limite });
}

// Movimientos de una caja o de TODAS (cajaId null). Cada renglón:
// { id, clase: cobro | gasto | proveedor | movimiento, fecha, creado, texto,
//   monto (con signo, visto desde la caja), cajaId, auto, raw }. Una
// transferencia, vista en "todas", es un solo renglón "A → B" (monto sin
// signo). En "todas", cada gasto es UN renglón (su total, con todas sus cajas
// en cajaIds); en una caja, solo lo que se pagó con ella.
export async function traerMovimientos({ cajaId = null, limite = 40 } = {}) {
  const porCaja = (q, campo = "caja_id") => (cajaId ? q.eq(campo, cajaId) : q);
  const [cobros, pagos, movs, aProveedores] = await Promise.all([
    porCaja(supabase.from("cobros").select("id, fecha, monto, caja_id, nota, comprobante_url, created_at, autos(id, patente, marca, modelo), cajas(nombre)"))
      .order("fecha", { ascending: false })
      .limit(limite),
    // Gastos pagados (al menos en parte) con esta caja; solo su pago con ella.
    (cajaId
      ? supabase.from("gastos").select("id, fecha, concepto, created_at, gasto_pagos!inner(id, monto, caja_id)").eq("gasto_pagos.caja_id", cajaId)
      : supabase.from("gastos").select("id, fecha, tipo, concepto, total, cobrar_al_cliente, comprobante_url, created_at, gasto_pagos(id, monto, caja_id), autos(id, patente, marca, modelo)")
    )
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limite),
    (cajaId
      ? supabase.from("movimientos_caja").select("*").or(`caja_id.eq.${cajaId},caja_destino_id.eq.${cajaId}`)
      : supabase.from("movimientos_caja").select("*")
    )
      .order("fecha", { ascending: false })
      .limit(limite),
    porCaja(supabase.from("pagos_proveedor").select("id, fecha, monto, caja_id, created_at, proveedores(nombre)"))
      .order("fecha", { ascending: false })
      .limit(limite),
  ]);
  for (const r of [cobros, pagos, movs, aProveedores]) if (r.error) throw r.error;

  const lista = [
    ...cobros.data.map((c) => ({
      id: `c-${c.id}`,
      clase: "cobro",
      cajaId: c.caja_id,
      fecha: c.fecha,
      creado: c.created_at,
      texto: `Cobro${c.autos?.patente ? ` ${c.autos.patente}` : ""}${c.comprobante_url ? " 🧾" : ""}`,
      monto: Number(c.monto),
      auto: c.autos,
      raw: { ...c, monto: Number(c.monto) },
    })),
    ...(cajaId ? [] : pagos.data).map((g) => ({
      id: `g-${g.id}`,
      clase: "gasto",
      gastoId: g.id,
      cajaIds: (g.gasto_pagos || []).map((p) => p.caja_id),
      fecha: g.fecha,
      creado: g.created_at,
      texto:
        g.concepto +
        (g.tipo === "asignado" ? ` · ${g.autos?.patente || "Auto"}${g.cobrar_al_cliente ? "" : " · Absorbe taller"}` : " · General") +
        (g.comprobante_url ? " 🧾" : ""),
      monto: -Number(g.total),
      auto: g.autos,
    })),
    ...(cajaId ? pagos.data : []).flatMap((g) =>
      g.gasto_pagos.map((p) => ({
        id: `p-${p.id}`,
        clase: "gasto",
        gastoId: g.id,
        cajaId: p.caja_id,
        fecha: g.fecha,
        creado: g.created_at,
        texto: g.concepto,
        monto: -Number(p.monto),
      }))
    ),
    ...aProveedores.data.map((p) => ({
      id: `pp-${p.id}`,
      clase: "proveedor",
      cajaId: p.caja_id,
      fecha: p.fecha,
      creado: p.created_at,
      texto: `Pago a ${p.proveedores?.nombre || "proveedor"}`,
      monto: -Number(p.monto),
      raw: p,
    })),
    ...movs.data.map((m) => {
      const entra = m.tipo === "transferencia" && m.caja_destino_id === cajaId;
      const todas = !cajaId && m.tipo === "transferencia";
      const textos = {
        saldo_inicial: "Saldo inicial",
        retiro_socio: `Retiro de ${m.socio === "titus" ? "Titus" : "Hayden"}`,
        transferencia: todas ? "Transferencia" : entra ? "Transferencia recibida" : "Transferencia enviada",
        // Ajuste con signo: el del arqueo, o un movimiento manual (ingreso / egreso suelto).
        ajuste: m.nota === "Arqueo" ? "Ajuste por arqueo" : Number(m.monto) > 0 ? "Ingreso manual" : "Egreso manual",
      };
      const signo = todas ? 1 : m.tipo === "retiro_socio" || (m.tipo === "transferencia" && !entra) ? -1 : 1;
      return {
        id: `m-${m.id}`,
        clase: "movimiento",
        tipo: m.tipo === "ajuste" && m.nota !== "Arqueo" ? "manual" : m.tipo,
        cajaId: m.caja_id,
        cajaDestinoId: m.caja_destino_id,
        fecha: m.fecha,
        creado: m.created_at,
        texto: textos[m.tipo] + (m.nota && m.nota !== "Arqueo" ? ` · ${m.nota}` : ""),
        monto: signo * Number(m.monto),
        raw: { ...m, monto: Number(m.monto) },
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
    .select("id, fecha, caja_id, monto, nota, comprobante_url, created_at, autos(id, patente, marca, modelo), cajas(nombre)")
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

// Foto del comprobante de un cobro ya guardado (agregarla o cambiarla).
export async function guardarComprobanteCobro(id, url) {
  const { error } = await supabase.from("cobros").update({ comprobante_url: url }).eq("id", id);
  if (error) throw error;
}

// Editar / borrar un movimiento de caja (transferencia, retiro, saldo inicial,
// ingreso o egreso manual). monto con el signo que se guarda.
export async function editarMovimiento(id, { monto, fecha, nota }) {
  const { error } = await supabase.from("movimientos_caja").update({ monto, fecha, nota }).eq("id", id);
  if (error) throw error;
}

export async function borrarMovimiento(id) {
  const { error } = await supabase.from("movimientos_caja").delete().eq("id", id);
  if (error) throw error;
}

export async function borrarPagoProveedor(id) {
  const { error } = await supabase.from("pagos_proveedor").delete().eq("id", id);
  if (error) throw error;
}

export async function borrarCobro(id) {
  const { error } = await supabase.from("cobros").delete().eq("id", id);
  if (error) throw error;
}

// ── Arqueos (pestaña Caja › Arqueos) ───────────────────────────────────────
export async function traerArqueos(limite = 200) {
  const { data, error } = await supabase
    .from("arqueos_caja")
    .select("*, cajas(nombre)")
    .order("created_at", { ascending: false })
    .limit(limite);
  if (error) throw error;
  return data.map((a) => ({
    ...a,
    contado: Number(a.contado),
    saldo_app: Number(a.saldo_app),
    diferencia: Number(a.diferencia),
  }));
}

// ── Grupos y orden de cajas (etapa 14) ─────────────────────────────────────
export async function traerGruposCaja() {
  const { data, error } = await supabase.from("grupos_caja").select("*").order("orden").order("created_at");
  if (error) throw error;
  return data;
}

export async function crearGrupoCaja(nombre, orden) {
  const { error } = await supabase.from("grupos_caja").insert({ nombre: nombre.trim(), orden });
  if (error) throw error.code === "23505" ? new Error("Ya hay un grupo con ese nombre.") : error;
}

export async function renombrarGrupoCaja(id, nombre) {
  const { error } = await supabase.from("grupos_caja").update({ nombre: nombre.trim() }).eq("id", id);
  if (error) throw error.code === "23505" ? new Error("Ya hay un grupo con ese nombre.") : error;
}

// Solo vacíos (la base también lo impide: cajas.grupo_id es "on delete restrict").
export async function borrarGrupoCaja(id) {
  const { error } = await supabase.from("grupos_caja").delete().eq("id", id);
  if (error) throw error.code === "23503" ? new Error("El grupo tiene cajas: movelas antes de borrarlo.") : error;
}

// Orden de los grupos: lista de ids en el orden nuevo.
export async function ordenarGrupos(ids) {
  const r = await Promise.all(ids.map((id, i) => supabase.from("grupos_caja").update({ orden: i + 1 }).eq("id", id)));
  const e = r.find((x) => x.error);
  if (e) throw e.error;
}

// Orden de las cajas: { grupoId: [ids...] } con el orden nuevo de cada grupo
// tocado (también pasa la caja de grupo).
export async function ordenarCajas(porGrupo) {
  const pedidos = Object.entries(porGrupo).flatMap(([grupoId, ids]) =>
    ids.map((id, i) => supabase.from("cajas").update({ grupo_id: grupoId, orden: i + 1 }).eq("id", id))
  );
  const r = await Promise.all(pedidos);
  const e = r.find((x) => x.error);
  if (e) throw e.error;
}

export async function crearCaja(nombre, grupoId, orden, esEfectivo = false) {
  const { error } = await supabase
    .from("cajas")
    .insert({ nombre: nombre.trim(), grupo_id: grupoId, orden, es_efectivo: esEfectivo });
  if (error) throw error.code === "23505" ? new Error("Ya hay una caja con ese nombre (puede estar archivada).") : error;
  await refrescarCatalogo("cajas");
}

export async function editarCaja(id, nombre, esEfectivo) {
  const { error } = await supabase.from("cajas").update({ nombre: nombre.trim(), es_efectivo: esEfectivo }).eq("id", id);
  if (error) throw error.code === "23505" ? new Error("Ya hay una caja con ese nombre.") : error;
  await refrescarCatalogo("cajas");
}

// ¿La caja tiene algo cargado? (cobros, pagos de gastos, movimientos, pagos a
// proveedores o arqueos). Con algo, se archiva; sin nada, se puede borrar.
export async function cajaUsada(id) {
  const contar = (q) => q.then(({ count, error }) => {
    if (error) throw error;
    return count || 0;
  });
  const cuentas = await Promise.all([
    contar(supabase.from("cobros").select("id", { count: "exact", head: true }).eq("caja_id", id)),
    contar(supabase.from("gasto_pagos").select("id", { count: "exact", head: true }).eq("caja_id", id)),
    contar(supabase.from("movimientos_caja").select("id", { count: "exact", head: true }).or(`caja_id.eq.${id},caja_destino_id.eq.${id}`)),
    contar(supabase.from("pagos_proveedor").select("id", { count: "exact", head: true }).eq("caja_id", id)),
    contar(supabase.from("arqueos_caja").select("id", { count: "exact", head: true }).eq("caja_id", id)),
  ]);
  return cuentas.some((n) => n > 0);
}

export async function archivarCaja(id) {
  const { error } = await supabase.from("cajas").update({ activa: false }).eq("id", id);
  if (error) throw error;
  await refrescarCatalogo("cajas");
}

export async function borrarCaja(id) {
  const { error } = await supabase.from("cajas").delete().eq("id", id);
  if (error) throw error.code === "23503" ? new Error("La caja tiene movimientos: se puede archivar, no borrar.") : error;
  await refrescarCatalogo("cajas");
}

// Caja Titus: compensaciones con Titus. Positivo = a favor del taller (cobros
// que entraron a Titus, se descuentan del alquiler); negativo = gastos que
// pagó Titus y hay que devolverle.
export function textoTitus(saldo) {
  if (saldo > 0) return "A favor del taller: Titus nos debe (se descuenta del alquiler).";
  if (saldo < 0) return "En contra: gastos que pagó Titus y hay que compensarle.";
  return "Sin nada pendiente con Titus.";
}
