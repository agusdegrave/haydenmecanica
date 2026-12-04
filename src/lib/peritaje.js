import { supabase } from "./supabaseClient";
import { comprimirImagen, conLimite, LIMITE_FOTO_MS } from "./imagen";
import { ITEMS_B, KM_PROXIMO_SERVICE, claveItem, esProblema, textoExtra } from "./checklistPeritaje";

// Peritaje de entrada: uno por auto (peritajes.auto_id es único).
// Ítems y fotos se guardan en peritaje_items / peritaje_fotos; los archivos
// (fotos, firma, PDF) en el bucket público `peritajes`.

export const BUCKET_PERITAJES = "peritajes";

const SELECT_PERITAJE = "*, peritaje_items(*), peritaje_fotos(*)";

// PostgREST devuelve un objeto (no una lista) cuando la relación es 1 a 1;
// esto acepta las dos formas.
export function peritajeDe(auto) {
  const p = auto?.peritajes;
  return Array.isArray(p) ? p[0] || null : p || null;
}

// Pendiente = no tiene peritaje firmado.
export function peritajePendiente(auto) {
  return peritajeDe(auto)?.estado !== "firmado";
}

// Trae el peritaje del auto; si todavía no existe, lo crea en borrador con el
// km del ingreso y la foto del frente (la de la card).
export async function traerOCrearPeritaje(auto) {
  const leer = () =>
    conLimite(
      supabase.from("peritajes").select(SELECT_PERITAJE).eq("auto_id", auto.id).maybeSingle(),
      LIMITE_FOTO_MS,
      "La conexión está tardando demasiado. Probá de nuevo."
    );

  const { data, error } = await leer();
  if (error) throw error;
  if (data) return data;

  const km = auto.km_ingreso ?? null;
  const { error: errIns } = await conLimite(
    supabase.from("peritajes").insert({
      auto_id: auto.id,
      km,
      proximo_service_km: km != null ? km + KM_PROXIMO_SERVICE : null,
    }),
    LIMITE_FOTO_MS,
    "La conexión está tardando demasiado. Probá de nuevo."
  );
  // 23505: otro toque (u otro celular) ya lo creó; se sigue con ese.
  if (errIns && errIns.code !== "23505") throw errIns;

  const { data: creado, error: errLeer } = await leer();
  if (errLeer) throw errLeer;

  if (auto.foto_url && !(creado.peritaje_fotos || []).some((f) => f.tipo === "frente")) {
    const { data: foto } = await supabase
      .from("peritaje_fotos")
      .insert({ peritaje_id: creado.id, tipo: "frente", url: auto.foto_url })
      .select()
      .single();
    if (foto) creado.peritaje_fotos = [...(creado.peritaje_fotos || []), foto];
  }
  return creado;
}

// Sube un archivo al bucket con nombre propio (nunca pisa otro) y devuelve la
// URL pública.
export async function subirArchivoPeritaje(peritajeId, blob, nombre, ext, contentType) {
  const path = `${peritajeId}/${nombre}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const { error } = await conLimite(
    supabase.storage.from(BUCKET_PERITAJES).upload(path, blob, { contentType }),
    LIMITE_FOTO_MS * 2,
    "El archivo tardó demasiado en subirse."
  );
  if (error) throw error;
  return supabase.storage.from(BUCKET_PERITAJES).getPublicUrl(path).data.publicUrl;
}

// Foto elegida con la cámara → comprimida (igual que el resto) → subida.
export async function subirFotoPeritaje(peritajeId, file, nombre) {
  const blob = await comprimirImagen(file);
  return subirArchivoPeritaje(peritajeId, blob, nombre, "jpg", "image/jpeg");
}

// Texto de la recomendación que sale de un ítem.
export function textoRecomendacion(def, fila) {
  const extra = textoExtra(def, fila);
  let t = `${def.seccionTitulo} · ${def.label}`;
  if (extra) t += ` (${extra})`;
  if (fila.nota?.trim()) t += `: ${fila.nota.trim()}`;
  return t;
}

// Recomendaciones automáticas de la Parte B: Mal → urgente, Regular → pronto.
// Cada ítem tiene a lo sumo UNA recomendación (peritaje_item_id único): si el
// ítem se corrige, se actualiza la misma; si pasa a Bien / No aplica, queda
// marcada como resuelta (no se borra).
export async function sincronizarRecomendaciones(peritajeId, autoId) {
  const { data: filas, error } = await supabase
    .from("peritaje_items")
    .select("id, seccion, item, valor, porcentaje, numero, nota")
    .eq("peritaje_id", peritajeId);
  if (error) throw error;

  const porClave = new Map(filas.map((f) => [claveItem(f.seccion, f.item), f]));
  const conProblema = [];
  const sinProblema = [];
  for (const def of ITEMS_B) {
    if (def.tipo === "mmaa") continue;
    const fila = porClave.get(claveItem(def.seccion, def.id));
    if (!fila) continue;
    if (esProblema(fila)) {
      conProblema.push({
        auto_id: autoId,
        peritaje_item_id: fila.id,
        texto: textoRecomendacion(def, fila),
        urgencia: fila.valor === "mal" ? "urgente" : "pronto",
        resuelta: false,
      });
    } else {
      sinProblema.push(fila.id);
    }
  }

  if (conProblema.length > 0) {
    const { error: errUp } = await supabase
      .from("recomendaciones")
      .upsert(conProblema, { onConflict: "peritaje_item_id" });
    if (errUp) throw errUp;
  }
  if (sinProblema.length > 0) {
    const { error: errRes } = await supabase
      .from("recomendaciones")
      .update({ resuelta: true })
      .in("peritaje_item_id", sinProblema)
      .eq("resuelta", false);
    if (errRes) throw errRes;
  }
}

// Arma el PDF, lo sube y lo anota en el peritaje. Devuelve { blob, pdf_url }.
export async function generarYSubirPdf({ auto, peritaje, items, fotos, firmaDataUrl }) {
  const { generarPdfPeritaje } = await import("./pdfPeritaje");
  const blob = await generarPdfPeritaje({ auto, peritaje, items, fotos, firmaDataUrl });
  const nombre = `peritaje-${(auto.patente || "auto").toUpperCase()}`;
  const pdf_url = await subirArchivoPeritaje(peritaje.id, blob, nombre, "pdf", "application/pdf");
  const { error } = await conLimite(
    supabase.from("peritajes").update({ pdf_url }).eq("id", peritaje.id),
    LIMITE_FOTO_MS,
    "La conexión está tardando demasiado."
  );
  if (error) throw error;
  return { blob, pdf_url };
}

// Imagen pública (ej. la firma guardada) → data URL, para volver a armar el PDF.
export async function dataUrlDe(url) {
  const r = await conLimite(fetch(url), LIMITE_FOTO_MS, "La firma tardó demasiado en bajarse.");
  if (!r.ok) throw new Error("No se pudo bajar la firma");
  const blob = await r.blob();
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result);
    lector.onerror = () => reject(new Error("No se pudo leer la firma"));
    lector.readAsDataURL(blob);
  });
}
