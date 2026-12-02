import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { comprimirImagen } from "../lib/imagen";
import { subirFotoAuto } from "../lib/fotoAuto";
import { camposAuto, formDesdeAuto } from "../lib/formAuto";
import Header from "../components/Header";
import FormAuto from "../components/FormAuto";

// "Editar datos" del auto: todos los campos del auto y del titular, y la foto.
export default function EditarAuto({ autoId, onCancel, onGuardado }) {
  const [form, setForm] = useState(null);
  const [errorCarga, setErrorCarga] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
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
    if (!form.patente.trim()) {
      setError("La patente es obligatoria.");
      return;
    }
    setGuardando(true);
    setError(null);

    const cambios = camposAuto(form);

    if (form.fotoArchivo) {
      setSubiendoFoto(true);
      try {
        const blob = await (form.fotoComprimida || comprimirImagen(form.fotoArchivo));
        cambios.foto_url = await subirFotoAuto(autoId, blob);
      } catch (err) {
        console.error("No se pudo subir la foto del auto", err);
        setSubiendoFoto(false);
        setGuardando(false);
        setError("No se pudo subir la foto. Probá de nuevo, o tocá «Quitar» para guardar el resto sin cambiar la foto.");
        return;
      }
      setSubiendoFoto(false);
    }

    const { error: err } = await supabase.from("autos").update(cambios).eq("id", autoId);
    setGuardando(false);
    if (err) {
      setError(err.message);
      return;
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

            <button style={S.btnPrimary} type="submit" disabled={guardando}>
              {subiendoFoto ? "Subiendo foto..." : guardando ? "Guardando..." : "Guardar cambios"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
