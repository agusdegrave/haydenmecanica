export function fmtMoney(n) {
  if (n === null || n === undefined) return "-";
  return `$${Number(n).toLocaleString("es-AR")}`;
}

// Total que se le cobra al cliente: mano de obra + repuestos cobrados.
// (La columna vieja `presupuesto` ya no se usa; quedó solo como historial.)
export function totalOt(ot) {
  if (ot?.mano_obra == null && ot?.repuestos_cobrados == null) return null;
  return Number(ot.mano_obra || 0) + Number(ot.repuestos_cobrados || 0);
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
