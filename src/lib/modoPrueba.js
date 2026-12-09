import { useSyncExternalStore } from "react";

// ── Modo prueba (solo administradores) ──────────────────────────────────────
// Con el modo prueba prendido la app deja avanzar sin completar lo
// obligatorio (peritaje, foto del frente, horas estimadas, firma...). Para
// cualquier otra cuenta no existe: todo sigue obligatorio.
//
// Administradores: SHA-256 del email (en minúsculas), para no dejar el email
// a la vista en el código que baja el navegador. Para sumar uno:
//   node -e "console.log(require('crypto').createHash('sha256').update('mail@ejemplo.com').digest('hex'))"
const ADMINISTRADORES = [
  "7135f183a8f5fc3e3230279ddfc605b3e6aa386801cc12ff751019f4aa7be71f", // Agustín
];

const CLAVE = "hayden.modoPrueba";
let esAdmin = false;
let prendido = (() => {
  try {
    return localStorage.getItem(CLAVE) === "1";
  } catch {
    return false;
  }
})();
const oyentes = new Set();
const avisar = () => oyentes.forEach((f) => f());

async function hashEmail(email) {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase());
  const h = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Lo llama App.jsx cuando cambia la sesión.
export async function revisarAdmin(email) {
  const nuevo = email ? ADMINISTRADORES.includes(await hashEmail(email)) : false;
  if (nuevo !== esAdmin) {
    esAdmin = nuevo;
    avisar();
  }
}

export function setModoPrueba(valor) {
  prendido = Boolean(valor);
  try {
    localStorage.setItem(CLAVE, prendido ? "1" : "0");
  } catch {
    // sin localStorage queda solo en memoria
  }
  avisar();
}

// Para código fuera de componentes (validaciones): true solo si es admin y lo prendió.
export const modoPrueba = () => esAdmin && prendido;

const suscribir = (f) => {
  oyentes.add(f);
  return () => oyentes.delete(f);
};
const foto = () => `${esAdmin ? 1 : 0}${prendido ? 1 : 0}`;

// { admin, prendido, activo }
export function useModoPrueba() {
  const f = useSyncExternalStore(suscribir, foto);
  const admin = f[0] === "1";
  const on = f[1] === "1";
  return { admin, prendido: on, activo: admin && on };
}
