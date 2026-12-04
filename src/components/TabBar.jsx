import { S } from "../styles";

// Barra fija abajo con las pestañas principales (celular). Respeta el área
// segura del iPhone (la rayita de abajo).
const PESTANAS = [
  { id: "taller", icono: "🚗", label: "En taller" },
  { id: "gastos", icono: "🧾", label: "Gastos" },
  { id: "finanzas", icono: "📊", label: "Finanzas" },
];

export default function TabBar({ actual, onCambiar }) {
  return (
    <nav style={S.tabBar} data-no-swipe>
      {PESTANAS.map((p) => (
        <button
          key={p.id}
          type="button"
          style={S.tabBarBtn(actual === p.id)}
          onClick={() => actual !== p.id && onCambiar(p.id)}
        >
          <span style={{ fontSize: 20, lineHeight: 1 }}>{p.icono}</span>
          <span>{p.label}</span>
        </button>
      ))}
    </nav>
  );
}
