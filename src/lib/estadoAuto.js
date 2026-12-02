import { COLORS } from "../styles";

// Estado general del AUTO a partir de sus OTs (el auto es el centro; cada OT
// es un trabajo dentro del auto).
//   Entregado            → tiene fecha_egreso
//   Listo para entregar  → tiene OTs y todas están terminadas
//   En espera            → ninguna OT arrancó
//   En trabajo           → alguna está en trabajo (o pausada / mezcla)
//   Esperando repuestos  → ninguna en trabajo y alguna comprando repuestos
export function estadoAuto(auto) {
  const ots = auto.ordenes_trabajo || [];
  if (auto.fecha_egreso) return ESTADOS.entregado;
  if (ots.length > 0 && ots.every((o) => o.estado === "terminada")) return ESTADOS.listo;
  if (ots.every((o) => o.estado === "en_espera")) return ESTADOS.espera;
  if (ots.some((o) => o.estado === "en_trabajo")) return ESTADOS.trabajo;
  if (ots.some((o) => o.estado === "comprando_repuestos")) return ESTADOS.repuestos;
  return ESTADOS.trabajo;
}

export const ESTADOS = {
  espera: { clave: "espera", label: "En espera", color: COLORS.textDim },
  trabajo: { clave: "trabajo", label: "En trabajo", color: COLORS.accent },
  repuestos: { clave: "repuestos", label: "Esperando repuestos", color: COLORS.blue },
  listo: { clave: "listo", label: "Listo para entregar", color: COLORS.green },
  entregado: { clave: "entregado", label: "Entregado", color: COLORS.textFaint },
};

// Estado de UNA orden de trabajo, para las filas de la ficha del auto.
export const ESTADO_OT = {
  en_espera: { label: "En espera", color: COLORS.textDim },
  en_trabajo: { label: "● En trabajo", color: COLORS.accent },
  pausada: { label: "❙❙ Pausada", color: COLORS.amber },
  comprando_repuestos: { label: "Comprando repuestos", color: COLORS.blue },
  terminada: { label: "✓ Terminada", color: COLORS.green },
};

// OTs ordenadas como se cargaron (la primera es la del ingreso).
export function otsOrdenadas(auto) {
  return [...(auto.ordenes_trabajo || [])].sort(
    (a, b) => new Date(a.created_at) - new Date(b.created_at)
  );
}

// "Enfriador de aceite + 4 más". Muestra las OTs abiertas; si no queda
// ninguna abierta (todo terminado o entregado), las de todo el auto.
export function resumenTrabajos(auto) {
  const todas = otsOrdenadas(auto);
  if (todas.length === 0) return "Sin trabajos cargados";
  const abiertas = todas.filter((o) => o.estado !== "terminada");
  const lista = abiertas.length > 0 ? abiertas : todas;
  const resto = lista.length - 1;
  return resto > 0 ? `${lista[0].titulo} + ${resto} más` : lista[0].titulo;
}

// Desde que entró hasta ahora, o hasta que se entregó.
export function msEnTaller(auto, ahora = Date.now()) {
  const desde = new Date(auto.fecha_ingreso || auto.created_at).getTime();
  const hasta = auto.fecha_egreso ? new Date(auto.fecha_egreso).getTime() : ahora;
  return Math.max(0, hasta - desde);
}

export function tieneRecomendacionUrgente(auto) {
  return (auto.recomendaciones || []).some((r) => r.urgencia === "urgente" && !r.resuelta);
}
