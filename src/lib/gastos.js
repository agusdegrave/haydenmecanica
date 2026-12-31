import { supabase } from "./supabaseClient";
import { comprimirImagen, conLimite, LIMITE_FOTO_MS } from "./imagen";

// Gastos del taller (etapa 10). Un gasto es "general" (luz, herramientas...)
// o "asignado" a un auto (y opcionalmente a uno de sus trabajos). Los gastos
// asignados SON los repuestos del auto: si cobrar_al_cliente, se le cobran al
// costo; si no, los absorbe el taller (bajan la ganancia del trabajo).
// Se paga con una o más cajas (gasto_pagos). El total = suma de los pagos.

// "*": trae todas las columnas del gasto (también es_extra, etapa 19; si esa
// columna todavía no existe en la base, la consulta no se rompe).
// Lo único que se pide de un gasto si el usuario no ve plata (ayudante).
export const SELECT_GASTO_SIN_PLATA = "id, concepto, fecha, tipo, es_extra, ot_id, created_at";
export const SELECT_GASTO =
  "*, gasto_pagos(id, caja_id, monto, cajas(tipo)), proveedores(nombre), autos(patente, marca, modelo), " +
  "ordenes_trabajo(titulo)";

// Fecha de hoy en el celular, "YYYY-MM-DD".
export function hoyISO() {
  const d = new Date();
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

// "2026-12-04" -> "04/12"
export function fmtFechaCorta(iso) {
  if (!iso) return "";
  const [, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}`;
}

export async function traerUltimosGastos(limite = 30) {
  const { data, error } = await supabase
    .from("gastos")
    .select(SELECT_GASTO)
    .order("fecha", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limite);
  if (error) throw error;
  return data;
}

// Un gasto completo (para abrirlo a editar desde Caja › Movimientos).
export async function traerGasto(id) {
  const { data, error } = await supabase.from("gastos").select(SELECT_GASTO).eq("id", id).single();
  if (error) throw error;
  return data;
}

// Autos en el taller (no entregados), para elegir a cuál va el gasto.
export async function traerAutosEnTaller() {
  const { data, error } = await supabase
    .from("autos")
    .select("id, patente, marca, modelo, ordenes_trabajo(id, titulo, created_at)")
    .is("fecha_egreso", null)
    .order("patente", { ascending: true });
  if (error) throw error;
  return data.map((a) => ({
    ...a,
    ordenes_trabajo: [...(a.ordenes_trabajo || [])].sort((x, y) => x.created_at.localeCompare(y.created_at)),
  }));
}

// Conceptos ya usados (sin repetir), los del mismo tipo primero.
export async function traerConceptos() {
  const { data, error } = await supabase
    .from("gastos")
    .select("concepto, tipo")
    .order("created_at", { ascending: false })
    .limit(400);
  if (error) throw error;
  return data;
}

export function sugerirConceptos(usados, tipo, texto, max = 5) {
  const t = texto.trim().toLowerCase();
  const vistos = new Set();
  const mismos = [];
  const otros = [];
  for (const u of usados || []) {
    const c = u.concepto?.trim();
    if (!c) continue;
    const k = c.toLowerCase();
    if (vistos.has(k) || k === t) continue;
    if (t && !k.includes(t)) continue;
    vistos.add(k);
    (u.tipo === tipo ? mismos : otros).push(c);
  }
  return [...mismos, ...otros].slice(0, max);
}

// Sube la foto del comprobante de un gasto o de un cobro (ya comprimida o no).
// carpeta: id del gasto, o "cobros/<id del auto>". Nombre único: el bucket no
// deja pisar archivos.
export async function subirComprobante(carpeta, archivoOBlob) {
  const blob = archivoOBlob instanceof File ? await comprimirImagen(archivoOBlob) : archivoOBlob;
  const path = `${carpeta}/${crypto.randomUUID()}.jpg`;
  const { error } = await conLimite(
    supabase.storage.from("comprobantes").upload(path, blob, { contentType: "image/jpeg" }),
    LIMITE_FOTO_MS,
    "La foto está tardando demasiado."
  );
  if (error) throw error;
  return supabase.storage.from("comprobantes").getPublicUrl(path).data.publicUrl;
}

// Alta o edición, con sus pagos, todo junto (función guardar_gasto del SQL).
export async function guardarGasto(gasto, pagos) {
  const { data, error } = await conLimite(
    supabase.rpc("guardar_gasto", { p_gasto: gasto, p_pagos: pagos }),
    LIMITE_FOTO_MS,
    "No se pudo guardar: la conexión está tardando demasiado. Probá de nuevo."
  );
  if (error) throw error;
  return data;
}

export async function eliminarGasto(id) {
  const { error } = await supabase.from("gastos").delete().eq("id", id);
  if (error) throw error;
}
