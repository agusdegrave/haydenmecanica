import { useState } from "react";
import Taller from "./screens/Taller";
import NuevoAuto from "./screens/NuevoAuto";
import DetalleAuto from "./screens/DetalleAuto";

export default function App() {
  const [pantalla, setPantalla] = useState({ nombre: "taller" });

  if (pantalla.nombre === "nuevoAuto") {
    return (
      <NuevoAuto
        onCancel={() => setPantalla({ nombre: "taller" })}
        onCreado={(autoId) => setPantalla({ nombre: "detalle", autoId })}
      />
    );
  }

  if (pantalla.nombre === "detalle") {
    return (
      <DetalleAuto
        autoId={pantalla.autoId}
        onBack={() => setPantalla({ nombre: "taller" })}
      />
    );
  }

  return (
    <Taller
      onSelectAuto={(autoId) => setPantalla({ nombre: "detalle", autoId })}
      onNuevoAuto={() => setPantalla({ nombre: "nuevoAuto" })}
    />
  );
}
