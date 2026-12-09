import { useRef, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { S, COLORS } from "../../styles";
import { modoPrueba } from "../../lib/modoPrueba";
import { conLimite, LIMITE_FOTO_MS } from "../../lib/imagen";
import { calcularPuntaje } from "../../lib/checklistPeritaje";
import { generarYSubirPdf, sincronizarRecomendaciones, subirArchivoPeritaje } from "../../lib/peritaje";
import ResumenPeritaje from "./ResumenPeritaje";
import FirmaCanvas from "./FirmaCanvas";
import { Faltantes } from "./Piezas";

// Pantalla 3 del peritaje: resumen para el cliente + firma con el dedo.
// Al confirmar: guarda todo lo pendiente, actualiza las recomendaciones,
// sube la firma, marca el peritaje como firmado (desde ahí no se puede
// editar) y genera el PDF. Si el PDF falla, el peritaje igual queda firmado
// y el PDF se puede volver a generar desde la vista del peritaje.
export default function ParteFirma({ ctx, faltantes, guardarYa, onFirmado }) {
  const { auto, peritaje, items, fotos, campos, setCampo, verFoto } = ctx;
  const [nombre, setNombre] = useState(auto.cliente_nombre || "");
  const [hayFirma, setHayFirma] = useState(false);
  const [paso, setPaso] = useState(null); // "guardando" | "pdf" | null
  const [error, setError] = useState(null);
  const firmaRef = useRef(null);
  const enCurso = useRef(false);

  const puntaje = calcularPuntaje(items);

  async function confirmar() {
    if (enCurso.current) return;
    setError(null);
    if (faltantes.length > 0) return setError("Faltan datos del peritaje (ver arriba).");
    const prueba = modoPrueba(); // modo prueba: se puede firmar sin nombre ni firma
    if (!prueba && !nombre.trim()) return setError("Escribí el nombre de quien firma.");
    if (!prueba && (!hayFirma || firmaRef.current?.vacio())) return setError("Falta la firma.");

    enCurso.current = true;
    setPaso("guardando");
    let firmado;
    let firmaDataUrl;
    try {
      if (!(await guardarYa())) throw new Error("No hay conexión: lo cargado quedó guardado en el celular. Probá de nuevo en un rato.");
      await sincronizarRecomendaciones(peritaje.id, auto.id);

      firmaDataUrl = firmaRef.current.aDataUrl();
      const firma_url = await subirArchivoPeritaje(peritaje.id, await firmaRef.current.aBlob(), "firma", "png", "image/png");

      const { data, error: err } = await conLimite(
        supabase
          .from("peritajes")
          .update({
            km: campos.km,
            nivel_nafta: campos.nivel_nafta,
            testigos_tablero: campos.testigos_tablero,
            observaciones: campos.observaciones,
            proximo_service_km: campos.proximo_service_km,
            puntaje,
            firmante_nombre: nombre.trim() || "Prueba",
            firma_url,
            firmado_at: new Date().toISOString(),
            estado: "firmado",
          })
          .eq("id", peritaje.id)
          .select()
          .single(),
        LIMITE_FOTO_MS,
        "La conexión está tardando demasiado. Probá de nuevo."
      );
      if (err) throw err;
      firmado = data;
    } catch (err) {
      console.error("No se pudo firmar el peritaje", err);
      setError(`No se pudo firmar: ${err.message}`);
      setPaso(null);
      enCurso.current = false;
      return;
    }

    // Ya está firmado. Ahora el PDF (si falla, se reintenta desde la vista).
    setPaso("pdf");
    let blob = null;
    let pdf_url = null;
    try {
      ({ blob, pdf_url } = await generarYSubirPdf({ auto, peritaje: firmado, items, fotos, firmaDataUrl }));
    } catch (err) {
      console.error("No se pudo generar el PDF del peritaje", err);
    }
    onFirmado({ ...firmado, pdf_url, peritaje_items: Object.values(items), peritaje_fotos: fotos }, blob);
  }

  return (
    <>
      <Faltantes lista={faltantes} />

      <ResumenPeritaje
        campos={campos}
        items={items}
        fotos={fotos}
        puntaje={puntaje}
        verFoto={verFoto}
        editable
        setCampo={setCampo}
      />

      <div style={{ ...S.card, cursor: "default" }}>
        <p style={S.sectionTitle}>Firma del titular</p>
        <div style={S.field}>
          <label style={S.label}>Nombre de quien firma *</label>
          <input style={S.input} value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre y apellido" />
        </div>
        <FirmaCanvas ref={firmaRef} onCambio={setHayFirma} />
        <p style={{ ...S.rowMeta, whiteSpace: "normal", marginTop: 8 }}>
          Al firmar, el cliente está de acuerdo con el estado de ingreso del auto (fotos, daños y pertenencias).
        </p>
        <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
          <button
            type="button"
            style={{ ...S.btnSecondary, color: COLORS.textDim, borderColor: COLORS.inputBorder, flex: 1 }}
            onClick={() => firmaRef.current?.borrar()}
            disabled={paso !== null}
          >
            Borrar
          </button>
          <button type="button" style={{ ...S.btnPrimary, flex: 2 }} onClick={confirmar} disabled={paso !== null}>
            {paso === "pdf" ? "Armando el PDF..." : paso === "guardando" ? "Firmando..." : "Confirmar"}
          </button>
        </div>
        {error && <p style={{ color: "#EF4444", fontSize: 14, marginTop: 12 }}>{error}</p>}
      </div>
    </>
  );
}
