import { supabase } from "./supabaseClient";

// Datos del auto por patente (Datacar). Cada consulta nueva gasta un crédito:
// se llama SOLO desde el botón "Buscar en Datacar", nunca sola.
// Devuelve { marca, modelo, anio, tipo, origen: "datacar" | "guardado", saldo }.
export async function buscarEnDatacar(patente) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  if (!token) throw new Error("Hay que iniciar sesión de nuevo.");

  let r;
  try {
    r = await fetch(`/api/datacar/${encodeURIComponent(patente)}`, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new Error("Sin conexión. Probá de nuevo.");
  }
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.error || "No se pudo consultar Datacar.");
  return json;
}
