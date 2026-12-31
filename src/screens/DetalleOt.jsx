import { useEffect, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S, COLORS } from "../styles";
import { useNow } from "../lib/useNow";
import { fmtMoney, repuestosCobrados, totalOt } from "../lib/dinero";
import { SELECT_GASTO, SELECT_GASTO_SIN_PLATA } from "../lib/gastos";
import { usePlata } from "../lib/plata";
import Header from "../components/Header";
import Cronometro from "../components/Cronometro";
import BotoneraOt from "../components/BotoneraOt";
import HistorialEventos from "../components/HistorialEventos";
import Checkpoints from "../components/Checkpoints";
import Repuestos from "../components/Repuestos";
import Rentabilidad from "../components/Rentabilidad";
import PullIndicador from "../components/PullIndicador";
import Modal from "../components/Modal";
import OtFormModal from "../components/OtFormModal";
import { usePullToRefresh } from "../lib/usePullToRefresh";
import { tiempoTrabajadoNeto } from "../lib/tiempo";
import { textoEstimado } from "../lib/capacidad";

// Pantalla de UNA orden de trabajo (un trabajo dentro del auto): cronómetro,
// botonera, checkpoints, repuestos. Se llega desde la ficha del auto.
// verPlata: false (ayudante) = no se piden los montos.
const OT_SIN_PLATA = "id, auto_id, titulo, descripcion, estado, created_at, tipo_trabajo_id, horas_estimadas";

function traerOt(otId, verPlata) {
  return supabase
    .from("ordenes_trabajo")
    .select(`${verPlata ? "*" : OT_SIN_PLATA}, ot_eventos(*), checkpoints(*, checkpoint_fotos(*)), gastos(${verPlata ? SELECT_GASTO : SELECT_GASTO_SIN_PLATA}), autos(id, patente, marca, modelo, fecha_egreso)`)
    .eq("id", otId)
    .single();
}

