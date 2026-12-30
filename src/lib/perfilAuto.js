import { supabase } from "./supabaseClient";

// Perfil del auto: todas las veces que vino (cada ingreso es una fila de
// `autos`; se juntan por la patente), del más nuevo al más viejo.

const SELECT =
  "id, patente, marca, modelo, anio, color, foto_url, cliente_nombre, cliente_telefono, km_ingreso, fecha_ingreso, fecha_egreso, " +
  "origenes(nombre), " +
  "ordenes_trabajo(id, titulo, estado, mano_obra, token_publico, created_at, ot_eventos(tipo, created_at)), " +
  "gastos(total, cobrar_al_cliente, gasto_pagos(monto, cajas(tipo)))";

export async function traerPerfilAuto(patente) {
  const { data, error } = await supabase
    .from("autos")
    .select(SELECT)
    .eq("patente", patente)
    .order("fecha_ingreso", { ascending: false });
  if (error) throw error;
  return data || [];
}
