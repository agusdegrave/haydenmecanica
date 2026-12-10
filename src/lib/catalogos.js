import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";

// Listas cortas editables desde la app: tipos de trabajo, cajas, proveedores
// (igual que `origenes`). Se leen una vez y quedan en memoria para todas las
// pantallas; "+ Nuevo" agrega a la base y a la lista.

export const CATALOGOS = {
  tipos_trabajo: { tabla: "tipos_trabajo", activo: "activo" },
  cajas: { tabla: "cajas", activo: "activa", campos: "id, nombre, tipo, es_efectivo" },
  proveedores: { tabla: "proveedores", activo: "activo" },
};

const cache = new Map(); // clave → lista
const pedidos = new Map(); // clave → promesa en curso
const oyentes = new Map(); // clave → Set(fn)

function avisar(clave) {
  for (const fn of oyentes.get(clave) || []) fn(cache.get(clave));
}

export function cargarCatalogo(clave) {
  if (cache.has(clave)) return Promise.resolve(cache.get(clave));
  if (pedidos.has(clave)) return pedidos.get(clave);
  const { tabla, activo, campos = "id, nombre" } = CATALOGOS[clave];
  const p = supabase
    .from(tabla)
    .select(campos)
    .eq(activo, true)
    .order("created_at", { ascending: true })
    .then(({ data, error }) => {
      pedidos.delete(clave);
      if (error) throw error;
      cache.set(clave, data);
      avisar(clave);
      return data;
    });
  pedidos.set(clave, p);
  return p;
}

// Vuelve a leer un catálogo de la base (después de crear, renombrar o
// archivar desde otra pantalla, p. ej. la pestaña Caja).
export function refrescarCatalogo(clave) {
  cache.delete(clave);
  return cargarCatalogo(clave);
}

// Agrega un nombre al catálogo (si ya existe, sin importar mayúsculas,
// devuelve ese). Devuelve { id, nombre }.
export async function agregarACatalogo(clave, nombre) {
  const limpio = nombre.trim();
  const lista = await cargarCatalogo(clave);
  const existente = lista.find((x) => x.nombre.trim().toLowerCase() === limpio.toLowerCase());
  if (existente) return existente;
  const { tabla, campos = "id, nombre" } = CATALOGOS[clave];
  const { data, error } = await supabase.from(tabla).insert({ nombre: limpio }).select(campos).single();
  if (error) throw error.code === "23505" ? new Error("Ya existe uno con ese nombre.") : error;
  cache.set(clave, [...(cache.get(clave) || []), data]);
  avisar(clave);
  return data;
}

// Cajas especiales (etapa 13): "titus", "cliente" (Pagó el cliente) y
// "a_pagar" (cuenta corriente con el proveedor). Las demás son "normal".
export function tipoDeCaja(id) {
  return (cache.get("cajas") || []).find((x) => x.id === id)?.tipo || "normal";
}

export function nombreEnCatalogo(clave, id) {
  return (cache.get(clave) || []).find((x) => x.id === id)?.nombre || null;
}

// [lista | null, error]
export function useCatalogo(clave) {
  const [lista, setLista] = useState(() => cache.get(clave) || null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let set = oyentes.get(clave);
    if (!set) oyentes.set(clave, (set = new Set()));
    set.add(setLista);
    cargarCatalogo(clave).then(setLista, (err) => setError(err.message));
    return () => set.delete(setLista);
  }, [clave]);

  return [lista, error];
}
