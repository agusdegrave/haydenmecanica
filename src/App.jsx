import { lazy, Suspense, useEffect, useState } from "react";
import Taller from "./screens/Taller";
import FichaAuto from "./screens/FichaAuto";
import VistaCliente from "./screens/VistaCliente";
import Login from "./screens/Login";
import TabBar from "./components/TabBar";
import { recargarConVersionNueva, useVersionNueva } from "./lib/useVersionNueva";
import { useHaySinGuardar } from "./lib/sinGuardar";
import { AvisoVersionContext } from "./lib/avisoVersion";
import { useSession } from "./lib/useSession";
import { revisarAdmin, useModoPrueba } from "./lib/modoPrueba";
import { useEsCompu } from "./lib/useEsCompu";
import { supabase } from "./lib/supabaseClient";
import { S } from "./styles";

// El peritaje (con el generador de PDF) se descarga recién cuando se abre.
const Peritaje = lazy(() => import("./screens/Peritaje"));
const Gastos = lazy(() => import("./screens/Gastos"));
const Finanzas = lazy(() => import("./screens/Finanzas"));
const Caja = lazy(() => import("./screens/Caja"));
const Ajustes = lazy(() => import("./screens/Ajustes"));
const Calendario = lazy(() => import("./screens/Calendario"));
const NuevoTurno = lazy(() => import("./screens/NuevoTurno"));
const NuevoAuto = lazy(() => import("./screens/NuevoAuto"));
const DetalleOt = lazy(() => import("./screens/DetalleOt"));
const EditarAuto = lazy(() => import("./screens/EditarAuto"));

const CARGANDO = (
  <div style={S.app}>
    <div style={S.spinnerWrap}><p style={{ color: "#A3A3A3" }}>Cargando...</p></div>
  </div>
);

const HOME = { nombre: "taller" };

// Pantallas donde se puede ofrecer "Actualizar": listas y fichas, nunca en
// el medio de un ingreso, una edición o un peritaje.
const PANTALLAS_SIN_CARGA = ["taller", "gastos", "caja", "calendario", "finanzas", "ficha", "detalle", "ot"];

function pushHistory(state) {
  try { window.history.pushState(state, "", window.location.pathname); } catch { /* noop */ }
}
function replaceHistory(state) {
  try { window.history.replaceState(state, "", window.location.pathname); } catch { /* noop */ }
}

