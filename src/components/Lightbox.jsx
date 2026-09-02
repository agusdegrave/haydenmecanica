import { S } from "../styles";

export default function Lightbox({ url, onClose }) {
  if (!url) return null;
  return (
    <div style={S.lightbox} onClick={onClose}>
      <img src={url} style={S.lightboxImg} alt="Foto ampliada" />
    </div>
  );
}
