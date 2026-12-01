import { createClient } from "@supabase/supabase-js";

// IMPORTANTE: SUPABASE_SERVICE_ROLE_KEY tiene que estar cargada en Vercel
// SIN el prefijo VITE_. Si tuviera ese prefijo, Vite la metería en el bundle
// del navegador y cualquiera podría leer y escribir toda la base de datos.
// Esta función corre en el servidor: el navegador del cliente nunca la ve.

const ESTADO_CLIENTE = {
  en_espera: "En espera",
  en_trabajo: "En trabajo",
  pausada: "En trabajo",
  comprando_repuestos: "Esperando repuestos",
  terminada: "Terminado — listo para retirar",
};

export default async function handler(req, res) {
  const { token } = req.query;
  if (!token) {
    res.status(400).json({ error: "Falta el token" });
    return;
  }

  const supabase = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  const { data: ot, error: errOt } = await supabase
    .from("ordenes_trabajo")
    .select(
      "titulo, mano_obra, repuestos_cobrados, estado, auto_id, checkpoints(titulo, nota, completado, orden, created_at, checkpoint_fotos(url))"
    )
    .eq("token_publico", token)
    .single();

  if (errOt || !ot) {
    res.status(404).json({ error: "No encontramos este link" });
    return;
  }

  const [{ data: auto }, { data: recomendaciones }] = await Promise.all([
    supabase.from("autos").select("patente, marca, modelo").eq("id", ot.auto_id).single(),
    supabase
      .from("recomendaciones")
      .select("texto, urgencia")
      .eq("auto_id", ot.auto_id)
      .eq("resuelta", false),
  ]);

  const checkpoints = (ot.checkpoints || [])
    .sort((a, b) => a.orden - b.orden || new Date(a.created_at) - new Date(b.created_at))
    .map((cp) => ({
      titulo: cp.titulo,
      nota: cp.nota,
      completado: cp.completado,
      fotos: (cp.checkpoint_fotos || []).map((f) => f.url),
    }));

  res.status(200).json({
    auto: auto || {},
    ot: {
      titulo: ot.titulo,
      // Lo que se le cobra al cliente. El costo real de los repuestos NO se manda.
      mano_obra: ot.mano_obra,
      repuestos_cobrados: ot.repuestos_cobrados,
      total:
        ot.mano_obra == null && ot.repuestos_cobrados == null
          ? null
          : Number(ot.mano_obra || 0) + Number(ot.repuestos_cobrados || 0),
      estado_cliente: ESTADO_CLIENTE[ot.estado] || ot.estado,
    },
    checkpoints,
    recomendaciones: recomendaciones || [],
  });
}
