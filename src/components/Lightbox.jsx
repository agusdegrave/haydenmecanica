import { S } from "../styles";
import { useBloquearScroll } from "../lib/useBloquearScroll";

export default function Lightbox({ url, onClose }) {
  useBloquearScroll(Boolean(url));
  if (!url) return null;
  return (
    <div style={S.lightbox} data-capa onClick={onClose}>
      <img src={url} style={S.lightboxImg} alt="Foto ampliada" />
    </div>
  );
}
