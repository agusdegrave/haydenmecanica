export function fmtMoney(n) {
  if (n === null || n === undefined) return "-";
  return `$${Number(n).toLocaleString("es-AR")}`;
}

// ── Repuestos = gastos asignados al auto (etapa 10) ─────────────────────────
// Los repuestos se le cobran al cliente AL COSTO (cobrar_al_cliente) o los
// absorbe el taller. La ganancia sale de la mano de obra.
// (Las columnas viejas `repuestos_cobrados` y `presupuesto` y la tabla
// `repuestos` quedaron solo como historial.)
// Repuestos que pagó el cliente (caja especial "Pagó el cliente", etapa 13):
// no mueven plata del taller y no se le cobran (ya los pagó). Para eso los
// pagos del gasto traen el tipo de su caja: gasto_pagos(monto, cajas(tipo)).
export function pagadoPorCliente(g) {
  return (g?.gasto_pagos || [])
    .filter((p) => p.cajas?.tipo === "cliente")
    .reduce((acc, p) => acc + Number(p.monto || 0), 0);
}

// Lo que el gasto le cuesta al taller (total − lo que pagó el cliente).
export function montoDelTaller(g) {
  return Number(g?.total || 0) - pagadoPorCliente(g);
}

const suma = (gastos) => (gastos || []).reduce((acc, g) => acc + montoDelTaller(g), 0);

export function repuestosCobrados(gastos) {
  return suma((gastos || []).filter((g) => g.cobrar_al_cliente));
}

export function repuestosAbsorbidos(gastos) {
  return suma((gastos || []).filter((g) => !g.cobrar_al_cliente));
}

export function gastosDeOt(gastos, otId) {
  return (gastos || []).filter((g) => g.ot_id === otId);
}

// Total que se le cobra por un trabajo: mano de obra + sus repuestos que se
// cobran. null si todavía no tiene nada cargado.
export function totalOt(ot, gastosOt = []) {
  const rep = repuestosCobrados(gastosOt);
  if (ot?.mano_obra == null && rep === 0) return null;
  return Number(ot?.mano_obra || 0) + rep;
}

// Ganancia de un trabajo: mano de obra − repuestos que absorbe el taller.
export function gananciaOt(ot, gastosOt = []) {
  return Number(ot?.mano_obra || 0) - repuestosAbsorbidos(gastosOt);
}

// Total a cobrar del auto: mano de obra de sus trabajos + TODOS sus gastos
// asignados que se cobran (también los que no tienen trabajo elegido).
export function totalAuto(ots, gastosAuto) {
  return (ots || []).reduce((acc, o) => acc + Number(o.mano_obra || 0), 0) + repuestosCobrados(gastosAuto);
}

// ── Input de moneda ─────────────────────────────────────────────────────────
// En Argentina el punto es separador de MILES ("250.000" = doscientos
// cincuenta mil). Los <input type="number"> lo interpretan como decimal según
// el idioma del celular, y por eso se guardaban montos absurdos. Acá se parsea
// a mano: mientras se escribe, todo lo que no es dígito se ignora (los montos
// son en pesos enteros).

// Lo que el usuario TIPEA: solo cuentan los dígitos.
// "250.000" -> 250000, "1.500" -> 1500, "" -> null.
export function parseMontoTipeado(texto) {
  const digitos = String(texto ?? "").replace(/\D/g, "");
  if (digitos === "") return null;
  return Number(digitos);
}

// Lo que el usuario PEGA puede venir de otro lado con decimales
// ("$ 250.000,50" o "250000.00"). Si termina en separador + 1 o 2 dígitos,
// eso es la parte decimal (un grupo de miles siempre tiene 3 dígitos) y se
// redondea al peso. Cualquier otro punto o coma es separador de miles.
export function parseMontoPegado(texto) {
  const limpio = String(texto ?? "").replace(/[^\d.,]/g, "");
  const m = limpio.match(/^(.*)[.,](\d{1,2})$/);
  if (m) {
    const entero = m[1].replace(/\D/g, "");
    if (entero === "" && m[2] === "") return null;
    return Math.round(Number(`${entero || "0"}.${m[2]}`));
  }
  return parseMontoTipeado(limpio);
}

// 250000 -> "250.000". null -> "".
export function formatMontoInput(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "";
  return Math.round(Number(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
