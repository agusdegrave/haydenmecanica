import { createClient } from "@supabase/supabase-js";

// IMPORTANTE: SUPABASE_SERVICE_ROLE_KEY tiene que estar cargada en Vercel
// SIN el prefijo VITE_. Si tuviera ese prefijo, Vite la metería en el bundle
// del navegador y cualquiera podría leer y escribir toda la base de datos.
// Esta función corre en el servidor: el navegador del cliente nunca la ve.
//
// El token es de una OT, pero el link muestra el AUTO entero con TODAS sus
// OTs (cualquier token de cualquier OT del auto lleva al mismo lugar).
//
// LISTA BLANCA: la respuesta se arma a mano campo por campo. NUNCA se manda:
// costo real de repuestos, tickets, tiempos (ot_eventos), complicaciones,
// descripción interna de la OT, datos del cliente, ids ni tokens.
//
// Peritaje de ingreso: solo si está FIRMADO, y solo puntaje, fotos, daños
// marcados, fecha de firma y el link al PDF firmado (el PDF es el documento
// que firmó el propio cliente).

const ESTADO_CLIENTE = {
  en_espera: "En espera",
  en_trabajo: "En trabajo",
  pausada: "En trabajo",
  comprando_repuestos: "Esperando repuestos",
  terminada: "Terminado",
};

// Repuestos = gastos asignados al auto que se le cobran al cliente (al
// costo). Los que absorbe el taller, los proveedores y los comprobantes NO
// se mandan nunca.
const sumaRepuestos = (lista) => lista.reduce((acc, r) => acc + r.monto, 0);

function totalDe(manoObra, repuestos) {
  if (manoObra == null && repuestos.length === 0) return null;
  return Number(manoObra || 0) + sumaRepuestos(repuestos);
}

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

  const { data: otDelToken, error: errToken } = await supabase
    .from("ordenes_trabajo")
    .select("auto_id")
    .eq("token_publico", token)
    .single();

  if (errToken || !otDelToken) {
    res.status(404).json({ error: "No encontramos este link" });
    return;
  }

  const autoId = otDelToken.auto_id;

  const [{ data: auto }, { data: ots }, { data: recomendaciones }, { data: peritaje }, { data: gastos }] = await Promise.all([
    supabase.from("autos").select("patente, marca, modelo, anio, color, foto_url").eq("id", autoId).single(),
    supabase
      .from("ordenes_trabajo")
      .select(
        "id, titulo, mano_obra, estado, created_at, checkpoints(titulo, nota, completado, orden, created_at, checkpoint_fotos(url))"
      )
      .eq("auto_id", autoId)
      .order("created_at", { ascending: true }),
    supabase
      .from("recomendaciones")
      .select("texto, urgencia")
      .eq("auto_id", autoId)
      .eq("resuelta", false),
    supabase
      .from("peritajes")
      .select("puntaje, pdf_url, firmado_at, peritaje_fotos(tipo, zona, nota, url, created_at)")
      .eq("auto_id", autoId)
      .eq("estado", "firmado")
      .maybeSingle(),
    supabase
      .from("gastos")
      .select("concepto, total, ot_id, created_at, gasto_pagos(monto, cajas(tipo))")
      .eq("auto_id", autoId)
      .eq("tipo", "asignado")
      .eq("cobrar_al_cliente", true)
      .order("created_at", { ascending: true }),
  ]);

  // Repuestos por trabajo (el id del trabajo se usa solo acá, no se manda).
  const repuestosPorOt = new Map();
  const repuestosSueltos = [];
  const idsOt = new Set((ots || []).map((o) => o.id));
  for (const g of gastos || []) {
    // Lo que pagó el cliente directamente (caja "Pagó el cliente") no se le
    // cobra: se manda el monto restante y la marca "Lo pagó el cliente".
    const delCliente = (g.gasto_pagos || [])
      .filter((p) => p.cajas?.tipo === "cliente")
      .reduce((acc, p) => acc + Number(p.monto || 0), 0);
    const r = { concepto: g.concepto, monto: Math.max(0, Number(g.total || 0) - delCliente) };
    if (delCliente > 0) r.pago_el_cliente = true;
    if (g.ot_id && idsOt.has(g.ot_id)) {
      if (!repuestosPorOt.has(g.ot_id)) repuestosPorOt.set(g.ot_id, []);
      repuestosPorOt.get(g.ot_id).push(r);
    } else {
      repuestosSueltos.push(r);
    }
  }

  const fotosPeritaje = [...(peritaje?.peritaje_fotos || [])].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );

  const trabajos = (ots || []).map((ot) => {
    const repuestos = repuestosPorOt.get(ot.id) || [];
    return {
      titulo: ot.titulo,
      mano_obra: ot.mano_obra,
      repuestos,
      repuestos_cobrados: repuestos.length ? sumaRepuestos(repuestos) : null,
      total: totalDe(ot.mano_obra, repuestos),
      estado_cliente: ESTADO_CLIENTE[ot.estado] || "En espera",
      terminado: ot.estado === "terminada",
      checkpoints: (ot.checkpoints || [])
        .sort((a, b) => a.orden - b.orden || new Date(a.created_at) - new Date(b.created_at))
        .map((cp) => ({
          titulo: cp.titulo,
          nota: cp.nota,
          completado: cp.completado,
          fotos: (cp.checkpoint_fotos || []).map((f) => f.url),
        })),
    };
  });

  // Total = mano de obra de los trabajos + todos los repuestos que se cobran
  // (también los cargados al auto sin un trabajo en particular).
  const conMonto = trabajos.filter((t) => t.total != null);
  const total =
    conMonto.length === 0 && repuestosSueltos.length === 0
      ? null
      : conMonto.reduce((acc, t) => acc + t.total, 0) + sumaRepuestos(repuestosSueltos);

  res.status(200).json({
    auto: {
      patente: auto?.patente ?? null,
      marca: auto?.marca ?? null,
      modelo: auto?.modelo ?? null,
      anio: auto?.anio ?? null,
      color: auto?.color ?? null,
      foto_url: auto?.foto_url ?? null,
    },
    trabajos,
    otros_repuestos: repuestosSueltos,
    total,
    recomendaciones: (recomendaciones || []).map((r) => ({ texto: r.texto, urgencia: r.urgencia })),
    estado_ingreso: peritaje
      ? {
          puntaje: peritaje.puntaje,
          firmado_at: peritaje.firmado_at,
          pdf_url: peritaje.pdf_url,
          fotos: fotosPeritaje.filter((f) => f.tipo !== "danio").map((f) => ({ tipo: f.tipo, url: f.url })),
          danios: fotosPeritaje
            .filter((f) => f.tipo === "danio")
            .map((f) => ({ zona: f.zona, nota: f.nota, url: f.url })),
        }
      : null,
  });
}
