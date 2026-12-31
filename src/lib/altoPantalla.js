// iPhone, con la app agregada al inicio: la barra de abajo a veces quedaba
// levantada (el alto de la franja de la hora) con un hueco vacío debajo.
// Pasa por dos cosas del propio iPhone:
//  1) con una página más corta que la pantalla (p. ej. mientras dice
//     "Cargando...") calcula mal el alto. Por eso la página se hace siempre
//     por lo menos tan alta como la pantalla entera (--alto-pantalla, la usa
//     #root en index.css).
//  2) al cerrar el teclado a veces no devuelve el alto que había achicado.
//     Por eso se le hace medir de nuevo, solo si quedó achicado.
// En la compu y en el navegador común no hace nada.

const esAppDelIphone = () => window.navigator.standalone === true;
const vertical = () => window.innerHeight >= window.innerWidth;

// El alto más grande visto en cada posición del celular: es el correcto.
const altoMaximo = { vertical: 0, horizontal: 0 };

function anotarAlto() {
  const clave = vertical() ? "vertical" : "horizontal";
  altoMaximo[clave] = Math.max(altoMaximo[clave], window.innerHeight);
  const { width, height } = window.screen; // en el iPhone no cambian al girar
  const alto = vertical() ? Math.max(width, height) : Math.min(width, height);
  document.documentElement.style.setProperty("--alto-pantalla", `${alto}px`);
}

function escribiendo() {
  const el = document.activeElement;
  return Boolean(el && el.matches("input, textarea, select"));
}

export function corregirAlto() {
  if (!esAppDelIphone() || escribiendo()) return;
  const maximo = altoMaximo[vertical() ? "vertical" : "horizontal"];
  if (maximo - window.innerHeight <= 4) return; // está bien
  const root = document.getElementById("root");
  const y = window.scrollY;
  root.style.display = "none";
  void root.offsetHeight; // obliga al iPhone a medir de nuevo
  root.style.display = "";
  window.scrollTo(0, y);
}

export function iniciarAltoPantalla() {
  if (!esAppDelIphone()) return;
  anotarAlto();
  window.addEventListener("resize", anotarAlto);
  // Al salir de un campo, con el teclado ya cerrado.
  window.addEventListener("focusout", () => setTimeout(corregirAlto, 200));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) setTimeout(corregirAlto, 200);
  });
}
