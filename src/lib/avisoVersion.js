import { createContext, useContext } from "react";

// El aviso "Hay una versión nueva" lo decide App.jsx (cuándo mostrarlo) y lo
// dibuja el Header de cada pantalla (como un renglón más del encabezado, así
// no tapa ningún botón). null = no mostrar.
export const AvisoVersionContext = createContext(null);

export function useAvisoVersion() {
  return useContext(AvisoVersionContext);
}
