import { createClient } from "@supabase/supabase-js";

// Datos de un auto por patente, con Datacar (la misma API de la agencia).
//
// CADA CONSULTA GASTA UN CRÉDITO: por eso
//   - solo corre con un usuario de la app con sesión (se controla el token);
//   - primero mira lo ya consultado (tabla consultas_datacar) y, si está, no
//     le pregunta nada a Datacar;
//   - nunca se llama sola: la app la llama únicamente desde el botón
//     "Buscar en Datacar".
//
// DATACAR_API_KEY va cargada en Vercel como secreto, SIN el prefijo VITE_
// (igual que SUPABASE_SERVICE_ROLE_KEY): el navegador nunca la ve.

const URL_DATACAR = process.env.DATACAR_API_URL || "https://api.datacar.com.ar/vehicle/{patente}";

// "CHEVROLET" → "Chevrolet"; "TRACKER 1.2T AT" → "Tracker 1.2T AT". Solo se
// acomodan las palabras de puras letras y 4 o más (BMW, AT, XLT quedan igual).
function acomodar(texto) {
  return String(texto || "")
    .trim()
    .split(/\s+/)
    .map((p) => (/^[A-ZÁÉÍÓÚÑ]{4,}$/.test(p) ? p[0] + p.slice(1).toLowerCase() : p))
    .join(" ");
}

function respuesta(fila, origen, saldo = null) {
  return { marca: fila.marca || "", modelo: fila.modelo || "", anio: fila.anio || null, tipo: fila.tipo || "", origen, saldo };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const patente = String(req.query.patente || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (patente.length < 6 || patente.length > 7) {
    res.status(400).json({ error: "La patente no está completa." });
    return;
  }

  const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

  // Solo usuarios de la app: sin sesión válida no se gasta ningún crédito.
  const token = String(req.headers.authorization || "").replace(/^bearer\s+/i, "");
  const { data: sesion, error: errSesion } = token ? await supabase.auth.getUser(token) : { data: null, error: true };
  if (errSesion || !sesion?.user) {
    res.status(401).json({ error: "Hay que iniciar sesión de nuevo." });
    return;
  }

  // Lo ya consultado. Si la tabla todavía no existe, se sigue sin esto.
  const { data: guardado } = await supabase.from("consultas_datacar").select("marca, modelo, anio, tipo").eq("patente", patente).maybeSingle();
  if (guardado) {
    res.status(200).json(respuesta(guardado, "guardado"));
    return;
  }

  const clave = process.env.DATACAR_API_KEY;
  if (!clave) {
    res.status(503).json({ error: "Datacar todavía no está configurado (falta cargar la clave)." });
    return;
  }

  let json;
  try {
    const r = await fetch(URL_DATACAR.replace(/\{patente\}/i, encodeURIComponent(patente)), {
      headers: { Authorization: `bearer ${clave}`, Accept: "application/json" },
      signal: AbortSignal.timeout(12000),
    });
    if (!r.ok) {
      console.error(`[datacar] ${patente}: HTTP ${r.status}`);
      res.status(502).json({ error: r.status === 401 || r.status === 403 ? "Datacar rechazó la clave." : "Datacar no respondió. Cargalo a mano." });
      return;
    }
    json = await r.json();
  } catch (err) {
    console.error(`[datacar] ${patente}:`, err?.message || err);
    res.status(502).json({ error: "Datacar no respondió. Cargalo a mano." });
    return;
  }

  // Forma real: { data: { id: { type, year, brand, model } }, balance, success }
  const id = json?.success === true ? json?.data?.id : null;
  const saldo = Number.isFinite(Number(json?.balance)) ? Number(json.balance) : null;
  if (!id || (!id.brand && !id.model)) {
    res.status(404).json({ error: "Datacar no encontró esa patente.", saldo });
    return;
  }

  const anio = Number(id.year);
  const fila = {
    patente,
    marca: acomodar(id.brand),
    modelo: acomodar(id.model),
    anio: Number.isInteger(anio) && anio > 1900 ? anio : null,
    tipo: acomodar(id.type),
    consultado_por: sesion.user.id,
  };
  const { error: errGuardar } = await supabase.from("consultas_datacar").upsert(fila);
  if (errGuardar) console.error("[datacar] no se pudo guardar la consulta:", errGuardar.message);

  res.status(200).json(respuesta(fila, "datacar", saldo));
}
