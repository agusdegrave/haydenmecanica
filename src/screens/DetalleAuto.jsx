import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S } from "../styles";
import { useNow } from "../lib/useNow";
import { fmtMoney } from "../lib/dinero";
import Header from "../components/Header";
import Cronometro from "../components/Cronometro";
import BotoneraOt from "../components/BotoneraOt";
import HistorialEventos from "../components/HistorialEventos";
import Checkpoints from "../components/Checkpoints";
import Repuestos from "../components/Repuestos";
import Rentabilidad from "../components/Rentabilidad";
import Recomendaciones from "../components/Recomendaciones";
import CompartirCliente from "../components/CompartirCliente";

const ORIGEN_LABEL = { particular: "Particular", titus: "Titus" };

export default function DetalleAuto({ autoId, onBack }) {
  const [auto, setAuto] = useState(null);
  const [error, setError] = useState(null);
  const [accionError, setAccionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const now = useNow(1000);

  useEffect(() => {
    let activo = true;
    async function cargar() {
      const { data, error } = await supabase
        .from("autos")
        .select(
          "*, ordenes_trabajo(*, ot_eventos(*), checkpoints(*, checkpoint_fotos(*)), repuestos(*)), recomendaciones(*)"
        )
        .eq("id", autoId)
        .single();
      if (!activo) return;
      if (error) setError(error.message);
      else setAuto(data);
    }
    cargar();
    return () => { activo = false; };
  }, [autoId]);

  const ot = auto?.ordenes_trabajo
    ? [...auto.ordenes_trabajo].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0]
    : null;

  async function handleAccion(tipo, nuevoEstado, notaTexto) {
    if (!ot || busy) return;
    setBusy(true);
    setAccionError(null);

    const { data: evento, error: errEvento } = await supabase
      .from("ot_eventos")
      .insert({ ot_id: ot.id, tipo, nota: notaTexto || null })
      .select()
      .single();

    if (errEvento) {
      setAccionError(errEvento.message);
      setBusy(false);
      return;
    }

    let estadoFinal = ot.estado;
    if (nuevoEstado) {
      const { error: errEstado } = await supabase
        .from("ordenes_trabajo")
        .update({ estado: nuevoEstado })
        .eq("id", ot.id);
      if (errEstado) {
        setAccionError(errEstado.message);
        setBusy(false);
        return;
      }
      estadoFinal = nuevoEstado;
    }

    setAuto((prev) => ({
      ...prev,
      ordenes_trabajo: prev.ordenes_trabajo.map((o) =>
        o.id === ot.id
          ? { ...o, estado: estadoFinal, ot_eventos: [...(o.ot_eventos || []), evento] }
          : o
      ),
    }));

    setBusy(false);
  }

  function handleCheckpointsChange(nuevosCheckpoints) {
    setAuto((prev) => ({
      ...prev,
      ordenes_trabajo: prev.ordenes_trabajo.map((o) =>
        o.id === ot.id ? { ...o, checkpoints: nuevosCheckpoints } : o
      ),
    }));
  }

  function handleRepuestosChange(nuevosRepuestos) {
    setAuto((prev) => ({
      ...prev,
      ordenes_trabajo: prev.ordenes_trabajo.map((o) =>
        o.id === ot.id ? { ...o, repuestos: nuevosRepuestos } : o
      ),
    }));
  }

  function handleRecomendacionesChange(nuevasRecomendaciones) {
    setAuto((prev) => ({ ...prev, recomendaciones: nuevasRecomendaciones }));
  }

  return (
    <div style={S.app}>
      <Header title={auto ? `${auto.marca} ${auto.modelo}` : "Detalle"} subtitle={auto?.patente} onBack={onBack} />
      <div style={S.page}>
        {error && <p style={{ color: "#EF4444" }}>Error: {error}</p>}
        {!error && !auto && (
          <div style={S.spinnerWrap}><p style={{ color: "#A3A3A3" }}>Cargando...</p></div>
        )}

        {auto && ot && (
          <>
            <p style={S.sectionTitle}>{ot.titulo}</p>
            <CompartirCliente token={ot.token_publico} auto={auto} />
            <Cronometro ot={ot} now={now} />

            <Rentabilidad ot={ot} repuestos={ot.repuestos || []} now={now} />

            {accionError && <p style={{ color: "#EF4444", fontSize: 13, marginBottom: 12 }}>{accionError}</p>}

            <div style={{ marginBottom: 20 }}>
              <BotoneraOt ot={ot} onAccion={handleAccion} busy={busy} />
            </div>

            <Recomendaciones
              autoId={auto.id}
              recomendaciones={auto.recomendaciones || []}
              onChange={handleRecomendacionesChange}
            />

            <Checkpoints
              otId={ot.id}
              checkpoints={ot.checkpoints || []}
              onChange={handleCheckpointsChange}
            />

            <Repuestos
              otId={ot.id}
              repuestos={ot.repuestos || []}
              onChange={handleRepuestosChange}
            />

            <div style={S.card}>
              <p style={S.sectionTitle}>Auto</p>
              <p style={S.rowTitle}>{auto.patente} · {auto.marca} {auto.modelo} {auto.anio || ""}</p>
              <p style={S.rowSub}>Km de ingreso: {auto.km_ingreso ?? "-"}</p>
              <p style={S.rowSub}>Origen: {ORIGEN_LABEL[auto.origen] || auto.origen}</p>
              {auto.notas_ingreso && <p style={S.rowMeta}>Notas: {auto.notas_ingreso}</p>}
            </div>

            <div style={S.card}>
              <p style={S.sectionTitle}>Cliente</p>
              <p style={S.rowTitle}>{auto.cliente_nombre || "-"}</p>
              <p style={S.rowSub}>{auto.cliente_telefono || "-"}</p>
            </div>

            <div style={S.card}>
              <p style={S.sectionTitle}>Orden de trabajo</p>
              {ot.descripcion && <p style={S.rowSub}>{ot.descripcion}</p>}
              <p style={S.rowMeta}>Presupuesto: {fmtMoney(ot.presupuesto)}</p>
            </div>

            <div style={S.card}>
              <p style={S.sectionTitle}>Historial</p>
              <HistorialEventos eventos={ot.ot_eventos} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
