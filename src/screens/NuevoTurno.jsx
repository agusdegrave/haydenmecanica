import { useEffect, useMemo, useRef, useState } from "react";
import { S, COLORS } from "../styles";
import { modoPrueba } from "../lib/modoPrueba";
import Header from "../components/Header";
import HorasInput from "../components/HorasInput";
import MontoInput from "../components/MontoInput";
import { limpiarPatente } from "../lib/formAuto";
import { visitasDePatente } from "../lib/visitas";
import { useNow } from "../lib/useNow";
import { usePlata } from "../lib/plata";
import { SugerenciasCliente, SugerenciasPatente } from "../components/SugerenciasIngreso";
import { BotonDatacar } from "../components/BotonDatacar";
import { useClientesYAutos } from "../lib/useClientesYAutos";
import {
  abrirWhatsappTurno,
  avanzar,
  calcularCapacidad,
  esLaborable,
  fechaInput,
  fmtDiaHora,
  fmtDiaLargo,
  fmtHoraCorta,
  guardarTurno,
  horaDecimal,
  instanteDe,
  sugerenciaParaFecha,
  traerDatosCapacidad,
} from "../lib/capacidad";

const VACIO = { cliente_nombre: "", cliente_telefono: "", patente: "", marca: "", modelo: "", descripcion: "", nota: "" };

