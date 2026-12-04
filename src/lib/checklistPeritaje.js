// Checklist del peritaje de entrada. La lista de ítems vive acá (no en la
// base): en `peritaje_items` se guarda solo seccion + item (los ids de abajo)
// con su valor. Cambiar un label acá no rompe nada guardado; cambiar un id sí
// (los peritajes viejos quedarían con un ítem que ya no se muestra).
//
// Tipos de ítem:
//   estado  → Bien / Regular / Mal / No aplica (Parte B)
//   diag    → Sin fallos (bien) / Con fallos (regular, pide nota)
//   mmaa    → vencimiento MM/AA, se guarda en `nota`
//   cristal → Bien / Con detalle (se guarda como 'regular', pide foto)
//   sino    → Sí / No
//   numero  → número entero (ej. cantidad de llaves), en `numero`
//   texto   → texto libre, en `nota`
// extra (solo Parte B): "pct" → porcentaje; { unidad: "V" } → número.

// ── Parte A: estado de entrada ──────────────────────────────────────────

export const FOTOS_GENERALES = [
  { tipo: "frente", label: "Frente" },
  { tipo: "atras", label: "Atrás" },
  { tipo: "izquierda", label: "Izquierda" },
  { tipo: "derecha", label: "Derecha" },
  { tipo: "tablero", label: "Tablero" },
];

export const NIVELES_NAFTA = [
  { valor: "reserva", label: "Reserva" },
  { valor: "1/4", label: "1/4" },
  { valor: "1/2", label: "1/2" },
  { valor: "3/4", label: "3/4" },
  { valor: "lleno", label: "Lleno" },
];

export const ZONAS_DANIO = [
  { id: "paragolpes_del", label: "Paragolpes del." },
  { id: "capot", label: "Capot" },
  { id: "guardabarros_del_izq", label: "Guardabarros del. izq." },
  { id: "guardabarros_del_der", label: "Guardabarros del. der." },
  { id: "puerta_del_izq", label: "Puerta del. izq." },
  { id: "puerta_del_der", label: "Puerta del. der." },
  { id: "puerta_tras_izq", label: "Puerta tras. izq." },
  { id: "puerta_tras_der", label: "Puerta tras. der." },
  { id: "guardabarros_tras_izq", label: "Guardabarros tras. izq." },
  { id: "guardabarros_tras_der", label: "Guardabarros tras. der." },
  { id: "baul", label: "Baúl" },
  { id: "paragolpes_tras", label: "Paragolpes tras." },
  { id: "techo", label: "Techo" },
];

export const TIPOS_DANIO = ["Rayón", "Golpe", "Pintura", "Otro"];

export function labelZona(id) {
  return ZONAS_DANIO.find((z) => z.id === id)?.label || id || "Sin zona";
}

// Cómo se nombra un daño. Los nuevos no tienen zona: solo la descripción
// ("¿Qué tiene?"). Los viejos tenían zona + tipo.
export function tituloDanio(d) {
  if (!d.zona) return d.nota || "Daño";
  return d.nota ? `${labelZona(d.zona)} · ${d.nota}` : labelZona(d.zona);
}

export const PARTE_A = [
  {
    id: "cristales",
    titulo: "Cristales",
    items: [
      { id: "parabrisas", label: "Parabrisas", tipo: "cristal" },
      { id: "luneta", label: "Luneta", tipo: "cristal" },
      { id: "espejo_izq", label: "Espejo izquierdo", tipo: "cristal" },
      { id: "espejo_der", label: "Espejo derecho", tipo: "cristal" },
    ],
  },
  {
    id: "interior",
    titulo: "Interior",
    // Sí → pide nota + foto.
    items: [{ id: "danios_manchas", label: "¿Tiene daños o manchas?", tipo: "sino", siPideFoto: true }],
  },
  {
    id: "equipamiento",
    titulo: "Radio y pantalla",
    items: [{ id: "radio_pantalla", label: "Radio y pantalla funcionan", tipo: "sino" }],
  },
  {
    id: "pertenencias",
    titulo: "Pertenencias",
    items: [
      { id: "auxilio", label: "Auxilio", tipo: "sino" },
      { id: "gato_llave", label: "Gato y llave", tipo: "sino" },
      { id: "tuercas_antirrobo", label: "Tuercas antirrobo", tipo: "sino" },
      { id: "cantidad_llaves", label: "Cantidad de llaves", tipo: "numero" },
      { id: "objetos_valor", label: "Objetos de valor que deja", tipo: "texto", opcional: true },
    ],
  },
];

