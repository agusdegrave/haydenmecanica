import { S, COLORS } from "../styles";

export default function CheckpointRow({ cp, onToggle, onOpen }) {
  const fotos = cp.checkpoint_fotos?.length || 0;

  return (
    <div style={S.checkpointRow}>
      <button style={S.checkpointCirculo(cp.completado)} onClick={onToggle}>
        {cp.completado ? "✓" : ""}
      </button>
      <button style={S.checkpointTitulo} onClick={onOpen}>
        <span
          style={{
            ...S.rowTitle,
            ...(cp.completado ? { color: COLORS.textDim, textDecoration: "line-through" } : {}),
          }}
        >
          {cp.titulo}
        </span>
      </button>
      {fotos > 0 && <span style={S.checkpointFotos}>📷 {fotos}</span>}
    </div>
  );
}
