import { S } from "../styles";

// Íconos de línea fina; toman el color del botón (gris o naranja).
function Icono({ children }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const IconoAuto = () => (
  <Icono>
    <path d="M5 16H3.5v-4l2-5h13l2 5v4H19" />
    <path d="M3.5 12h17" />
    <circle cx="7.5" cy="16.5" r="1.75" />
    <circle cx="16.5" cy="16.5" r="1.75" />
    <path d="M9.25 16.5h5.5" />
  </Icono>
);

const IconoGrafico = () => (
  <Icono>
    <path d="M4 20h16" />
    <path d="M7 16v-4M12 16V7M17 16v-7" />
  </Icono>
);

const IconoCaja = () => (
  <Icono>
    <path d="M4 7.5h14.5a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5.5A2 2 0 0 1 3.5 18V6a2 2 0 0 1 2-2H16v3.5" />
    <path d="M20.5 11.5h-4a1.75 1.75 0 0 0 0 3.5h4" />
  </Icono>
);

const IconoClientes = () => (
  <Icono>
    <circle cx="9" cy="8" r="3.25" />
    <path d="M3 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
    <path d="M15.5 5.2a3.25 3.25 0 0 1 0 5.6" />
    <path d="M17.5 14.4c2 .7 3.5 2.5 3.5 5.1" />
  </Icono>
);

const IconoCalendario = () => (
  <Icono>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </Icono>
);

// Barra fija abajo con las pestañas principales (celular). Respeta el área
// segura del iPhone (la rayita de abajo).
const PESTANAS = [
  { id: "taller", Icono: IconoAuto, label: "En taller" },
  { id: "calendario", Icono: IconoCalendario, label: "Calendario" },
  { id: "clientes", Icono: IconoClientes, label: "Clientes" },
  { id: "caja", Icono: IconoCaja, label: "Caja" },
  { id: "finanzas", Icono: IconoGrafico, label: "Finanzas" },
];

// arriba: en la compu el menú va arriba de la pantalla (mismas opciones).
// ocultas: pestañas que este usuario no ve (perfil limitado: Caja y Finanzas).
export default function TabBar({ actual, onCambiar, arriba = false, ocultas = [] }) {
  return (
    <nav style={arriba ? S.menuArriba : S.tabBar} data-no-swipe>
      <div style={arriba ? S.menuArribaInner : { display: "flex", width: "100%" }}>
        {arriba && <div style={{ ...S.logoBox, width: 34, height: 34, fontSize: 15, marginRight: 8 }}>H</div>}
        {PESTANAS.filter((p) => !ocultas.includes(p.id)).map((p) => (
          <button
            key={p.id}
            type="button"
            style={arriba ? S.menuArribaBtn(actual === p.id) : S.tabBarBtn(actual === p.id)}
            onClick={() => actual !== p.id && onCambiar(p.id)}
          >
            <p.Icono />
            <span>{p.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
