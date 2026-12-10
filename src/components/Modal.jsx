import { S } from "../styles";
import { useSinGuardar } from "../lib/sinGuardar";
import { useBloquearScroll } from "../lib/useBloquearScroll";

export default function Modal({ title, children, onClose }) {
  // Con un modal abierto (casi siempre un formulario) no se ofrece actualizar
  // la app: podría perderse lo que se está cargando.
  useSinGuardar(true);
  useBloquearScroll();

  return (
    <div style={S.modalOverlay} data-no-swipe data-capa onClick={onClose}>
      <div style={S.modalSheet} onClick={(e) => e.stopPropagation()}>
        {title && <p style={S.modalTitle}>{title}</p>}
        {children}
      </div>
    </div>
  );
}