// ── Parte B: revisión técnica ───────────────────────────────────────────

const e = (id, label, extra) => ({ id, label, tipo: "estado", ...(extra ? { extra } : {}) });

export const PARTE_B = [
  {
    id: "fluidos",
    titulo: "Fluidos",
    items: [
      e("aceite_motor", "Aceite de motor"),
      e("refrigerante", "Líquido refrigerante"),
      e("liquido_frenos", "Líquido de frenos"),
      e("liquido_direccion", "Líquido de dirección"),
      e("aceite_caja", "Aceite de caja"),
      e("lavaparabrisas", "Líquido lavaparabrisas"),
      e("perdidas", "Pérdidas de fluidos"),
    ],
  },
  {
    id: "motor",
    titulo: "Motor (control visual)",
    items: [
      e("correa_distribucion", "Correa de distribución"),
      e("correa_polyv", "Correa poly-v"),
      e("tensores", "Tensores"),
      e("bomba_agua", "Bomba de agua"),
      e("mangueras", "Mangueras de refrigeración"),
      e("tacos_motor", "Tacos de motor"),
      e("filtro_aire", "Filtro de aire"),
    ],
  },
  {
    id: "tren_delantero",
    titulo: "Tren delantero",
    items: [
      e("amortiguadores", "Amortiguadores"),
      e("extremos", "Extremos de dirección"),
      e("axiales", "Axiales"),
      e("bieletas", "Bieletas"),
      e("parrillas", "Parrillas"),
      e("rulemanes", "Rulemanes"),
      e("discos", "Discos de freno"),
      e("pastillas", "Pastillas de freno", "pct"),
    ],
  },
  {
    id: "tren_trasero",
    titulo: "Tren trasero",
    items: [
      e("amortiguadores", "Amortiguadores"),
      e("frenos", "Frenos", "pct"),
      e("bujes", "Bujes"),
      e("rulemanes", "Rulemanes"),
      e("freno_mano", "Freno de mano"),
    ],
  },
  {
    id: "luces",
    titulo: "Luces",
    items: [
      e("baja", "Baja"),
      e("alta", "Alta"),
      e("posicion", "Posición"),
      e("patente", "Patente"),
      e("stop", "Stop"),
      e("tercera_stop", "Tercera luz de stop"),
      e("guinos", "Guiños"),
      e("antiniebla", "Antiniebla"),
      e("marcha_atras", "Marcha atrás"),
    ],
  },
  {
    id: "escape",
    titulo: "Escape",
    items: [
      e("silenciador_trasero", "Silenciador trasero"),
      e("silenciador_intermedio", "Silenciador intermedio"),
      e("multiple", "Múltiple"),
      e("cano", "Caño"),
      e("soportes", "Soportes"),
      e("catalizador", "Catalizador"),
    ],
  },
  {
    id: "bateria",
    titulo: "Batería",
    items: [
      e("estado", "Estado", "pct"),
      e("alternador", "Carga del alternador", { unidad: "V" }),
    ],
  },
  {
    id: "cubiertas",
    titulo: "Cubiertas",
    items: [
      e("del_izq", "Delantera izquierda", "pct"),
      e("del_der", "Delantera derecha", "pct"),
      e("tras_izq", "Trasera izquierda", "pct"),
      e("tras_der", "Trasera derecha", "pct"),
      e("auxilio", "Auxilio", "pct"),
      e("presion", "Presión", { unidad: "PSI" }),
    ],
  },
  {
    id: "escobillas",
    titulo: "Escobillas",
    items: [e("escobillas", "Escobillas")],
  },
  {
    id: "diagnostico",
    titulo: "Diagnóstico computarizado",
    items: [{ id: "codigos_falla", label: "Códigos de falla", tipo: "diag" }],
  },
  {
    id: "funcionamiento",
    titulo: "Funcionamiento",
    items: [
      e("arranque", "Arranque"),
      e("embrague", "Embrague"),
      e("caja", "Caja"),
      e("direccion", "Dirección"),
      e("aire", "Aire acondicionado"),
      e("calefaccion", "Calefacción"),
      e("levantacristales", "Levantacristales"),
      e("cierre_centralizado", "Cierre centralizado"),
      e("bocina", "Bocina"),
      e("limpiaparabrisas", "Limpiaparabrisas"),
    ],
  },
  {
    id: "gnc",
    titulo: "GNC",
    // Toda la sección se puede marcar "No aplica" con un toque.
    noAplicaEntera: true,
    items: [
      e("instalacion", "Instalación"),
      { id: "venc_hidraulica", label: "Venc. prueba hidráulica", tipo: "mmaa" },
      { id: "venc_oblea", label: "Venc. oblea", tipo: "mmaa" },
    ],
  },
];

