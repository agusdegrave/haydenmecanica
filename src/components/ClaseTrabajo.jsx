import { S, COLORS } from "../styles";

// Al cargar un trabajo se elige qué es: un Trabajo (título, tipo, precio y
// horas) o un Diagnóstico (solo los síntomas: todavía no se sabe qué tiene).
export function ElegirClaseTrabajo({ diagnostico, onChange }) {
  return (
    <div style={{ ...S.opcionesFila(2), marginBottom: 14 }}>
      <button type="button" style={S.opcion(!diagnostico, COLORS.accent)} onClick={() => onChange(false)}>
        Trabajo
      </button>
      <button type="button" style={S.opcion(diagnostico, COLORS.accent)} onClick={() => onChange(true)}>
        Diagnóstico
      </button>
    </div>
  );
}

export function CampoSintomas({ value, onChange }) {
  return (
    <div style={{ ...S.field, marginBottom: 0 }}>
      <label style={S.label}>Síntomas *</label>
      <textarea
        style={{ ...S.textarea, minHeight: 84 }}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Hace ruido adelante al frenar, pierde aceite..."
      />
      <p style={{ ...S.rowMeta, whiteSpace: "normal", marginTop: 6 }}>
        Sin precio ni horas: se cargan después, cuando se sepa qué tiene.
      </p>
    </div>
  );
}
