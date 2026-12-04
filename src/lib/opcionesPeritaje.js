import { COLORS } from "../styles";
import { VALOR_INFO } from "./checklistPeritaje";

// Opciones de los botones grandes del peritaje (ver components/peritaje/Piezas.jsx).

export const OPCIONES_ESTADO = ["bien", "regular", "mal", "no_aplica"].map((v) => ({
  valor: v,
  label: VALOR_INFO[v].label,
  color: VALOR_INFO[v].color,
}));

export const OPCIONES_SINO = [
  { valor: "si", label: "Sí", color: COLORS.green },
  { valor: "no", label: "No", color: COLORS.textDim },
];

// Para preguntas donde "Sí" es lo malo (ej. "¿Tiene daños o manchas?").
export const OPCIONES_SINO_INVERTIDO = [
  { valor: "si", label: "Sí", color: COLORS.amber },
  { valor: "no", label: "No", color: COLORS.green },
];

export const OPCIONES_CRISTAL = [
  { valor: "bien", label: "Bien", color: COLORS.green },
  { valor: "regular", label: "Con detalle", color: COLORS.amber },
];

export const OPCIONES_DIAG = [
  { valor: "bien", label: "Sin fallos", color: COLORS.green },
  { valor: "regular", label: "Con fallos", color: COLORS.amber },
];

// Letra de cada columna de la Parte B (botones chicos y encabezado).
export const LETRA = { bien: "B", regular: "R", mal: "M", no_aplica: "N/A" };
