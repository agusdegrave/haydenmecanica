import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";

// Perfil del usuario (etapa 17, tabla `perfiles`): qué puede ver.
//   "completo" = todo (también quien no tiene fila en la tabla).
//   "limitado" = ayudante: nada de plata en ninguna pantalla (ver lib/plata.js).
// El último rol conocido se guarda en el celular para no esperar a la red
// cada vez que se abre la app. Si no se puede consultar y no hay nada
// guardado, se muestra lo mínimo (limitado).

const clave = (userId) => `hayden.rol.${userId}`;

function leerGuardado(userId) {
  try {
    const v = localStorage.getItem(clave(userId));
    return v === "completo" || v === "limitado" ? v : undefined;
  } catch {
    return undefined;
  }
}

function guardar(userId, rol) {
  try {
    localStorage.setItem(clave(userId), rol);
  } catch {
    // sin localStorage queda solo en memoria
  }
}

// La tabla todavía no existe (el SQL de la etapa 17 no corrió): todo como antes.
const tablaFalta = (error) => error?.code === "42P01" || error?.code === "PGRST205";

// Devuelve "completo" | "limitado" | undefined (todavía no se sabe).
export function useRol(session) {
  const userId = session?.user?.id || null;
  const [estado, setEstado] = useState({ userId: null, rol: undefined });

  useEffect(() => {
    if (!userId) return undefined;
    let vivo = true;
    supabase
      .from("perfiles")
      .select("rol")
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!vivo) return;
        let rol;
        if (!error) rol = data?.rol === "limitado" ? "limitado" : "completo";
        else if (tablaFalta(error)) rol = "completo";
        else rol = leerGuardado(userId) || "limitado";
        if (!error) guardar(userId, rol);
        setEstado({ userId, rol });
      });
    return () => {
      vivo = false;
    };
  }, [userId]);

  if (!userId) return undefined;
  return estado.userId === userId ? estado.rol : leerGuardado(userId);
}

// Perfil de DIRECCIÓN (Matías y Agustín): es la marca `perfiles.aprueba_arqueos`
// (etapa 20). Además de aprobar arqueos, puede editar o borrar un cobro desde
// la ficha e ingresar un auto sin foto o con menos km que la visita anterior.
// Ante cualquier duda (sin red, sin perfil), no.
export async function esDireccion() {
  const { data: ses } = await supabase.auth.getSession();
  const userId = ses?.session?.user?.id;
  if (!userId) return false;
  const { data, error } = await supabase.from("perfiles").select("*").eq("user_id", userId).maybeSingle();
  if (error) return false;
  return Boolean(data?.aprueba_arqueos);
}

export function useDireccion() {
  const [direccion, setDireccion] = useState(false);
  useEffect(() => {
    let vivo = true;
    esDireccion().then((d) => vivo && setDireccion(d));
    return () => {
      vivo = false;
    };
  }, []);
  return direccion;
}