export default function DetalleOt({ otId, onBack, onEliminada }) {
  const verPlata = usePlata();
  const [ot, setOt] = useState(null);
  const [error, setError] = useState(null);
  const [accionError, setAccionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editando, setEditando] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const now = useNow(1000);

  function aplicar({ data, error }) {
    if (error) setError(error.message);
    else {
      setError(null);
      setOt(data);
    }
  }

  useEffect(() => {
    let activo = true;
    traerOt(otId, verPlata).then((res) => { if (activo) aplicar(res); });
    return () => { activo = false; };
  }, [otId, verPlata]);

  // Recarga manual (después de un error a medias, o al tirar para actualizar).
  async function cargar() {
    aplicar(await traerOt(otId, verPlata));
  }

  const pull = usePullToRefresh(cargar);

  async function handleAccion(tipo, nuevoEstado, notaTexto) {
    if (!ot || busy) return;
    setBusy(true);
    setAccionError(null);

    // El evento y el cambio de estado se mandan a la vez: una sola espera.
    const [resEvento, resEstado] = await Promise.all([
      supabase
        .from("ot_eventos")
        .insert({ ot_id: ot.id, tipo, nota: notaTexto || null })
        .select()
        .single(),
      nuevoEstado
        ? supabase.from("ordenes_trabajo").update({ estado: nuevoEstado }).eq("id", ot.id)
        : Promise.resolve({ error: null }),
    ]);
    const { data: evento, error: errEvento } = resEvento;
    const errEstado = resEstado.error;

    if (errEvento || errEstado) {
      setAccionError((errEvento || errEstado).message);
      // Si una de las dos se guardó y la otra no, traer el estado real.
      if (!errEvento || !errEstado) cargar();
      setBusy(false);
      return;
    }

    setOt((prev) => ({
      ...prev,
      estado: nuevoEstado || prev.estado,
      ot_eventos: [...(prev.ot_eventos || []), evento],
    }));
    setBusy(false);
  }

  async function eliminar() {
    setEliminando(true);
    setAccionError(null);
    const { error: err } = await supabase.from("ordenes_trabajo").delete().eq("id", ot.id);
    if (err) {
      setAccionError(err.message);
      setEliminando(false);
      setConfirmarEliminar(false);
      return;
    }
    onEliminada();
  }

  // Solo se puede eliminar un trabajo que no arrancó nunca.
  const sePuedeEliminar = ot && ot.estado === "en_espera" && (ot.ot_eventos || []).length === 0;
  const auto = ot?.autos;
  const estimado = ot ? textoEstimado(ot.horas_estimadas, tiempoTrabajadoNeto(ot.ot_eventos || [], now)) : null;

  return (
    <div style={S.app}>
      <Header
        title={ot ? ot.titulo : "Orden de trabajo"}
        subtitle={auto ? `${auto.patente?.toUpperCase()} · ${auto.marca || ""} ${auto.modelo || ""}` : null}
        onBack={onBack}
      />
      <PullIndicador {...pull} />
      <div style={S.page}>
        {error && <p style={{ color: "#DC2626" }}>Error: {error}</p>}
        {!error && !ot && (
          <div style={S.spinnerWrap}><p style={{ color: "#5F5F5F" }}>Cargando...</p></div>
        )}

        {ot && (
          <>
            <Cronometro ot={ot} now={now} />

            {estimado && (
              <p style={{ ...S.rowSub, textAlign: "center", margin: "-4px 0 12px", fontWeight: 800, color: estimado.pasado ? COLORS.danger : COLORS.textDim }}>
                {estimado.texto}
              </p>
            )}

            {verPlata && <Rentabilidad ot={ot} gastos={ot.gastos || []} now={now} />}

            {accionError && <p style={{ color: "#DC2626", fontSize: 13, marginBottom: 12 }}>{accionError}</p>}

            <div style={{ marginBottom: 20 }}>
              <BotoneraOt ot={ot} onAccion={handleAccion} busy={busy} />
            </div>

            <Checkpoints
              otId={ot.id}
              checkpoints={ot.checkpoints || []}
              onChange={(checkpoints) => setOt((prev) => ({ ...prev, checkpoints }))}
            />

            <Repuestos
              gastos={ot.gastos || []}
              preset={{
                tipo: "asignado",
                auto_id: ot.auto_id,
                ot_id: ot.id,
                patente: ot.autos?.patente,
                ordenes_trabajo: { titulo: ot.titulo },
              }}
              onCambio={cargar}
            />

            <div style={S.card}>
              <div style={S.recoHead}>
                <p style={{ ...S.sectionTitle, marginBottom: 0 }}>Orden de trabajo</p>
                <button style={S.linkBtn} onClick={() => setEditando(true)}>✎ Editar</button>
              </div>
              <p style={S.rowTitle}>{ot.titulo}</p>
              {ot.descripcion && <p style={{ ...S.rowSub, whiteSpace: "normal" }}>{ot.descripcion}</p>}
              {verPlata && (
                <>
                  <p style={S.rowMeta}>Mano de obra: {fmtMoney(ot.mano_obra)}</p>
                  <p style={S.rowMeta}>Repuestos: {fmtMoney(repuestosCobrados(ot.gastos))}</p>
                  <div style={S.totalRow}>
                    <span>Total</span>
                    <span>{fmtMoney(totalOt(ot, ot.gastos))}</span>
                  </div>
                </>
              )}
            </div>

            <div style={S.card}>
              <p style={S.sectionTitle}>Historial</p>
              <HistorialEventos eventos={ot.ot_eventos} />
            </div>

            {sePuedeEliminar && (
              <button style={S.btnPeligro} onClick={() => setConfirmarEliminar(true)}>
                Eliminar este trabajo
              </button>
            )}
          </>
        )}
      </div>

      {editando && (
        <OtFormModal
          ot={ot}
          onClose={() => setEditando(false)}
          onGuardado={(campos) => {
            setOt((prev) => ({ ...prev, ...campos }));
            setEditando(false);
          }}
        />
      )}

      {confirmarEliminar && (
        <Modal title="¿Eliminar este trabajo?" onClose={() => !eliminando && setConfirmarEliminar(false)}>
          <p style={{ ...S.rowSub, whiteSpace: "normal" }}>
            Se va a borrar «{ot.titulo}» con sus checkpoints y fotos (los repuestos cargados quedan en el auto). No se puede deshacer.
          </p>
          <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
            <button style={S.btnSecondary} onClick={() => setConfirmarEliminar(false)} disabled={eliminando}>
              Cancelar
            </button>
            <button style={{ ...S.btnPrimary, background: COLORS.danger }} onClick={eliminar} disabled={eliminando}>
              {eliminando ? "Eliminando..." : "Sí, eliminar"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