function AppInterna() {
  const session = useSession();
  const modoPruebaActivo = useModoPrueba().activo;
  const emailSesion = session?.user?.email || null;
  useEffect(() => {
    revisarAdmin(emailSesion);
  }, [emailSesion]);
  const esCompu = useEsCompu();
  const [pantalla, setPantalla] = useState(HOME);
  // Aviso para la ficha recién creada (ej.: "no se pudo subir la foto"). No va
  // al historial: se muestra una sola vez.
  const [avisoFicha, setAvisoFicha] = useState(null);

  // Aviso de versión nueva: solo si no hay nada a medio cargar (ni un modal
  // abierto) y en una pantalla "tranquila". "✕" lo esconde hasta la próxima
  // vez que se abra la app.
  const hayVersionNueva = useVersionNueva();
  const haySinGuardar = useHaySinGuardar();
  const [avisoCerrado, setAvisoCerrado] = useState(false);
  const avisoVersion =
    hayVersionNueva && !avisoCerrado && !haySinGuardar && PANTALLAS_SIN_CARGA.includes(pantalla.nombre)
      ? { actualizar: recargarConVersionNueva, cerrar: () => setAvisoCerrado(true) }
      : null;
  const conAviso = (el) => (
    <AvisoVersionContext.Provider value={avisoVersion}>
      {modoPruebaActivo && <FranjaModoPrueba />}
      {el}
    </AvisoVersionContext.Provider>
  );

  useEffect(() => {
    replaceHistory(HOME);
    const onPop = (e) => {
      setAvisoFicha(null);
      setPantalla(e.state || HOME);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  // Swipe-atrás propio desde el borde izquierdo: reemplaza el gesto nativo de
  // iOS (que en una PWA standalone recarga la app entera en vez de navegar).
  // Dispara el mismo window.history.back() que usa el botón "Volver".
  // Mismo enfoque que en Peritajes Titus.
  useEffect(() => {
    let sx = null, sy = null, edge = false;
    const EDGE = 16, THRESHOLD = 65;
    const excluido = (el) => el && el.closest && el.closest("[data-no-swipe]");
    const interactivo = (el) =>
      el && el.closest && el.closest('button, a, input, textarea, select, label, [role="button"]');

    const onStart = (e) => {
      if (e.touches.length !== 1) { sx = null; return; }
      const t = e.touches[0];
      sx = t.clientX; sy = t.clientY; edge = t.clientX <= EDGE;
      // matar el gesto nativo del borde EN EL ARRANQUE (en touchmove ya es tarde)
      if (edge && !interactivo(e.target) && !excluido(e.target)) e.preventDefault();
    };
    const onMove = (e) => {
      if (sx === null || !edge) return;
      const t = e.touches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      if (dx > 6 && Math.abs(dx) > Math.abs(dy) && e.cancelable) e.preventDefault();
    };
    const onEnd = (e) => {
      if (sx === null) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - sx, dy = t.clientY - sy;
      sx = null; edge = false;
      if (excluido(e.target)) return;
      if (dx < THRESHOLD || Math.abs(dy) > Math.abs(dx) * 0.8) return;
      window.history.back();
    };

    window.addEventListener("touchstart", onStart, { passive: false });
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
    };
  }, []);

  function navegarA(nuevaPantalla) {
    setAvisoFicha(null);
    setPantalla(nuevaPantalla);
    pushHistory(nuevaPantalla);
  }

  function reemplazarPantalla(nuevaPantalla) {
    setPantalla(nuevaPantalla);
    replaceHistory(nuevaPantalla);
  }

  function volver() {
    window.history.back();
  }

  function cerrarSesion() {
    supabase.auth.signOut();
  }

  if (session === undefined) {
    return conAviso(
      <div style={S.app}>
        <div style={S.spinnerWrap}><p style={{ color: "#A3A3A3" }}>Cargando...</p></div>
      </div>
    );
  }

  if (session === null) {
    return conAviso(<Login />);
  }

  if (pantalla.nombre === "nuevoAuto") {
    return conAviso(
      <Suspense fallback={CARGANDO}>
        <NuevoAuto
          turno={pantalla.turno || null}
          onCancel={volver}
          onCreado={(autoId, aviso) => {
            setAvisoFicha(aviso ? { autoId, texto: aviso } : null);
            reemplazarPantalla({ nombre: "ficha", autoId });
          }}
        />
      </Suspense>
    );
  }

  // "detalle" era el nombre viejo de la ficha (puede quedar en el historial).
  if (pantalla.nombre === "ficha" || pantalla.nombre === "detalle") {
    return conAviso(
      <FichaAuto
        key={pantalla.autoId}
        autoId={pantalla.autoId}
        aviso={avisoFicha?.autoId === pantalla.autoId ? avisoFicha.texto : null}
        onCerrarAviso={() => setAvisoFicha(null)}
        onBack={volver}
        onAbrirOt={(otId) => navegarA({ nombre: "ot", autoId: pantalla.autoId, otId })}
        onEliminado={volver}
        onEditar={() => navegarA({ nombre: "editarAuto", autoId: pantalla.autoId })}
        onPeritaje={() => navegarA({ nombre: "peritaje", autoId: pantalla.autoId, paso: 1 })}
        onAbrirVisita={(autoId) => navegarA({ nombre: "ficha", autoId, soloLectura: true })}
        soloLectura={Boolean(pantalla.soloLectura)}
      />
    );
  }

  if (pantalla.nombre === "nuevoTurno") {
    return conAviso(
      <Suspense fallback={CARGANDO}>
        <NuevoTurno fechaInicial={pantalla.fecha || null} onBack={volver} />
      </Suspense>
    );
  }

  if (pantalla.nombre === "ajustes") {
    return conAviso(
      <Suspense fallback={CARGANDO}>
        <Ajustes onBack={volver} />
      </Suspense>
    );
  }

  if (pantalla.nombre === "editarAuto") {
    return conAviso(
      <Suspense fallback={CARGANDO}>
        <EditarAuto autoId={pantalla.autoId} onCancel={volver} onGuardado={volver} />
      </Suspense>
    );
  }

  // Cada pantalla del peritaje (1, 2, 3) va al historial: "Volver" y el
  // swipe-atrás pasan a la anterior.
  if (pantalla.nombre === "peritaje") {
    return conAviso(
      <Suspense fallback={CARGANDO}>
        <Peritaje
          key={pantalla.autoId}
          autoId={pantalla.autoId}
          paso={pantalla.paso}
          onPaso={(paso) => {
            if (paso !== pantalla.paso) navegarA({ ...pantalla, paso });
          }}
          onBack={volver}
        />
      </Suspense>
    );
  }

  if (pantalla.nombre === "ot") {
    return conAviso(
      <Suspense fallback={CARGANDO}>
        <DetalleOt key={pantalla.otId} otId={pantalla.otId} onBack={volver} onEliminada={volver} />
      </Suspense>
    );
  }

  // Pestañas principales (con la barra de abajo). Cambiar de pestaña no suma
  // pasos al historial: "Volver" no recorre las pestañas.
  const pestana = ["gastos", "caja", "calendario", "finanzas"].includes(pantalla.nombre) ? pantalla.nombre : "taller";
  const cambiarPestana = (nombre) => reemplazarPantalla({ nombre });
  // En la compu el menú va arriba; en el celular, la barra fija de abajo.
  return conAviso(
    <>
      {esCompu && <TabBar arriba actual={pestana} onCambiar={cambiarPestana} />}
      {pestana === "gastos" && (
        <Suspense fallback={CARGANDO}>
          <Gastos />
        </Suspense>
      )}
      {pestana === "calendario" && (
        <Suspense fallback={CARGANDO}>
          <Calendario
            onNuevoTurno={(fecha) => navegarA({ nombre: "nuevoTurno", fecha })}
            onIngresar={(turno) => navegarA({ nombre: "nuevoAuto", turno })}
          />
        </Suspense>
      )}
      {pestana === "caja" && (
        <Suspense fallback={CARGANDO}>
          <Caja onAbrirAuto={(autoId) => navegarA({ nombre: "ficha", autoId })} />
        </Suspense>
      )}
      {pestana === "finanzas" && (
        <Suspense fallback={CARGANDO}>
          <Finanzas
            onAbrirAuto={(autoId) => navegarA({ nombre: "ficha", autoId })}
            onIrACaja={() => cambiarPestana("caja")}
          />
        </Suspense>
      )}
      {pestana === "taller" && (
        <Taller
          onSelectAuto={(autoId) => navegarA({ nombre: "ficha", autoId })}
          onPeritaje={(autoId) => navegarA({ nombre: "peritaje", autoId, paso: 1 })}
          onNuevoAuto={() => navegarA({ nombre: "nuevoAuto" })}
          onLogout={cerrarSesion}
          onAjustes={() => navegarA({ nombre: "ajustes" })}
          onVerCalendario={() => cambiarPestana("calendario")}
          onNuevoTurno={() => navegarA({ nombre: "nuevoTurno" })}
          onIngresarTurno={(turno) => navegarA({ nombre: "nuevoAuto", turno })}
        />
      )}
      {!esCompu && <TabBar actual={pestana} onCambiar={cambiarPestana} />}
    </>
  );
}

// La vista pública (/c/:token) es una pantalla aparte, sin login, sin el
// historial ni el swipe-atrás de la app interna: no tiene a dónde volver.
// Franja chica arriba mientras el modo prueba está prendido (solo administradores).
function FranjaModoPrueba() {
  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        background: "#F59E0B",
        color: "#111",
        fontSize: 11,
        fontWeight: 800,
        textAlign: "center",
        padding: "calc(env(safe-area-inset-top) + 1px) 0 1px",
        letterSpacing: 1,
        pointerEvents: "none",
      }}
    >
      MODO PRUEBA
    </div>
  );
}

export default function App() {
  const match = window.location.pathname.match(/^\/c\/([^/]+)\/?$/);
  if (match) return <VistaCliente token={match[1]} />;
  return <AppInterna />;
}
