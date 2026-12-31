import { createContext, useContext } from "react";

// ¿Este usuario ve plata? Lo decide App.jsx según el perfil: el ayudante
// (rol "limitado") NO ve ningún monto en ninguna pantalla. Toda pantalla o
// componente que muestre, pida o consulte plata tiene que usar usePlata().
export const PlataContext = createContext(true);

export function usePlata() {
  return useContext(PlataContext);
}
