import { S } from "../styles";

export default function Modal({ title, children, onClose }) {
  return (
    <div style={S.modalOverlay} onClick={onClose}>
      <div style={S.modalSheet} onClick={(e) => e.stopPropagation()}>
        {title && <p style={S.modalTitle}>{title}</p>}
        {children}
      </div>
    </div>
  );
}
