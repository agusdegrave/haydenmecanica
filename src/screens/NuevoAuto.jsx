import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S, COLORS } from "../styles";
import { fmtMoney, totalOt } from "../lib/dinero";
import { comprimirImagen } from "../lib/imagen";
import { subirFotoAuto } from "../lib/fotoAuto";
import { AUTO_VACIO, camposAuto } from "../lib/formAuto";
import Header from "../components/Header";
import FormAuto from "../components/FormAuto";
import MontoInput from "../components/MontoInput";

const TRABAJO_VACIO = { titulo: "", mano_obra: null, repuestos_cobrados: null };

function trabajoVacio(t) {
  return !t.titulo.trim() && t.mano_obra == null && t.repuestos_cobrados == null;
}

export default function NuevoAuto({ onCancel, onCreado }) {
  const [form, setForm] = useState(AUTO_VACIO);
  const [trabajos, setTrabajos] = useState([TRABAJO_VACIO]);
  const [guardando, setGuardando] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [error, setError] = useState(null);

  function setTrabajo(i, campo, valor) {
    setTrabajos((ts) => ts.map((t, j) => (j === i ? { ...t, [campo]: valor } : t)));
  }

  function agregarTrabajo() {
    setTrabajos((ts) => [...ts, TRABAJO_VACIO]);
  }

  function quitarTrabajo(i) {
    setTrabajos((ts) => ts.filter((_, j) => j !== i));
  }

  const totalGeneral = trabajos.reduce((acc, t) => acc + (totalOt(t) ?? 0), 0);

  async function guardar(e) {
    e.preventDefault();
    if (!form.patente.trim()) {
      setError("La patente es obligatoria.");
      return;
    }
    // Las filas que quedaron totalmente vacías se ignoran.
    const cargados = trabajos.filter((t) => !trabajoVacio(t));
    const sinTitulo = trabajos.findIndex((t) => !trabajoVacio(t) && !t.titulo.trim());
    if (sinTitulo >= 0) {
      setError(`Falta el título del trabajo ${sinTitulo + 1}.`);
      return;
    }
    if (cargados.length === 0) {
      setError("Cargá al menos un trabajo con su título.");
      return;
    }
    setGuardando(true);
    setError(null);

    // El id se genera acá: sirve para la carpeta de la foto y evita pedirle
    // a la base que devuelva la fila recién creada.
    const autoId = crypto.randomUUID();

    let foto_url = null;
    if (form.fotoArchivo) {
      setSubiendoFoto(true);
      try {
        const blob = await (form.fotoComprimida || comprimirImagen(form.fotoArchivo));
        foto_url = await subirFotoAuto(autoId, blob);
      } catch (err) {
        console.error("No se pudo subir la foto del auto", err);
        setSubiendoFoto(false);
        setGuardando(false);
        setError("No se pudo subir la foto. Probá de nuevo, o tocá «Quitar» y guardá sin foto (se puede agregar después).");
        return;
      }
      setSubiendoFoto(false);
    }

    const { error: errAuto } = await supabase
      .from("autos")
      .insert({ id: autoId, ...camposAuto(form), foto_url });

    if (errAuto) {
      setError(errAuto.message);
      setGuardando(false);
      return;
    }

    // Todas las OTs en un solo insert. created_at separado 1 ms entre cada una
    // para que la ficha las muestre en el mismo orden en que se cargaron.
    const t0 = Date.now();
    const { error: errOt } = await supabase.from("ordenes_trabajo").insert(
      cargados.map((t, i) => ({
        auto_id: autoId,
        titulo: t.titulo.trim(),
        descripcion: "",
        mano_obra: t.mano_obra,
        repuestos_cobrados: t.repuestos_cobrados,
        estado: "en_espera",
        created_at: new Date(t0 + i).toISOString(),
      }))
    );

    if (errOt) {
      // El auto ya quedó guardado: se va a su ficha y desde ahí se agregan
      // los trabajos (así no se duplica el auto al reintentar).
      console.error("No se pudieron guardar las órdenes de trabajo", errOt);
      setGuardando(false);
      onCreado(autoId);
      return;
    }

    setGuardando(false);
    onCreado(autoId);
  }

  return (
    <div style={S.app}>
      <Header title="Ingresar auto" onBack={onCancel} />
      <div style={S.page}>
        <form onSubmit={guardar}>
          <FormAuto form={form} setForm={setForm} />

          <p style={S.sectionTitle}>Trabajos a realizar</p>

          {trabajos.map((t, i) => (
            <div key={i} style={{ ...S.card, cursor: "default", padding: 14 }}>
              <div style={{ ...S.recoHead, marginBottom: 10 }}>
                <span style={{ ...S.rowSub, margin: 0, fontWeight: 700 }}>Trabajo {i + 1}</span>
                {trabajos.length > 1 && (
                  <button type="button" style={{ ...S.linkBtn, color: COLORS.danger }} onClick={() => quitarTrabajo(i)}>
                    ✕ Quitar
                  </button>
                )}
              </div>

              <div style={S.field}>
                <label style={S.label}>Título{i === 0 ? " *" : ""}</label>
                <input
                  style={S.input}
                  value={t.titulo}
                  onChange={(e) => setTrabajo(i, "titulo", e.target.value)}
                  placeholder={i === 0 ? "Cambio de enfriador de aceite" : "Service"}
                />
              </div>

              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ ...S.field, flex: 1, minWidth: 0, marginBottom: 0 }}>
                  <label style={S.label}>Mano de obra</label>
                  <MontoInput value={t.mano_obra} onChange={(n) => setTrabajo(i, "mano_obra", n)} placeholder="150.000" />
                </div>
                <div style={{ ...S.field, flex: 1, minWidth: 0, marginBottom: 0 }}>
                  <label style={S.label}>Repuestos</label>
                  <MontoInput value={t.repuestos_cobrados} onChange={(n) => setTrabajo(i, "repuestos_cobrados", n)} placeholder="80.000" />
                </div>
              </div>
            </div>
          ))}

          <button type="button" style={{ ...S.btnSecondary, marginBottom: 12 }} onClick={agregarTrabajo}>
            + Agregar otro trabajo
          </button>

          <div style={{ ...S.totalRow, marginBottom: 16 }}>
            <span>Total general</span>
            <span>{fmtMoney(totalGeneral)}</span>
          </div>

          {error && <p style={{ color: "#EF4444", fontSize: 14, marginBottom: 12 }}>{error}</p>}

          <button style={S.btnPrimary} type="submit" disabled={guardando}>
            {subiendoFoto ? "Subiendo foto..." : guardando ? "Guardando..." : "Guardar"}
          </button>
        </form>
      </div>
    </div>
  );
}
