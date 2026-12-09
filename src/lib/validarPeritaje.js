import { modoPrueba } from "./modoPrueba";
import { FOTOS_GENERALES, ITEMS_B, PARTE_A, claveItem, itemRespondido, pideFoto } from "./checklistPeritaje";

// Lo que falta para pasar a la revisión técnica.
export function faltantesParteA({ campos, items, fotos }) {
  if (modoPrueba()) return []; // modo prueba: nada es obligatorio
  const f = [];
  for (const g of FOTOS_GENERALES) {
    if (!fotos.some((x) => x.tipo === g.tipo)) f.push(`Foto: ${g.label}`);
  }
  if (campos.km == null || campos.km === "") f.push("Km");
  if (!campos.nivel_nafta) f.push("Nivel de nafta");
  for (const sec of PARTE_A) {
    for (const def of sec.items) {
      const fila = items[claveItem(sec.id, def.id)];
      if (def.opcional) continue;
      if (def.tipo === "numero") {
        if (fila?.numero == null) f.push(def.label);
        continue;
      }
      if (!fila?.valor) {
        f.push(`${sec.titulo}: ${def.label}`);
        continue;
      }
      if (def.tipo === "cristal" && fila.valor === "regular" && !fila.foto_url) f.push(`Foto del detalle: ${def.label}`);
      if (def.siPideFoto && fila.valor === "si") {
        if (!fila.foto_url) f.push(`${sec.titulo}: foto del daño o mancha`);
        if (!fila.nota?.trim()) f.push(`${sec.titulo}: nota del daño o mancha`);
      }
    }
  }
  return f;
}

// Lo que falta para terminar la revisión técnica (Parte B).
export function faltantesParteB(items) {
  if (modoPrueba()) return [];
  const f = [];
  for (const def of ITEMS_B) {
    const fila = items[claveItem(def.seccion, def.id)];
    if (!itemRespondido(def, fila)) {
      f.push(`${def.seccionTitulo}: ${def.label}`);
      continue;
    }
    if (pideFoto(def, fila) && !fila.foto_url) f.push(`Foto: ${def.seccionTitulo} · ${def.label}`);
    if (def.tipo === "diag" && fila.valor === "regular" && !fila.nota?.trim()) f.push("Diagnóstico: anotar los códigos de falla");
  }
  return f;
}
