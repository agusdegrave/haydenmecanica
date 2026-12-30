import { supabase } from "./supabaseClient";

// Pestaña Clientes. No hay tabla de clientes: cada ingreso (fila de `autos`)
// trae el nombre y el teléfono del cliente. Acá se arman:
// - los AUTOS: una entrada por patente (todas sus visitas juntas);
// - los CLIENTES: los ingresos con el mismo nombre (sin mayúsculas, tildes ni
//   espacios de más) o el mismo teléfono real son la misma persona, y sus
//   autos van juntos en una sola tarjeta.

const SELECT =
  "id, patente, marca, modelo, anio, color, foto_url, cliente_nombre, cliente_telefono, origen_id, fecha_ingreso, fecha_egreso";

export async function traerIngresos() {
  const { data, error } = await supabase.from("autos").select(SELECT).order("fecha_ingreso", { ascending: false });
  if (error) throw error;
  return data || [];
}

// La patente es la identidad del auto. Las de relleno ("000000") no sirven
// para juntar visitas.
export const patenteSirve = (p) => Boolean(p) && p.length >= 6 && !/^(.)\1+$/.test(p);

export function claveNombre(nombre) {
  return (nombre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

// Un teléfono sirve para reconocer al cliente si tiene 8 dígitos o más y no
// es de relleno (0000000, 1111111...).
export function telefonoReal(tel) {
  const d = (tel || "").replace(/\D/g, "");
  if (d.length < 8) return null;
  if (/^(\d)\1+$/.test(d)) return null;
  return d;
}

// Una entrada por patente. `ingresos` viene del más nuevo al más viejo.
export function armarAutos(ingresos) {
  const porPatente = new Map();
  for (const i of ingresos) {
    const clave = i.patente || i.id;
    let a = porPatente.get(clave);
    if (!a) {
      // El ingreso más nuevo manda (datos, foto y la ficha que se abre).
      a = { patente: i.patente, ultimo: i, visitas: [], enTaller: false };
      porPatente.set(clave, a);
    }
    a.visitas.push(i);
    if (!i.fecha_egreso) a.enTaller = true;
    if (!a.ultimo.foto_url && i.foto_url) a.foto_url = i.foto_url;
  }
  return [...porPatente.values()];
}

// Clientes con sus autos. Une por nombre o por teléfono real (si dos nombres
// distintos tienen el mismo teléfono, son la misma persona).
export function armarClientes(ingresos) {
  const padre = new Map();
  const raiz = (x) => {
    while (padre.get(x) !== x) {
      padre.set(x, padre.get(padre.get(x)));
      x = padre.get(x);
    }
    return x;
  };
  const unir = (a, b) => {
    const ra = raiz(a);
    const rb = raiz(b);
    if (ra !== rb) padre.set(ra, rb);
  };
  const claves = (i) => {
    const out = [];
    const n = claveNombre(i.cliente_nombre);
    out.push(n ? `n:${n}` : `sin:${i.id}`);
    const t = telefonoReal(i.cliente_telefono);
    if (t) out.push(`t:${t}`);
    return out;
  };
  for (const i of ingresos) {
    const cs = claves(i);
    for (const c of cs) if (!padre.has(c)) padre.set(c, c);
    for (let k = 1; k < cs.length; k++) unir(cs[0], cs[k]);
  }

  const grupos = new Map();
  for (const i of ingresos) {
    const r = raiz(claves(i)[0]);
    if (!grupos.has(r)) grupos.set(r, []);
    grupos.get(r).push(i);
  }

  return [...grupos.values()]
    .map((lista) => {
      // Nombre y teléfono: los del ingreso más nuevo que los tenga.
      const nombre = lista.find((i) => (i.cliente_nombre || "").trim())?.cliente_nombre?.trim() || "Sin nombre";
      const telefono = lista.map((i) => telefonoReal(i.cliente_telefono)).find(Boolean) || null;
      const autos = armarAutos(lista);
      return {
        clave: claveNombre(nombre) + "|" + (telefono || ""),
        nombre,
        telefono,
        autos,
        ultimaVisita: lista[0].fecha_ingreso,
        enTaller: autos.some((a) => a.enTaller),
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
}

// Búsqueda por nombre, teléfono, patente, marca o modelo.
export function coincide(texto, ...campos) {
  const q = claveNombre(texto).replace(/\s/g, "");
  if (!q) return true;
  return campos.some((c) => claveNombre(c).replace(/\s/g, "").includes(q));
}