export const ITEMS_B = PARTE_B.flatMap((s) => s.items.map((it) => ({ ...it, seccion: s.id, seccionTitulo: s.titulo })));

// ── Utilidades ──────────────────────────────────────────────────────────

export function claveItem(seccion, item) {
  return `${seccion}.${item}`;
}

export const RE_MMAA = /^(0[1-9]|1[0-2])\/\d{2}$/;

// Un ítem de la Parte B ya está respondido.
export function itemRespondido(def, fila) {
  if (!fila) return false;
  if (def.tipo === "mmaa") return fila.valor === "no_aplica" || RE_MMAA.test(fila.nota || "");
  return Boolean(fila.valor);
}

// Regular o Mal (piden foto; "Con fallos" del diagnóstico no pide foto).
export function esProblema(fila) {
  return fila?.valor === "regular" || fila?.valor === "mal";
}

export function pideFoto(def, fila) {
  return def.tipo !== "diag" && def.tipo !== "mmaa" && esProblema(fila);
}

// Puntaje sobre 100: Bien = 1, Regular = 0,5, Mal = 0, sobre los ítems de la
// Parte B evaluados (No aplica y los vencimientos de GNC no cuentan).
export function calcularPuntaje(items) {
  let suma = 0;
  let cuenta = 0;
  for (const def of ITEMS_B) {
    if (def.tipo === "mmaa") continue;
    const v = items[claveItem(def.seccion, def.id)]?.valor;
    if (v === "bien") { suma += 1; cuenta += 1; }
    else if (v === "regular") { suma += 0.5; cuenta += 1; }
    else if (v === "mal") { cuenta += 1; }
  }
  return cuenta === 0 ? null : Math.round((suma / cuenta) * 100);
}

export function progresoB(items) {
  const hechos = ITEMS_B.filter((def) => itemRespondido(def, items[claveItem(def.seccion, def.id)])).length;
  return { hechos, total: ITEMS_B.length };
}

export const VALOR_INFO = {
  bien: { label: "Bien", color: "#22C55E" },
  regular: { label: "Regular", color: "#EAB308" },
  mal: { label: "Mal", color: "#EF4444" },
  no_aplica: { label: "No aplica", color: "#6B6B6B" },
  si: { label: "Sí", color: "#22C55E" },
  no: { label: "No", color: "#A3A3A3" },
};

// Texto del valor tal como se muestra (en pantalla y en el PDF).
export function textoValor(def, fila) {
  if (!fila) return "-";
  if (def.tipo === "diag") return fila.valor === "bien" ? "Sin fallos" : fila.valor ? "Con fallos" : "-";
  if (def.tipo === "cristal") return fila.valor === "bien" ? "Bien" : fila.valor ? "Con detalle" : "-";
  if (def.tipo === "mmaa") return fila.valor === "no_aplica" ? "No aplica" : fila.nota || "-";
  if (def.tipo === "numero") return fila.numero != null ? String(fila.numero) : "-";
  if (def.tipo === "texto") return fila.nota || "-";
  return VALOR_INFO[fila.valor]?.label || "-";
}

// "20%" / "12,6 V" / "" para los ítems con dato extra.
export function textoExtra(def, fila) {
  if (!fila || !def.extra || fila.valor === "no_aplica") return "";
  if (def.extra === "pct") return fila.porcentaje != null ? `${fila.porcentaje}%` : "";
  return fila.numero != null ? `${String(fila.numero).replace(".", ",")} ${def.extra.unidad}` : "";
}

// Puntaje → color (verde / amarillo / rojo).
export function colorPuntaje(p) {
  if (p == null) return "#A3A3A3";
  if (p >= 80) return "#22C55E";
  if (p >= 60) return "#EAB308";
  return "#EF4444";
}

export const KM_PROXIMO_SERVICE = 10000;
