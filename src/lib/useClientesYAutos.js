import { useEffect, useMemo, useState } from "react";
import { armarAutos, armarClientes, traerIngresos } from "./clientes";

// Clientes y autos que ya tenemos (una sola consulta, se recuerda mientras la
// app está abierta). Lo usan las sugerencias de "Ingresar auto" y "+ Turno".

let ingresosGuardados = null;

export function useClientesYAutos() {
  const [ingresos, setIngresos] = useState(ingresosGuardados);
  useEffect(() => {
    let vivo = true;
    traerIngresos().then(
      (data) => {
        ingresosGuardados = data;
        if (vivo) setIngresos(data);
      },
      (err) => console.error("No se pudieron traer los clientes", err)
    );
    return () => {
      vivo = false;
    };
  }, []);
  return useMemo(
    () => ({
      autos: ingresos ? armarAutos(ingresos) : [],
      clientes: ingresos ? armarClientes(ingresos) : [],
    }),
    [ingresos]
  );
}
