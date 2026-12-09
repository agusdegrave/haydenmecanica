import { useEffect, useId, useRef, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { S, COLORS } from "../../styles";
import { modoPrueba } from "../../lib/modoPrueba";
import { comprimirImagen, conLimite, LIMITE_FOTO_MS } from "../../lib/imagen";
import { subirArchivoPeritaje } from "../../lib/peritaje";
import { tituloDanio } from "../../lib/checklistPeritaje";
import Modal from "../Modal";

// Daños de carrocería, rápido: "+ Marcar daño" abre la CÁMARA directo.
// Después de cada foto: "¿Qué tiene?" (obligatorio) + "Sacar otra" (guarda y
// vuelve a abrir la cámara) o "Listo". Cada daño se sube por detrás (no hay
// que esperar para sacar el siguiente); si falla, queda marcado para
// reintentar. En la base: peritaje_fotos tipo 'danio', zona vacía, la
// descripción en `nota`.
export default function DaniosCarroceria({ peritajeId, danios, setFotos }) {
  const idCamara = useId();
  const [capturada, setCapturada] = useState(null); // { file, preview }
  const [nota, setNota] = useState("");
  const [faltaNota, setFaltaNota] = useState(false);
  const [pendientes, setPendientes] = useState([]); // subiendo o con error
  const [abierto, setAbierto] = useState(null); // daño ampliado
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState(null);
  const previews = useRef(new Set());

  // Liberar las vistas previas al salir de la pantalla.
  useEffect(() => {
    const set = previews.current;
    return () => set.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  function nuevaPreview(file) {
    const u = URL.createObjectURL(file);
    previews.current.add(u);
    return u;
  }

  function soltarPreview(u) {
    URL.revokeObjectURL(u);
    previews.current.delete(u);
  }

  function alSacarFoto(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCapturada({ file, preview: nuevaPreview(file) });
    setNota("");
    setFaltaNota(false);
  }

  async function subirDanio(p) {
    setPendientes((ps) => ps.map((x) => (x.tmp === p.tmp ? { ...x, estado: "subiendo" } : x)));
    try {
      const blob = await comprimirImagen(p.file);
      const url = await subirArchivoPeritaje(peritajeId, blob, "danio", "jpg", "image/jpeg");
      const { data, error: err } = await conLimite(
        supabase.from("peritaje_fotos").insert({ peritaje_id: peritajeId, tipo: "danio", zona: null, nota: p.nota, url }).select().single(),
        LIMITE_FOTO_MS,
        "La conexión está tardando demasiado."
      );
      if (err) throw err;
      setFotos((fs) => [...fs, data]);
      setPendientes((ps) => ps.filter((x) => x.tmp !== p.tmp));
      soltarPreview(p.preview);
    } catch (err) {
      console.error("No se pudo guardar el daño", err);
      setPendientes((ps) => ps.map((x) => (x.tmp === p.tmp ? { ...x, estado: "error" } : x)));
    }
  }

  // Guarda la foto recién sacada (por detrás) y cierra el cuadro.
  function guardarCapturada() {
    const p = { tmp: crypto.randomUUID(), file: capturada.file, preview: capturada.preview, nota: nota.trim(), estado: "subiendo" };
    setPendientes((ps) => [...ps, p]);
    setCapturada(null);
    subirDanio(p);
  }

  function descartar() {
    soltarPreview(capturada.preview);
    setCapturada(null);
  }

  async function borrar() {
    if (!confirmarBorrar) return setConfirmarBorrar(true);
    setBorrando(true);
    setError(null);
    const { error: err } = await supabase.from("peritaje_fotos").delete().eq("id", abierto.id);
    setBorrando(false);
    if (err) return setError(`No se pudo borrar: ${err.message}`);
    setFotos((fs) => fs.filter((f) => f.id !== abierto.id));
    cerrarAbierto();
  }

  function cerrarAbierto() {
    setAbierto(null);
    setConfirmarBorrar(false);
    setError(null);
  }

  const total = danios.length + pendientes.length;

  return (
    <div style={S.card}>
      <p style={S.sectionTitle}>Daños de carrocería ({total})</p>

      <input id={idCamara} type="file" accept="image/*" capture="environment" onChange={alSacarFoto} style={{ display: "none" }} />

      {total === 0 && <p style={{ ...S.rowMeta, marginBottom: 10 }}>Sin daños marcados.</p>}

      {total > 0 && (
        <div style={S.tiraDanios}>
          {danios.map((d) => (
            <button key={d.id} type="button" style={S.danioTile} onClick={() => setAbierto(d)}>
              <img src={d.url} alt="" style={S.danioTileImg} />
              <span style={S.danioTileTexto}>{tituloDanio(d)}</span>
            </button>
          ))}
          {pendientes.map((p) => (
            <button
              key={p.tmp}
              type="button"
              style={S.danioTile}
              onClick={() => p.estado === "error" && subirDanio(p)}
            >
              <div style={{ position: "relative" }}>
                <img src={p.preview} alt="" style={{ ...S.danioTileImg, opacity: 0.55 }} />
                <span style={{ ...S.danioTileEstado, color: p.estado === "error" ? COLORS.danger : COLORS.text }}>
                  {p.estado === "error" ? "⚠ Reintentar" : "Subiendo..."}
                </span>
              </div>
              <span style={S.danioTileTexto}>{p.nota}</span>
            </button>
          ))}
        </div>
      )}

      <label htmlFor={idCamara} style={{ ...S.btnSecondary, display: "block", textAlign: "center", boxSizing: "border-box", marginTop: 12 }}>
        📷 + Marcar daño
      </label>

      {/* Después de cada foto: qué tiene + Sacar otra / Listo. Tocar afuera no
          descarta la foto (para no perderla de un toque). */}
      {capturada && (
        <Modal title="¿Qué tiene?" onClose={() => {}}>
          <img src={capturada.preview} alt="Foto del daño" style={{ ...S.fotoGrande, cursor: "default", height: 200 }} />
          <div style={S.field}>
            <input
              style={{ ...S.input, borderColor: faltaNota ? COLORS.danger : COLORS.inputBorder }}
              value={nota}
              onChange={(e) => {
                setNota(e.target.value);
                if (e.target.value.trim()) setFaltaNota(false);
              }}
              placeholder="Raspón en puerta del. izq."
              autoFocus
            />
            {faltaNota && <p style={{ color: COLORS.danger, fontSize: 13, margin: "6px 0 0" }}>Escribí qué tiene.</p>}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <label
              htmlFor={idCamara}
              style={{ ...S.btnSecondary, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}
              onClick={(e) => {
                // Sin descripción no se guarda ni se abre la cámara.
                if (!nota.trim() && !modoPrueba()) {
                  e.preventDefault();
                  setFaltaNota(true);
                  return;
                }
                guardarCapturada();
              }}
            >
              📷 Sacar otra
            </label>
            <button
              type="button"
              style={S.btnPrimary}
              onClick={() => (nota.trim() || modoPrueba() ? guardarCapturada() : setFaltaNota(true))}
            >
              Listo
            </button>
          </div>
          <button type="button" style={{ ...S.linkBtn, color: COLORS.danger, marginTop: 14, padding: "8px 0" }} onClick={descartar}>
            Descartar esta foto
          </button>
        </Modal>
      )}

      {abierto && (
        <Modal title="Daño" onClose={() => !borrando && cerrarAbierto()}>
          <img src={abierto.url} alt="Foto del daño" style={{ ...S.fotoGrande, cursor: "default", height: "auto", maxHeight: "55vh", objectFit: "contain" }} />
          <p style={{ ...S.rowSub, whiteSpace: "normal", margin: "0 0 14px", color: COLORS.text }}>{tituloDanio(abierto)}</p>
          {error && <p style={{ color: COLORS.danger, fontSize: 13, marginBottom: 10 }}>{error}</p>}
          <button type="button" style={{ ...S.btnPeligro, marginBottom: 10 }} onClick={borrar} disabled={borrando}>
            {borrando ? "Borrando..." : confirmarBorrar ? "Tocá de nuevo para borrar" : "Borrar daño"}
          </button>
          <button type="button" style={S.btnSecondary} onClick={cerrarAbierto} disabled={borrando}>
            Cerrar
          </button>
        </Modal>
      )}
    </div>
  );
}
