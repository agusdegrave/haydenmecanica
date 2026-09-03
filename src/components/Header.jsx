import { S } from "../styles";

export default function Header({ title, subtitle, onBack, onLogout }) {
  return (
    <div style={S.header}>
      {onBack ? (
        <button style={S.backBtn} onClick={onBack}>‹ Volver</button>
      ) : (
        <div style={S.logoBox}>H</div>
      )}
      <div style={{ minWidth: 0, flex: 1 }}>
        <h1 style={S.headerTitle}>{title}</h1>
        {subtitle && <p style={S.headerSub}>{subtitle}</p>}
      </div>
      {onLogout && (
        <button style={S.logoutBtn} onClick={onLogout}>Salir</button>
      )}
    </div>
  );
}
