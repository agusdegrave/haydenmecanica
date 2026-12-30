import { S, COLORS } from "../styles";
import Header from "../components/Header";

// Pestaña que todavía no está hecha.
export default function Proximamente({ titulo }) {
  return (
    <div style={S.app}>
      <Header title={titulo} subtitle="Hayden Mecánica" />
      <div style={S.pageConTabs}>
        <div style={S.emptyState}>
          <p style={{ fontSize: 40, margin: "0 0 10px" }}>🛠️</p>
          <p style={{ fontWeight: 800, color: COLORS.text, margin: 0 }}>Próximamente</p>
        </div>
      </div>
    </div>
  );
}
