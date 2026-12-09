import MontoInput from "./MontoInput";

// Input de kilómetros: mismo formato que el de plata (sin "$"). Muestra
// "144.977" mientras se escribe y entrega el número limpio (144977) o null.
// Usar en TODOS los campos de km.
export default function KmInput(props) {
  return <MontoInput {...props} />;
}
