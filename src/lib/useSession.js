import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";

// undefined = todavía no se sabe (chequeando localStorage/red).
// null = no hay sesión. objeto = sesión activa.
export function useSession() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    let activo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (activo) setSession(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (activo) setSession(session);
    });
    return () => {
      activo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return session;
}
