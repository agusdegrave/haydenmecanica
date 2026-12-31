import { supabase } from "./supabaseClient";

// Autos que vuelven: cada ingreso al taller es una fila nueva de `autos`
// (con su peritaje, trabajos, fechas y km). Las visitas de un mismo auto se
// reconocen por la patente (índice idx_autos_patente).

const SELECT_VISITA =
  "id, patente, marca, modelo, anio, color, cliente_nombre, cliente_telefono, origen_id, km_ingreso, " +
  "fecha_ingreso, fecha_egreso";

// Todos los ingresos con esa patente, el más nuevo primero.
export async function visitasDePatente(patente) {
  const { data, error } = await supabase
    .from("autos")
    .select(SELECT_VISITA)
    .eq("patente", patente)
    .order("fecha_ingreso", { ascending: false });
  if (error) throw error;
  return data;
}

// El km más alto registrado en visitas anteriores (o null).
export function kmMaximo(visitas) {
  const kms = (visitas || []).map((v) => v.km_ingreso).filter((k) => k != null);
  return kms.length ? Math.max(...kms) : null;
}

// Visitas anteriores para la ficha: fecha, km, trabajos y total (sin verPlata,
// no se piden los montos).
export async function visitasAnteriores(auto, verPlata = true) {
  const { data, error } = await supabase
    .from("autos")
    .select(
      verPlata
        ? "id, fecha_ingreso, fecha_egreso, km_ingreso, ordenes_trabajo(titulo, mano_obra, created_at), " +
            "gastos(total, cobrar_al_cliente, gasto_pagos(monto, cajas(tipo)))"
        : "id, fecha_ingreso, fecha_egreso, km_ingreso, ordenes_trabajo(titulo, created_at)"
    )
    .eq("patente", auto.patente)
    .neq("id", auto.id)
    .order("fecha_ingreso", { ascending: false });
  if (error) throw error;
  return data;
}
