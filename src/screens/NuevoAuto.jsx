import { useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S, COLORS } from "../styles";
import { fmtMoney, totalOt } from "../lib/dinero";
import { guardarFotoAuto } from "../lib/fotoAuto";
import { conLimite, LIMITE_FOTO_MS } from "../lib/imagen";
import { AUTO_VACIO, camposAuto } from "../lib/formAuto";
import Header from "../components/Header";
import { FormCliente, FormVehiculo } from "../components/FormAuto";
import MontoInput from "../components/MontoInput";
import SelectorCatalogo from "../components/SelectorCatalogo";

const TRABAJO_VACIO = { titulo: "", tipo_trabajo_id: null, mano_obra: null, repuestos_cobrados: null };

function trabajoVacio(t) {
  return !t.titulo.trim() && t.mano_obra == null && t.repuestos_cobrados == null;
}

export default function NuevoAuto({ onCancel, onCreado }) {
  const [form, setForm] = useState(AUTO_VACIO);
  const [trabajos, setTrabajos] = useState([TRABAJO_VACIO]);
  const [paso, setPaso] = useState(null); // "auto" | "foto" | null
  const enCurso = useRef(false);
  const autoIdRef = useRef(null);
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
    // Un solo guardado a la vez: un doble toque no carga el auto repetido.
    if (enCurso.current) return;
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
    const sinTipo = trabajos.findIndex((t) => !trabajoVacio(t) && !t.tipo_trabajo_id);
    if (sinTipo >= 0) {
      setError(`Falta el tipo del trabajo ${sinTipo + 1}.`);
      return;
    }
    if (cargados.length === 0) {
      setError("Cargá al menos un trabajo con su título.");
      return;
    }
    // Foto del frente obligatoria: es la de la card y la "frente" del peritaje.
    if (!form.fotoArchivo) {
      setError("Falta la foto del frente del auto.");
      return;
    }
    enCurso.current = true;
    setPaso("auto");
    setError(null);

    // El id se genera una sola vez por pantalla: sirve para la carpeta de la
    // foto y hace que reintentar no duplique el auto (si el primer intento sí
    // llegó a la base, el segundo choca con el mismo id y se sigue de largo).
    if (!autoIdRef.current) autoIdRef.current = crypto.randomUUID();
    const autoId = autoIdRef.current;

    // 1) Primero el auto (sin foto): lo importante queda guardado sí o sí.
    let errAuto;
    try {
      ({ error: errAuto } = await conLimite(
        supabase.from("autos").insert({ id: autoId, ...camposAuto(form) }),
        LIMITE_FOTO_MS,
        "No se pudo guardar: la conexión está tardando demasiado. Probá de nuevo."
      ));
    } catch (err) {
      errAuto = err;
    }
    const yaEstaba = errAuto?.code === "23505"; // el intento anterior sí se guardó

    if (errAuto && !yaEstaba) {
      setError(errAuto.message);
      setPaso(null);
      enCurso.current = false;
      return;
    }

    // 2) Sus trabajos, todos en un solo insert. created_at separado 1 ms entre
    // cada uno para que la ficha los muestre en el orden en que se cargaron.
    const avisos = [];
    const t0 = Date.now();
    let errOt;
    try {
      ({ error: errOt } = await conLimite(
        supabase.from("ordenes_trabajo").insert(
          cargados.map((t, i) => ({
            auto_id: autoId,
            titulo: t.titulo.trim(),
            tipo_trabajo_id: t.tipo_trabajo_id,
            descripcion: "",
            mano_obra: t.mano_obra,
            repuestos_cobrados: t.repuestos_cobrados,
            estado: "en_espera",
            created_at: new Date(t0 + i).toISOString(),
          }))
        ),
        LIMITE_FOTO_MS,
        "tardó demasiado"
      ));
    } catch (err) {
      errOt = err;
    }
    if (errOt) {
      // El auto ya quedó guardado: los trabajos se agregan desde la ficha
      // (así no se duplica el auto al reintentar).
      console.error("No se pudieron guardar las órdenes de trabajo", errOt);
      avisos.push("Puede que no se hayan guardado los trabajos: revisá la lista y agregá los que falten.");
    }

    // 3) Recién ahora la foto. Si falla o tarda demasiado, el auto queda igual.
    if (form.fotoArchivo) {
      setPaso("foto");
      try {
        await guardarFotoAuto(autoId, form);
      } catch (err) {
        console.error("No se pudo subir la foto del auto", err);
        avisos.push("No se pudo subir la foto, reintentá desde Editar datos.");
      }
    }

    onCreado(autoId, avisos.join(" ") || null);
  }

  return (
    <div style={S.app}>
      <Header title="Ingresar auto" onBack={onCancel} />
      <div style={S.page}>
        <form onSubmit={guardar}>
          <FormCliente form={form} setForm={setForm} titulo="1 · Cliente" />

          <p style={S.sectionTitle}>2 · Trabajos que pide</p>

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

              <SelectorCatalogo
                catalogo="tipos_trabajo"
                label="Tipo de trabajo *"
                value={t.tipo_trabajo_id}
                onChange={(id) => setTrabajo(i, "tipo_trabajo_id", id)}
                textoNuevo="+ Nuevo tipo"
                placeholderNuevo="Ej: Caja automática"
                vacioLabel="Elegir tipo..."
              />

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

          <div style={{ ...S.totalRow, marginBottom: 24 }}>
            <span>Total general</span>
            <span>{fmtMoney(totalGeneral)}</span>
          </div>

          <FormVehiculo form={form} setForm={setForm} titulo="3 · Datos del auto" fotoObligatoria />

          {error && <p style={{ color: "#EF4444", fontSize: 14, marginBottom: 12 }}>{error}</p>}

          <button style={S.btnPrimary} type="submit" disabled={paso !== null}>
            {paso === "foto" ? "Subiendo foto..." : paso === "auto" ? "Guardando auto..." : "Guardar"}
          </button>
        </form>
      </div>
    </div>
  );
}
