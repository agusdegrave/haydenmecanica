import { createClient } from "@supabase/supabase-js";

// Perfil del auto para el cliente (/a/:token): los datos del auto y TODAS
// las veces que vino al taller, con lo que se le hizo y las fotos.
//
// El token es el de cualquier trabajo del auto (el mismo del link /c/). Las
// visitas se juntan por la patente (cada ingreso es una fila de `autos`).
//
// LISTA BLANCA: la respuesta se arma a mano campo por campo. Acá NUNCA va
// plata (ni mano de obra, ni repuestos, ni totales), ni el origen, ni datos
// del cliente (el auto pudo ser de otro dueño), ni tiempos de trabajo,
// proveedores, comprobantes, ids o tokens.
// (Misma advertencia que en api/c/[token].js sobre SUPABASE_SERVICE_ROLE_KEY.)

const ESTADO_CLIENTE = {
  en_espera: "En espera",
  en_trabajo: "En trabajo",
  pausada: "En trabajo",
  comprando_repuestos: "Esperando repuestos",
  terminada: "Terminado",
};

const SELECT =
  "id, patente, marca, modelo, anio, color, foto_url, km_ingreso, fecha_ingreso, fecha_egreso, " +
  "ordenes_trabajo(titulo, estado, created_at, checkpoints(titulo, nota, completado, orden, created_at, checkpoint_fotos(url)))";

// Patentes de relleno ("000000"): no sirven para juntar visitas.
const patenteSirve = (p) => Boolean(p) && p.length >= 6 && !/^(.)\1+$/.test(p);

export default async function handler(req, res) {
  const { token } = req.query;
  if (!token) {
    res.status(400).json({ error: "Falta el token" });
    return;
  }

  const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

  const { data: ot, error: errToken } = await supabase
    .from("ordenes_trabajo")
    .select("auto_id, autos(patente)")
    .eq("token_publico", token)
    .single();

  if (errToken || !ot) {
    res.status(404).json({ error: "No encontramos este link" });
    return;
  }

  const patente = ot.autos?.patente;
  let consulta = supabase.from("autos").select(SELECT);
  consulta = patenteSirve(patente) ? consulta.eq("patente", patente) : consulta.eq("id", ot.auto_id);
  const { data: ingresos, error } = await consulta.order("fecha_ingreso", { ascending: false });

  if (error || !ingresos?.length) {
    res.status(404).json({ error: "No encontramos este auto" });
    return;
  }

  // Datos del auto: los del último ingreso (la foto y los km, los últimos que haya).
  const ultimo = ingresos[0];
  res.status(200).json({
    auto: {
      patente: ultimo.patente ?? null,
      marca: ultimo.marca ?? null,
      modelo: ultimo.modelo ?? null,
      anio: ultimo.anio ?? null,
      color: ultimo.color ?? null,
      foto_url: ingresos.find((i) => i.foto_url)?.foto_url ?? null,
      km: ingresos.find((i) => i.km_ingreso != null)?.km_ingreso ?? null,
    },
    visitas: ingresos.map((i) => ({
      fecha_ingreso: i.fecha_ingreso,
      fecha_egreso: i.fecha_egreso,
      km: i.km_ingreso,
      en_taller: !i.fecha_egreso,
      trabajos: [...(i.ordenes_trabajo || [])]
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
        .map((t) => ({
          titulo: t.titulo,
          estado_cliente: ESTADO_CLIENTE[t.estado] || "En espera",
          terminado: t.estado === "terminada",
          checkpoints: (t.checkpoints || [])
            .sort((a, b) => a.orden - b.orden || new Date(a.created_at) - new Date(b.created_at))
            .map((cp) => ({
              titulo: cp.titulo,
              nota: cp.nota,
              completado: cp.completado,
              fotos: (cp.checkpoint_fotos || []).map((f) => f.url),
            })),
        })),
    })),
  });
}
