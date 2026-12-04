import { useEffect, useSyncExternalStore } from "react";

// Registro de "hay algo a medio cargar": formularios abiertos con datos sin
// guardar, modales abiertos, etc. Lo usa el aviso de versión nueva para no
// recargar la app en el medio de una carga.
//
// Cada pantalla o componente marca su propia clave con useSinGuardar(activo).

const abiertos = new Set();
const oyentes = new Set();

function avisar() {
  for (const fn of oyentes) fn();
}

export function marcarSinGuardar(clave, activo) {
  const antes = abiertos.has(clave);
  if (activo) abiertos.add(clave);
  else abiertos.delete(clave);
  if (antes !== Boolean(activo)) avisar();
}

export function haySinGuardar() {
  return abiertos.size > 0;
}

function suscribir(fn) {
  oyentes.add(fn);
  return () => oyentes.delete(fn);
}

// true mientras haya algo sin guardar en cualquier parte de la app.
export function useHaySinGuardar() {
  return useSyncExternalStore(suscribir, haySinGuardar);
}

let siguiente = 0;
function nuevaClave() {
  siguiente += 1;
  return `c${siguiente}`;
}

// Marca "sin guardar" mientras `activo` sea true (y se limpia al desmontar).
export function useSinGuardar(activo) {
  useEffect(() => {
    if (!activo) return undefined;
    const clave = nuevaClave();
    marcarSinGuardar(clave, true);
    return () => marcarSinGuardar(clave, false);
  }, [activo]);
}