// "+ Turno": cliente, teléfono, patente (si ya vino, completa los datos como
// en el ingreso), qué hay que hacerle, horas estimadas y fecha y hora. Sugiere
// el primer turno libre; si el horario está ocupado, avisa y ofrece
// marcarlo como sobreturno.
// fechaInicial: "YYYY-MM-DD" si se abre desde un día del calendario.
export default function NuevoTurno({ onBack, fechaInicial = null }) {
  const now = useNow();
  const verPlata = usePlata();
  const [form, setForm] = useState(VACIO);
  const [horas, setHoras] = useState(null);
  const [monto, setMonto] = useState(null); // mano de obra estimada (opcional)
  const [fecha, setFecha] = useState(fechaInicial); // "YYYY-MM-DD"
  const [hora, setHora] = useState(null); // decimal: 9.5 = 9:30
  const [sobreturno, setSobreturno] = useState(false);
  const [datos, setDatos] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let vivo = true;
    traerDatosCapacidad().then(
      (d) => vivo && setDatos(d),
      (err) => vivo && setError(err.message)
    );
    return () => {
      vivo = false;
    };
  }, []);

  // El cálculo se fija al abrir la pantalla (no se mueve mientras se carga).
  const [ahora] = useState(() => Date.now());
  const cap = useMemo(() => (datos ? calcularCapacidad(datos, ahora) : null), [datos, ahora]);
  const cfg = datos?.cfg;

  // Arranca en el primer turno libre.
  const fechaElegida = fecha ?? (cap ? fechaInput(cap.primerLibre) : null);
  const horaElegida = hora ?? (cap ? (fecha ? horaSugerida(fecha) : horaDecimal(cap.primerLibre)) : null);

  // Patente que ya vino: completa lo vacío con el último ingreso.
  const patente = limpiarPatente(form.patente);
  const autocompletada = useRef(null);
  const [vino, setVino] = useState(null);
  useEffect(() => {
    if (patente.length < 6) return undefined;
    let vivo = true;
    const timer = setTimeout(async () => {
      try {
        const v = await visitasDePatente(patente);
        if (!vivo) return;
        setVino(v.length ? { patente, cantidad: v.length } : null);
        const ultima = v[0];
        if (ultima && autocompletada.current !== patente) {
          autocompletada.current = patente;
          setForm((f) => ({
            ...f,
            marca: f.marca || ultima.marca || "",
            modelo: f.modelo || ultima.modelo || "",
            cliente_nombre: f.cliente_nombre || ultima.cliente_nombre || "",
            cliente_telefono: f.cliente_telefono || ultima.cliente_telefono || "",
          }));
        }
      } catch (err) {
        console.error("No se pudieron buscar visitas anteriores", err);
      }
    }, 400);
    return () => {
      vivo = false;
      clearTimeout(timer);
    };
  }, [patente]);

  const set = (campo) => (e) => setForm((f) => ({ ...f, [campo]: e.target.value }));

  // Sugerencias mientras se escribe (autos que ya vinieron y clientes).
  const { clientes, autos } = useClientesYAutos();
  function usarCliente(c) {
    setForm((f) => ({ ...f, cliente_nombre: c.nombre, cliente_telefono: c.telefono || f.cliente_telefono }));
  }
  function usarAuto(a, conCliente) {
    const u = a.ultimo;
    autocompletada.current = a.patente;
    setForm((f) => ({
      ...f,
      patente: a.patente,
      marca: u.marca || "",
      modelo: u.modelo || "",
      ...(conCliente
        ? {
            cliente_nombre: f.cliente_nombre || u.cliente_nombre || "",
            cliente_telefono: f.cliente_telefono || u.cliente_telefono || "",
          }
        : null),
    }));
  }

  // Hora sugerida para una fecha: la del primer turno libre si cae ese día,
  // si no el arranque del horario.
  function horaSugerida(valor) {
    const sug = sugerenciaParaFecha(valor, cap, cfg);
    return fechaInput(sug) === valor ? horaDecimal(sug) : cfg.hora_inicio;
  }

  function elegirFecha(valor) {
    if (!valor || !cap) return;
    setFecha(valor);
    setHora(horaSugerida(valor));
  }

  function usarPrimerLibre() {
    setFecha(fechaInput(cap.primerLibre));
    setHora(horaDecimal(cap.primerLibre));
    setSobreturno(false);
  }

  const inicio = cap && fechaElegida ? instanteDe(fechaElegida, horaElegida) : null;
  const fueraDeHorario = inicio != null && !esLaborable(inicio, cfg);
  const ocupado = inicio != null && cap.hayTrabajo && inicio < cap.finTrabajo;
  const pasado = inicio != null && inicio < now;
  const terminaria = inicio != null && horas ? avanzar(inicio, horas, cfg) : null;

  // Hora libre: cualquier hora del día, minutos de a 15 (si la sugerencia cae
  // en otro minuto, también se ofrece). Fuera del horario del taller avisa y
  // queda marcado como sobreturno.
  const horaH = horaElegida != null ? Math.floor(horaElegida + 1e-9) : null;
  const horaM = horaElegida != null ? Math.round((horaElegida - horaH) * 60) : null;
  const opcionesMin = [0, 15, 30, 45];
  if (horaM != null && !opcionesMin.includes(horaM)) opcionesMin.push(horaM);
  opcionesMin.sort((a, b) => a - b);
  function elegirHora(h, m) {
    const valor = h + m / 60;
    setHora(valor);
    if (fechaElegida && cfg && !esLaborable(instanteDe(fechaElegida, valor), cfg)) setSobreturno(true);
  }

  async function guardar(e) {
    e.preventDefault();
    if (guardando) return;
    if (!form.cliente_nombre.trim()) return setError("Escribí el nombre del cliente.");
    if (!form.descripcion.trim()) return setError("Escribí qué hay que hacerle.");
    if (!horas && !modoPrueba()) return setError("Cargá las horas estimadas.");
    if (!inicio) return setError("Elegí la fecha y la hora.");
    if (pasado) return setError("Ese horario ya pasó.");
    if ((ocupado || fueraDeHorario) && !sobreturno) {
      return setError("Ese horario está ocupado o fuera del horario: elegí otro o marcalo como sobreturno.");
    }
    setGuardando(true);
    setError(null);
    try {
      const t = await guardarTurno({
        fecha_hora: new Date(inicio).toISOString(),
        cliente_nombre: form.cliente_nombre.trim(),
        cliente_telefono: form.cliente_telefono.trim() || null,
        patente: patente || null,
        marca: form.marca.trim() || null,
        modelo: form.modelo.trim() || null,
        descripcion: form.descripcion.trim(),
        horas_estimadas: horas,
        monto_estimado: monto || null,
        sobreturno,
        nota: form.nota.trim() || null,
      });
      setGuardado(t);
    } catch (err) {
      setError(err.message);
    }
    setGuardando(false);
  }

  if (guardado) {
    const ms = new Date(guardado.fecha_hora).getTime();
    return (
      <div style={S.app}>
        <Header title="Turno guardado" onBack={onBack} />
        <div style={S.page}>
          <div style={{ ...S.card, cursor: "default" }}>
            <p style={{ fontSize: 18, fontWeight: 800, color: COLORS.green, margin: "0 0 8px" }}>✓ Turno guardado</p>
            <p style={{ ...S.rowSub, whiteSpace: "normal" }}>
              {fmtDiaLargo(ms)} a las {fmtHoraCorta(ms)} · {guardado.patente || "sin patente"} · {guardado.cliente_nombre}
              {guardado.sobreturno ? " · Sobreturno" : ""}
            </p>
          </div>
          <button style={{ ...S.btnPrimary, background: COLORS.green, marginBottom: 12 }} onClick={() => abrirWhatsappTurno(guardado)}>
            Confirmar por WhatsApp
          </button>
          <button style={S.btnSecondary} onClick={onBack}>Listo</button>
        </div>
      </div>
    );
  }

  return (
    <div style={S.app}>
      <Header title="Nuevo turno" onBack={onBack} />
      <div style={S.page}>
        {!cap && !error && <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>}
        {cap && (
          <form onSubmit={guardar}>
            <div style={{ ...S.card, cursor: "default" }}>
              <p style={S.sectionTitle}>Cliente y auto</p>
              <div style={S.field}>
                <label style={S.label}>Patente</label>
                <input style={S.input} value={form.patente} onChange={set("patente")} placeholder="AB123CD" autoCapitalize="characters" autoComplete="off" />
                <SugerenciasPatente texto={form.patente} autos={autos} onElegir={(a) => usarAuto(a, true)} />
                <BotonDatacar
                  patente={patente}
                  falta={!form.marca.trim() || !form.modelo.trim()}
                  onDatos={(d) => setForm((f) => ({ ...f, marca: d.marca || f.marca, modelo: [d.modelo, d.anio].filter(Boolean).join(" ") || f.modelo }))}
                />
                {vino?.patente === patente && (
                  <p style={{ ...S.rowMeta, color: COLORS.amber, marginTop: 6 }}>
                    Ya vino al taller ({vino.cantidad} {vino.cantidad === 1 ? "visita" : "visitas"}): completamos los datos.
                  </p>
                )}
              </div>
              <div style={S.field}>
                <label style={S.label}>Cliente *</label>
                <input style={S.input} value={form.cliente_nombre} onChange={set("cliente_nombre")} placeholder="Nombre y apellido" autoComplete="off" />
                <SugerenciasCliente
                  texto={form.cliente_nombre}
                  clientes={clientes}
                  patenteActual={patente}
                  onElegirCliente={usarCliente}
                  onElegirAuto={(a) => usarAuto(a, false)}
                />
              </div>
              <div style={S.field}>
                <label style={S.label}>Teléfono</label>
                <input style={S.input} value={form.cliente_telefono} onChange={set("cliente_telefono")} placeholder="11 2345 6789" inputMode="tel" />
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
                  <label style={S.label}>Marca</label>
                  <input style={S.input} value={form.marca} onChange={set("marca")} placeholder="Ford" />
                </div>
                <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
                  <label style={S.label}>Modelo</label>
                  <input style={S.input} value={form.modelo} onChange={set("modelo")} placeholder="Ka" />
                </div>
              </div>
            </div>

            <div style={{ ...S.card, cursor: "default" }}>
              <p style={S.sectionTitle}>Trabajo</p>
              <div style={S.field}>
                <label style={S.label}>Qué hay que hacerle *</label>
                <input style={S.input} value={form.descripcion} onChange={set("descripcion")} placeholder="Service completo" />
              </div>
              <HorasInput value={horas} onChange={setHoras} obligatorio />
              {verPlata && (
                <div style={{ ...S.field, marginTop: 12 }}>
                  <label style={S.label}>Mano de obra estimada (opcional)</label>
                  <MontoInput value={monto} onChange={setMonto} placeholder="Monto" />
                </div>
              )}
            </div>

            <div style={{ ...S.card, cursor: "default" }}>
              <p style={S.sectionTitle}>Fecha y hora</p>
              <div style={{ ...S.aviso, marginBottom: 12 }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  Primer turno libre: <b>{fmtDiaHora(cap.primerLibre)}</b>
                  {horas ? ` · terminaría ${fmtDiaHora(avanzar(cap.primerLibre, horas, cfg))}` : ""}
                </span>
                <button type="button" style={S.btnChico} onClick={usarPrimerLibre}>Usar</button>
              </div>
              <div style={{ display: "flex", gap: 10 }}>
                <div style={{ ...S.field, flex: 1.4, minWidth: 0 }}>
                  <label style={S.label}>Fecha</label>
                  <input style={S.inputFecha} type="date" value={fechaElegida} min={fechaInput(now)} onChange={(e) => elegirFecha(e.target.value)} />
                </div>
                <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
                  <label style={S.label}>Hora</label>
                  <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                    <select
                      style={{ ...S.select, flex: 1, minWidth: 0, paddingLeft: 8, paddingRight: 4 }}
                      value={horaH ?? ""}
                      onChange={(e) => elegirHora(Number(e.target.value), horaM ?? 0)}
                      aria-label="Hora"
                    >
                      {Array.from({ length: 24 }, (_, h) => (
                        <option key={h} value={h}>{h}</option>
                      ))}
                    </select>
                    <span style={{ fontWeight: 800 }}>:</span>
                    <select
                      style={{ ...S.select, flex: 1, minWidth: 0, paddingLeft: 8, paddingRight: 4 }}
                      value={horaM ?? ""}
                      onChange={(e) => elegirHora(horaH ?? cfg.hora_inicio, Number(e.target.value))}
                      aria-label="Minutos"
                    >
                      {opcionesMin.map((m) => (
                        <option key={m} value={m}>{String(m).padStart(2, "0")}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {terminaria && !ocupado && !fueraDeHorario && (
                <p style={{ ...S.rowMeta, marginBottom: 10 }}>Con {String(horas).replace(".", ",")} h terminaría el {fmtDiaHora(terminaria)}.</p>
              )}

              {(ocupado || fueraDeHorario) && (
                <div style={{ ...S.aviso, borderColor: COLORS.amber, marginBottom: 10 }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    ⚠ {fueraDeHorario ? "Ese horario está fuera del horario del taller." : `Ese horario está ocupado (hay trabajo hasta ${fmtDiaHora(cap.finTrabajo)}).`}
                  </span>
                </div>
              )}
              {(ocupado || fueraDeHorario || sobreturno) && (
                <button
                  type="button"
                  style={{ ...S.opcion(sobreturno, COLORS.amber), width: "100%", marginBottom: 4 }}
                  onClick={() => setSobreturno((v) => !v)}
                >
                  {sobreturno ? "✓ Sobreturno (no corre a los demás)" : "Marcar como sobreturno"}
                </button>
              )}
            </div>

            <div style={S.field}>
              <label style={S.label}>Nota (opcional)</label>
              <input style={S.input} value={form.nota} onChange={set("nota")} />
            </div>

            {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}
            <button style={S.btnPrimary} type="submit" disabled={guardando}>
              {guardando ? "Guardando..." : "Guardar turno"}
            </button>
          </form>
        )}
        {error && !cap && <p style={{ color: COLORS.danger }}>Error: {error}</p>}
      </div>
    </div>
  );
}
