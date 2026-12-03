import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { conLimite, LIMITE_FOTO_MS } from "../lib/imagen";
import { guardarFotoAuto } from "../lib/fotoAuto";
import { camposAuto, formDesdeAuto } from "../lib/formAuto";
import Header from "../components/Header";
import FormAuto from "../components/FormAuto";

// "Editar datos" del auto: todos los campos del auto y del titular, y la foto.
export default function EditarAuto({ autoId, onCancel, onGuardado }) {
  const [form, setForm] = useState(null);
  const [errorCarga, setErrorCarga] = useState(null);
  const [paso, setPaso] = useState(null); // "datos" | "foto" | null
  const enCurso = useRef(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let activo = true;
    supabase
      .from("autos")
      .select("*")
      .eq("id", autoId)
      .single()
      .then(({ data, error: err }) => {
        if (!activo) return;
        if (err) setErrorCarga(err.message);
        else setForm(formDesdeAuto(data));
      });
    return () => { activo = false; };
  }, [autoId]);

  async function guardar(e) {
    e.preventDefault();
    // Un solo guardado a la vez (un doble toque no dispara dos).
    if (enCurso.current) return;
    if (!form.patente.trim()) {
      setError("La patente es obligatoria.");
      return;
    }
    enCurso.current = true;
    setPaso("datos");
    setError(null);

    // 1) Primero los datos: quedan guardados aunque la foto falle.
    let err;
    try {
      ({ error: err } = await conLimite(
        supabase.from("autos").update(camposAuto(form)).eq("id", autoId),
        LIMITE_FOTO_MS,
        "No se pudo guardar: la conexión está tardando demasiado. Probá de nuevo."
      ));
    } catch (e2) {
      err = e2;
    }
    if (err) {
      setError(err.message);
      setPaso(null);
      enCurso.current = false;
      return;
    }

    // 2) Después la foto nueva, si hay. Con límite de tiempo en cada paso.
    if (form.fotoArchivo) {
      setPaso("foto");
      try {
        const foto_url = await guardarFotoAuto(autoId, form);
        setForm((f) => ({ ...f, foto_url, fotoArchivo: null, fotoComprimida: null }));
      } catch (e3) {
        console.error("No se pudo subir la foto del auto", e3);
        setError("Los datos se guardaron, pero no se pudo subir la foto. Tocá «Guardar cambios» para reintentar.");
        setPaso(null);
        enCurso.current = false;
        return;
      }
    }

    onGuardado();
  }

  return (
    <div style={S.app}>
      <Header title="Editar datos" subtitle={form?.patente || null} onBack={onCancel} />
      <div style={S.page}>
        {errorCarga && <p style={{ color: "#EF4444" }}>Error: {errorCarga}</p>}
        {!errorCarga && !form && (
          <div style={S.spinnerWrap}><p style={{ color: "#A3A3A3" }}>Cargando...</p></div>
        )}

        {form && (
          <form onSubmit={guardar}>
            <FormAuto form={form} setForm={setForm} />

            {error && <p style={{ color: "#EF4444", fontSize: 14, marginBottom: 12 }}>{error}</p>}

            <button style={S.btnPrimary} type="submit" disabled={paso !== null}>
              {paso === "foto" ? "Subiendo foto..." : paso === "datos" ? "Guardando datos..." : "Guardar cambios"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
