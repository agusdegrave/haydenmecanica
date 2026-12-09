import { useEffect, useMemo, useState } from "react";
import { COLORS, F, S } from "../styles";
import Header from "../components/Header";
import { useEsCompu } from "../lib/useEsCompu";
import { useCatalogo } from "../lib/catalogos";
import { traerPorCobrar, traerSaldosCajas } from "../lib/cajas";
import {
  alertasAcuerdo,
  cadenaSocios,
  esCajaTitus,
  INICIO_PRUEBA,
  mesActual,
  mesesEntre,
  nombreMes,
  resumenMes,
  sumarMeses,
  traerCierres,
  traerDatosMeses,
} from "../lib/finanzas";
import SeccionResumen from "../components/finanzas/SeccionResumen";
import SeccionTrabajos from "../components/finanzas/SeccionTrabajos";
import SeccionGastos from "../components/finanzas/SeccionGastos";
import SeccionSocios from "../components/finanzas/SeccionSocios";
import SeccionCajas from "../components/finanzas/SeccionCajas";

const SECCIONES = [
  { id: "resumen", label: "Resumen" },
  { id: "trabajos", label: "Trabajos" },
  { id: "gastos", label: "Gastos" },
  { id: "socios", label: "Socios" },
  { id: "cajas", label: "Cajas" },
];

const menor = (a, b) => (mesesEntre(a, b) >= 0 ? a : b);
const mayor = (a, b) => (mesesEntre(a, b) >= 0 ? b : a);

