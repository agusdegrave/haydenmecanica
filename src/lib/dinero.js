export function fmtMoney(n) {
  if (n === null || n === undefined) return "-";
  return `$${Number(n).toLocaleString("es-AR")}`;
}
