import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { claveItem } from "../lib/checklistPeritaje";
import { subirFotoPeritaje, traerOCrearPeritaje } from "../lib/peritaje";
import { leerPendientes, useAutoguardado } from "../lib/useAutoguardado";
import Header from "../components/Header";
import Lightbox from "../components/Lightbox";
import { EstadoGuardado, Faltantes } from "../components/peritaje/Piezas";
import ParteEstado from "../components/peritaje/ParteEstado";
import { faltantesParteA } from "../lib/validarPeritaje";

// Peritaje de entrada del auto, en 3 pantallas:
//   1) Estado de entrada (fotos, km, nafta, daños, pertenencias...)
//   2) Revisión técnica (Bien / Regular / Mal / No aplica)
//   3) Resumen + firma del dueño + PDF
// Mientras está en borrador se guarda solo a medida que se carga. Firmado ya
// no se puede editar: solo ver y reenviar.

const SELECT_AUTO =
  "id, patente, marca, modelo, anio, color, km_ingreso, foto_url, cliente_nombre, cliente_telefono, fecha_ingreso";

const CAMPOS = ["km", "nivel_nafta", "testigos_tablero", "observaciones", "proximo_service_km", "puntaje"];

export default function Peritaje({ autoId, paso, onPaso, onBack }) {
  const [auto, setAuto] = useState(null);
  const [peritaje, setPeritaje] = useState(null);
  const [error, setError] = useState(null);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let activo = true;
    (async () => {
      try {
        const { data: a, error: errAuto } = await supabase.from("autos").select(SELECT_AUTO).eq("id", autoId).single();
        if (errAuto) throw errAuto;
        const p = await traerOCrearPeritaje(a);
        if (!activo) return;
        setAuto(a);
        setPeritaje(p);
        setError(null);
      } catch (err) {
        if (activo) setError(err.message);
      }
    })();
    return () => { activo = false; };
  }, [autoId, intento]);

  const titulo = auto ? `Peritaje ${auto.patente?.toUpperCase() || ""}` : "Peritaje";

  return (
    <div style={S.app}>
      <Header title={titulo} subtitle={auto ? [auto.marca, auto.modelo].filter(Boolean).join(" ") : null} onBack={onBack} />
      <div style={S.page}>
        {error && (
          <>
            <p style={{ color: "#EF4444" }}>Error: {error}</p>
            <button style={S.btnSecondary} onClick={() => setIntento((n) => n + 1)}>Reintentar</button>
          </>
        )}
        {!error && !peritaje && (
          <div style={S.spinnerWrap}><p style={{ color: "#A3A3A3" }}>Cargando...</p></div>
        )}
        {peritaje && (
          <EditorPeritaje key={peritaje.id} auto={auto} inicial={peritaje} paso={paso} onPaso={onPaso} />
        )}
      </div>
    </div>
  );
}

function estadoInicial(p) {
  const pendientes = leerPendientes(p.id);
  const items = {};
  for (const fila of p.peritaje_items || []) items[claveItem(fila.seccion, fila.item)] = fila;
  // Lo que quedó guardado en el celular sin llegar a la base gana.
  Object.assign(items, pendientes.items);
  const campos = {};
  for (const c of CAMPOS) campos[c] = p[c] ?? null;
  Object.assign(campos, pendientes.campos);
  return { items, campos };
}

function EditorPeritaje({ auto, inicial, paso, onPaso }) {
  const [peritaje] = useState(inicial);
  const [{ items, campos }, setDatos] = useState(() => estadoInicial(inicial));
  // Copia al día de los ítems: una foto que termina de subir no pisa lo que
  // se cargó mientras tanto.
  const itemsRef = useRef(null);
  const [fotos, setFotos] = useState(inicial.peritaje_fotos || []);
  const [subiendo, setSubiendo] = useState({});
  const [errorFoto, setErrorFoto] = useState(null);
  const [fotoAmpliada, setFotoAmpliada] = useState(null);
  const [faltan, setFaltan] = useState(null);
  const { estado, guardarItem, guardarCampos } = useAutoguardado(peritaje.id);

  function setItem(seccion, item, cambios) {
    const k = claveItem(seccion, item);
    const actuales = itemsRef.current || items;
    const fila = { ...(actuales[k] || { seccion, item }), ...cambios };
    itemsRef.current = { ...actuales, [k]: fila };
    setDatos((d) => ({ ...d, items: { ...d.items, [k]: fila } }));
    guardarItem(fila);
  }

  function setCampo(cambios) {
    setDatos((d) => ({ ...d, campos: { ...d.campos, ...cambios } }));
    guardarCampos(cambios);
  }

  // Comprime y sube una foto; devuelve la URL (o null si falló, con aviso).
  async function subir(clave, file, nombre) {
    setSubiendo((s) => ({ ...s, [clave]: true }));
    setErrorFoto(null);
    try {
      return await subirFotoPeritaje(peritaje.id, file, nombre);
    } catch (err) {
      console.error("No se pudo subir la foto del peritaje", err);
      setErrorFoto(`No se pudo subir la foto: ${err.message}`);
      return null;
    } finally {
      setSubiendo((s) => ({ ...s, [clave]: false }));
    }
  }

  const ctx = {
    auto,
    peritaje,
    items,
    setItem,
    campos,
    setCampo,
    fotos,
    setFotos,
    subiendo,
    subir,
    verFoto: setFotoAmpliada,
    setErrorFoto,
  };

  const faltanA = faltantesParteA({ campos, items, fotos });

  function irA(n) {
    setFaltan(null);
    if (n >= 2 && faltanA.length > 0) {
      setFaltan(faltanA);
      onPaso(1);
      window.scrollTo(0, 0);
      return;
    }
    onPaso(n);
    window.scrollTo(0, 0);
  }

  const pasoActual = paso || 1;

  return (
    <>
      <div style={S.pasos}>
        {["1 · Estado", "2 · Revisión", "3 · Firma"].map((t, i) => (
          <button key={t} type="button" style={S.paso(pasoActual === i + 1, i === 0 || faltanA.length === 0)} onClick={() => irA(i + 1)}>
            {t}
          </button>
        ))}
      </div>
      <EstadoGuardado estado={estado} />

      {errorFoto && (
        <div style={S.aviso}>
          <span style={{ flex: 1, minWidth: 0 }}>⚠ {errorFoto}</span>
          <button type="button" style={S.avisoCerrar} onClick={() => setErrorFoto(null)} aria-label="Cerrar aviso">✕</button>
        </div>
      )}

      {pasoActual === 1 && (
        <>
          <Faltantes lista={faltan} />
          <ParteEstado ctx={ctx} />
          <Faltantes lista={faltan} />
          <button type="button" style={S.btnPrimary} onClick={() => irA(2)}>
            Siguiente: revisión técnica →
          </button>
        </>
      )}

      {pasoActual >= 2 && <p style={S.rowMeta}>Revisión técnica: en preparación.</p>}

      <Lightbox url={fotoAmpliada} onClose={() => setFotoAmpliada(null)} />
    </>
  );
}