// Pestaña Finanzas: cómo le fue al taller cada mes y cuánto le toca a cada
// socio. Reglas de cálculo en src/lib/finanzas.js y en CLAUDE.md.
export default function Finanzas({ onAbrirAuto }) {
  const compu = useEsCompu();
  const hoy = mesActual();
  const [mes, setMes] = useState(hoy);
  const [seccion, setSeccion] = useState("resumen");
  const [filtroGastos, setFiltroGastos] = useState(null);
  const [datos, setDatos] = useState(null); // { cierres, cajas, porCobrar, meses }
  const [cargadoPara, setCargadoPara] = useState(null); // qué pedido llegó (mes + recarga)
  const [error, setError] = useState(null);
  const [recarga, setRecarga] = useState(0);
  useCatalogo("cajas");
  useCatalogo("tipos_trabajo");

  // Cierres, cajas y "por cobrar" + los datos de los meses que hacen falta:
  // desde el primer mes sin cerrar del acuerdo (para la deuda) o el mes que
  // se mira, hasta hoy. Pocas consultas, no una por auto.
  useEffect(() => {
    let vivo = true;
    const pedido = `${mes}|${recarga}`;
    (async () => {
      const [cierres, cajas, porCobrar] = await Promise.all([traerCierres(), traerSaldosCajas(), traerPorCobrar()]);
      const cerrados = new Set(cierres.map((c) => c.mesKey));
      let primerAbierto = INICIO_PRUEBA;
      while (cerrados.has(primerAbierto) && mesesEntre(primerAbierto, hoy) > 0) primerAbierto = sumarMeses(primerAbierto, 1);
      const desde = menor(mes, menor(primerAbierto, hoy));
      const hasta = mayor(mes, hoy);
      const meses = await traerDatosMeses(desde, hasta);
      return { cierres, cajas, porCobrar, meses };
    })().then(
      (d) => {
        if (!vivo) return;
        setDatos(d);
        setError(null);
        setCargadoPara(pedido);
      },
      (err) => {
        if (!vivo) return;
        setError(err.message);
        setCargadoPara(pedido);
      }
    );
    return () => {
      vivo = false;
    };
  }, [mes, hoy, recarga]);

  const cargando = cargadoPara !== `${mes}|${recarga}`;
  const recargar = () => setRecarga((n) => n + 1);
  const cajaTitusId = datos?.cajas.find(esCajaTitus)?.id || null;

  const calc = useMemo(() => {
    if (!datos) return null;
    const cache = new Map();
    const resDe = (m) => {
      if (!cache.has(m)) cache.set(m, resumenMes(m, datos.meses, { cajaTitusId }));
      return cache.get(m);
    };
    const res = resDe(mes);
    const filas = cadenaSocios(datos.cierres, (m) => resDe(m).numeros.ganancia, mayor(mes, hoy));
    const fila = filas.find((f) => f.mes === mes) || null;
    // Mes cerrado: las tarjetas muestran la foto del cierre.
    const numeros = fila?.cerrado && fila.detalle?.ganancia !== undefined ? { ...res.numeros, ...fila.detalle } : res.numeros;
    return { res, filas, fila, numeros, alertas: alertasAcuerdo(filas, mes), numerosDe: (m) => resDe(m).numeros };
  }, [datos, mes, hoy, cajaTitusId]);

  function irA(s, filtro = null) {
    setFiltroGastos(filtro);
    setSeccion(s);
  }

  const puedeAvanzar = mesesEntre(mes, hoy) > 0;

  return (
    <div style={S.app}>
      <Header title="Finanzas" subtitle="Hayden Mecánica" />
      <div style={F.page(compu)}>
        <div style={F.selectorMes}>
          <button type="button" style={F.flechaMes} onClick={() => setMes(sumarMeses(mes, -1))} aria-label="Mes anterior">‹</button>
          <span style={F.nombreMes}>{nombreMes(mes)}</span>
          <button
            type="button"
            style={{ ...F.flechaMes, opacity: puedeAvanzar ? 1 : 0.3 }}
            onClick={() => puedeAvanzar && setMes(sumarMeses(mes, 1))}
            disabled={!puedeAvanzar}
            aria-label="Mes siguiente"
          >
            ›
          </button>
        </div>

        <div style={{ ...F.secciones, justifyContent: compu ? "center" : "flex-start" }} data-no-swipe>
          {SECCIONES.map((s) => (
            <button key={s.id} type="button" style={F.seccionBtn(seccion === s.id)} onClick={() => irA(s.id)}>
              {s.label}
            </button>
          ))}
        </div>

        {calc?.fila && !calc.fila.cerrado && seccion === "resumen" && (
          <p style={{ ...F.tarjetaSub, textAlign: "center", marginBottom: 12, color: COLORS.amber }}>
            Números provisorios: el mes todavía no está cerrado.
          </p>
        )}
        {error && <p style={{ color: COLORS.danger, fontSize: 14 }}>Error: {error}</p>}
        {!calc && cargando && <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>}

        {calc && (
          <div style={{ opacity: cargando ? 0.5 : 1, transition: "opacity .15s" }}>
            {seccion === "resumen" && (
              <SeccionResumen
                compu={compu}
                mes={mes}
                res={calc.res}
                numeros={calc.numeros}
                fila={calc.fila}
                alertas={calc.alertas}
                cajas={datos.cajas}
                porCobrar={datos.porCobrar}
                onAbrirAuto={onAbrirAuto}
                irA={irA}
              />
            )}
            {seccion === "trabajos" && <SeccionTrabajos res={calc.res} onAbrirAuto={onAbrirAuto} />}
            {seccion === "gastos" && (
              <SeccionGastos key={`${mes}-${filtroGastos?.tipo || ""}`} compu={compu} res={calc.res} filtroInicial={filtroGastos} onCambio={recargar} />
            )}
            {seccion === "socios" && (
              <SeccionSocios
                compu={compu}
                mes={mes}
                mesHoy={hoy}
                filas={calc.filas}
                fila={calc.fila}
                alertas={calc.alertas}
                numerosDe={calc.numerosDe}
                onCambio={recargar}
              />
            )}
            {seccion === "cajas" && <SeccionCajas compu={compu} cajas={datos.cajas} numeros={calc.numeros} onCambio={recargar} />}
          </div>
        )}
      </div>
    </div>
  );
}
