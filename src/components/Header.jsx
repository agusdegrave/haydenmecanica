import { S } from "../styles";

export default function Header({ title, subtitle, onBack }) {
  return (
    <div style={S.header}>
      {onBack ? (
        <button style={S.backBtn} onClick={onBack}>‹ Volver</button>
      ) : (
        <div style={S.logoBox}>H</div>
      )}
      <div style={{ minWidth: 0 }}>
        <h1 style={S.headerTitle}>{title}</h1>
        {subtitle && <p style={S.headerSub}>{subtitle}</p>}
      </div>
    </div>
  );
}
