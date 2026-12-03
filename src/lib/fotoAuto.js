import { supabase } from "./supabaseClient";
import { comprimirImagen, conLimite, LIMITE_FOTO_MS } from "./imagen";

// Sube la foto principal del auto (ya comprimida con comprimirImagen, igual que
// las fotos de checkpoints) al bucket `autos-fotos` y devuelve su URL pública.
// Cada foto nueva va con nombre propio: así cambiar la foto no necesita
// permiso para pisar archivos en Storage.
export async function subirFotoAuto(autoId, blob) {
  const path = `${autoId}/${Date.now()}.jpg`;
  const { error } = await conLimite(
    supabase.storage.from("autos-fotos").upload(path, blob, { contentType: "image/jpeg" }),
    LIMITE_FOTO_MS,
    "La foto tardó demasiado en subirse."
  );
  if (error) throw error;
  return supabase.storage.from("autos-fotos").getPublicUrl(path).data.publicUrl;
}

// Comprime (si hace falta), sube y anota la foto en el auto, que ya tiene que
// estar guardado. Cada paso tiene límite de tiempo: si algo se traba, falla
// en vez de dejar la pantalla colgada.
export async function guardarFotoAuto(autoId, form) {
  const blob = await (form.fotoComprimida || comprimirImagen(form.fotoArchivo));
  const foto_url = await subirFotoAuto(autoId, blob);
  const { error } = await conLimite(
    supabase.from("autos").update({ foto_url }).eq("id", autoId),
    LIMITE_FOTO_MS,
    "La foto tardó demasiado en guardarse."
  );
  if (error) throw error;
  return foto_url;
}
