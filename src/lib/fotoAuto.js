import { supabase } from "./supabaseClient";

// Sube la foto principal del auto (ya comprimida con comprimirImagen, igual que
// las fotos de checkpoints) al bucket `autos-fotos` y devuelve su URL pública.
// Cada foto nueva va con nombre propio: así cambiar la foto no necesita
// permiso para pisar archivos en Storage.
export async function subirFotoAuto(autoId, blob) {
  const path = `${autoId}/${Date.now()}.jpg`;
  const { error } = await supabase.storage
    .from("autos-fotos")
    .upload(path, blob, { contentType: "image/jpeg" });
  if (error) throw error;
  return supabase.storage.from("autos-fotos").getPublicUrl(path).data.publicUrl;
}
