import { S } from "../styles";
import { useAvisoVersion } from "../lib/avisoVersion";

export default function Header({ title, subtitle, onBack, onLogout }) {
  const aviso = useAvisoVersion();

  return (
    <div style={{ ...S.header, flexWrap: "wrap" }}>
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

      {aviso && (
        <div style={S.avisoVersion}>
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            Hay una versión nueva de la app
          </span>
          <button type="button" style={S.btnChico} onClick={aviso.actualizar}>
            Actualizar
          </button>
          <button type="button" style={S.avisoCerrar} onClick={aviso.cerrar} aria-label="Más tarde">
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
