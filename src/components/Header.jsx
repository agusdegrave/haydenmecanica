import { S } from "../styles";
import { useAvisoVersion } from "../lib/avisoVersion";

export default function Header({ title, subtitle, onBack, onLogout, onAjustes, accion = null }) {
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
      {accion}
      {onAjustes && (
        <button type="button" style={S.iconoBtn} onClick={onAjustes} aria-label="Ajustes" title="Ajustes">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
          </svg>
        </button>
      )}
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
