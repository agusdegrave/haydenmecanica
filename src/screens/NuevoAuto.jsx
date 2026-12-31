import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S, COLORS } from "../styles";
import { modoPrueba } from "../lib/modoPrueba";
import { fmtMoney } from "../lib/dinero";
import { guardarFotoAuto } from "../lib/fotoAuto";
import { conLimite, LIMITE_FOTO_MS } from "../lib/imagen";
import { AUTO_VACIO, camposAuto, limpiarPatente } from "../lib/formAuto";
import { kmMaximo, visitasDePatente } from "../lib/visitas";
import Header from "../components/Header";
import { FormCliente, FormVehiculo } from "../components/FormAuto";
import MontoInput from "../components/MontoInput";
import SelectorCatalogo from "../components/SelectorCatalogo";
import HorasInput from "../components/HorasInput";
import { cambiarEstadoTurno } from "../lib/capacidad";
import { useDireccion } from "../lib/perfil";
import { usePlata } from "../lib/plata";
import { SugerenciasCliente, SugerenciasPatente } from "../components/SugerenciasIngreso";
import { BotonDatacar } from "../components/BotonDatacar";
import { useClientesYAutos } from "../lib/useClientesYAutos";
import { CampoSintomas, ElegirClaseTrabajo } from "../components/ClaseTrabajo";
import { camposDiagnostico } from "../lib/diagnostico";

// diagnostico: en vez de un trabajo, solo los síntomas (sin precio ni horas).
const TRABAJO_VACIO = { diagnostico: false, sintomas: "", titulo: "", tipo_trabajo_id: null, mano_obra: null, horas_estimadas: null };

// (Fuera del componente: el lint no distingue que solo se usa al guardar.)
const ahoraMs = () => Date.now();

function trabajoVacio(t) {
  if (t.diagnostico) return false;
  return !t.titulo.trim() && t.mano_obra == null && !t.tipo_trabajo_id && t.horas_estimadas == null;
}

// turno: si se ingresa desde un turno (etapa 12), viene todo precargado y al
// guardar el turno queda "ingresado" y vinculado al auto.
export default function NuevoAuto({ onCancel, onCreado, onAbrirAuto, turno = null }) {
  const [form, setForm] = useState(() =>
    turno
      ? {
          ...AUTO_VACIO,
          patente: turno.patente || "",
          marca: turno.marca || "",
          modelo: turno.modelo || "",
          cliente_nombre: turno.cliente_nombre || "",
          cliente_telefono: turno.cliente_telefono || "",
          notas_ingreso: turno.nota || "",
        }
      : AUTO_VACIO
  );
  const [trabajos, setTrabajos] = useState(() =>
    turno ? [{ ...TRABAJO_VACIO, titulo: turno.descripcion || "", horas_estimadas: turno.horas_estimadas ?? null }] : [TRABAJO_VACIO]
  );
  const [paso, setPaso] = useState(null); // "auto" | "foto" | null
  const enCurso = useRef(false);
  const autoIdRef = useRef(null);
  const [error, setError] = useState(null);

  // Autos que vuelven: al escribir la patente se buscan los ingresos
  // anteriores. Si hay, se avisa y se completan los datos vacíos con los del
  // último ingreso (editables). Los km no pueden ser menores a los de antes.
  const [busqueda, setBusqueda] = useState({ patente: null, visitas: null });
  const autocompletada = useRef(null);
  const patenteActual = limpiarPatente(form.patente);
  const visitas = busqueda.patente === patenteActual ? busqueda.visitas : null;
  const kmAnterior = kmMaximo(visitas);
  const kmMenor = kmAnterior != null && form.km_ingreso !== "" && Number(form.km_ingreso) < kmAnterior;
  // La patente es el auto: si ya está en el taller no se carga otra vez, se
  // le agrega el trabajo a ese ingreso.
  const yaEnTaller = visitas?.find((v) => !v.fecha_egreso) || null;
  // Dirección (Matías y Agustín) puede guardar sin foto y con menos km que la
  // visita anterior (cuando el km viejo estaba mal cargado).
  const direccion = useDireccion();
  const verPlata = usePlata(); // el ayudante carga los trabajos sin precio
  const [kmConfirmado, setKmConfirmado] = useState(false);

  useEffect(() => {
    if (patenteActual.length < 6) return undefined;
    let vivo = true;
    const timer = setTimeout(async () => {
      try {
        const v = await visitasDePatente(patenteActual);
        if (!vivo) return;
        setBusqueda({ patente: patenteActual, visitas: v });
        const ultima = v[0];
        if (ultima && autocompletada.current !== patenteActual) {
          autocompletada.current = patenteActual;
          setForm((f) => ({
            ...f,
            marca: f.marca || ultima.marca || "",
            modelo: f.modelo || ultima.modelo || "",
            anio: f.anio || (ultima.anio != null ? String(ultima.anio) : ""),
            color: f.color || ultima.color || "",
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
  }, [patenteActual]);

  // Sugerencias mientras se escribe: clientes que ya tenemos y autos que ya
  // vinieron. Elegir uno completa los datos (se pueden corregir).
  const { clientes, autos } = useClientesYAutos();

  function usarCliente(c) {
    setForm((f) => ({ ...f, cliente_nombre: c.nombre, cliente_telefono: c.telefono || f.cliente_telefono }));
  }

  // conCliente: el auto se eligió por la patente → trae también a su dueño.
  function usarAuto(a, conCliente) {
    const u = a.ultimo;
    autocompletada.current = a.patente;
    setForm((f) => ({
      ...f,
      patente: a.patente,
      marca: u.marca || "",
      modelo: u.modelo || "",
      anio: u.anio != null ? String(u.anio) : "",
      color: u.color || "",
      ...(conCliente
        ? {
            cliente_nombre: f.cliente_nombre || u.cliente_nombre || "",
            cliente_telefono: f.cliente_telefono || u.cliente_telefono || "",
          }
        : null),
    }));
  }

  function setTrabajo(i, campo, valor) {
    setTrabajos((ts) => ts.map((t, j) => (j === i ? { ...t, [campo]: valor } : t)));
  }

  function agregarTrabajo() {
    setTrabajos((ts) => [...ts, TRABAJO_VACIO]);
  }

  function quitarTrabajo(i) {
    setTrabajos((ts) => ts.filter((_, j) => j !== i));
  }

  const totalGeneral = trabajos.reduce((acc, t) => acc + Number(t.mano_obra || 0), 0);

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
    const sinSintomas = trabajos.findIndex((t) => t.diagnostico && !t.sintomas.trim());
    if (sinSintomas >= 0) {
      setError(`Faltan los síntomas del diagnóstico (trabajo ${sinSintomas + 1}).`);
      return;
    }
    const sinTitulo = trabajos.findIndex((t) => !t.diagnostico && !trabajoVacio(t) && !t.titulo.trim());
    if (sinTitulo >= 0) {
      setError(`Falta el título del trabajo ${sinTitulo + 1}.`);
      return;
    }
    // Modo prueba (solo administradores): tipo, horas y foto no son obligatorios.
    const prueba = modoPrueba();
    const sinTipo = trabajos.findIndex((t) => !t.diagnostico && !trabajoVacio(t) && !t.tipo_trabajo_id);
    if (sinTipo >= 0 && !prueba) {
      setError(`Falta el tipo del trabajo ${sinTipo + 1}.`);
      return;
    }
    const sinHoras = trabajos.findIndex((t) => !t.diagnostico && !trabajoVacio(t) && t.horas_estimadas == null);
    if (sinHoras >= 0 && !prueba) {
      setError(`Faltan las horas estimadas del trabajo ${sinHoras + 1}.`);
      return;
    }
    if (cargados.length === 0) {
      setError("Cargá al menos un trabajo o un diagnóstico.");
      return;
    }
    if (yaEnTaller) {
      setError("Este auto ya está en el taller: abrí ese ingreso y agregale el trabajo ahí.");
      return;
    }
    if (kmMenor && !(direccion && kmConfirmado)) {
      setError(`Los km no pueden ser menores a los de la última visita (${kmAnterior.toLocaleString("es-AR")} km).`);
      return;
    }
    // Foto del frente obligatoria: es la de la card y la "frente" del peritaje.
    if (!form.fotoArchivo && !prueba && !direccion) {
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
    const t0 = ahoraMs();
    // Los diagnósticos van con el tipo "Diagnóstico" (se busca una sola vez).
    const diag = cargados.some((t) => t.diagnostico) ? await camposDiagnostico("") : null;
    let errOt;
    try {
      if (cargados.length > 0) ({ error: errOt } = await conLimite(
        supabase.from("ordenes_trabajo").insert(
          cargados.map((t, i) => ({
            auto_id: autoId,
            ...(t.diagnostico
              ? { ...diag, descripcion: t.sintomas.trim() }
              : {
                  titulo: t.titulo.trim(),
                  tipo_trabajo_id: t.tipo_trabajo_id,
                  descripcion: "",
                  mano_obra: t.mano_obra,
                  horas_estimadas: t.horas_estimadas,
                }),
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

    // Turno: queda ingresado y vinculado al auto.
    if (turno) {
      try {
        await cambiarEstadoTurno(turno.id, "ingresado", { auto_id: autoId });
      } catch (err) {
        console.error("No se pudo marcar el turno como ingresado", err);
        avisos.push("No se pudo marcar el turno como ingresado: cancelalo desde la agenda.");
      }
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
      <Header title={turno ? "Ingresar auto del turno" : "Ingresar auto"} onBack={onCancel} />
      <div style={S.page}>
        <form onSubmit={guardar}>
          <FormCliente
            form={form}
            setForm={setForm}
            titulo="1 · Cliente"
            sugerencias={
              <SugerenciasCliente
                texto={form.cliente_nombre}
                clientes={clientes}
                patenteActual={patenteActual}
                onElegirCliente={usarCliente}
                onElegirAuto={(a) => usarAuto(a, false)}
              />
            }
          />

          <p style={S.sectionTitle}>2 · Trabajos o diagnóstico</p>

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

              <ElegirClaseTrabajo diagnostico={t.diagnostico} onChange={(d) => setTrabajo(i, "diagnostico", d)} />

              {t.diagnostico ? (
                <CampoSintomas value={t.sintomas} onChange={(v) => setTrabajo(i, "sintomas", v)} />
              ) : (
                <>
                <div style={S.field}>
                  <label style={S.label}>Título</label>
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

                {verPlata && (
                  <div style={S.field}>
                    <label style={S.label}>Mano de obra</label>
                    <MontoInput value={t.mano_obra} onChange={(n) => setTrabajo(i, "mano_obra", n)} placeholder="150.000" />
                  </div>
                )}

                <div>
                  <HorasInput value={t.horas_estimadas} onChange={(h) => setTrabajo(i, "horas_estimadas", h)} obligatorio />
                </div>
                </>
              )}
            </div>
          ))}

          <button type="button" style={{ ...S.btnSecondary, marginBottom: 12 }} onClick={agregarTrabajo}>
            + Agregar otro trabajo
          </button>

          {verPlata ? (
            <div style={{ ...S.totalRow, marginBottom: 24 }}>
              <span>Total mano de obra</span>
              <span>{fmtMoney(totalGeneral)}</span>
            </div>
          ) : (
            <p style={{ ...S.rowMeta, margin: "0 0 24px" }}>El precio de los trabajos lo carga dirección.</p>
          )}

          <FormVehiculo
            form={form}
            setForm={setForm}
            titulo="3 · Datos del auto"
            fotoObligatoria
            sinNotas
            avisoPatente={
              <>
                <SugerenciasPatente texto={form.patente} autos={autos} onElegir={(a) => usarAuto(a, true)} />
                <BotonDatacar
                  patente={limpiarPatente(form.patente)}
                  falta={!form.marca.trim() || !form.modelo.trim()}
                  onDatos={(d) => setForm((f) => ({ ...f, marca: d.marca || f.marca, modelo: d.modelo || f.modelo, anio: d.anio ? String(d.anio) : f.anio }))}
                />
                {visitas?.length > 0 && <AvisoVisitas visitas={visitas} yaEnTaller={yaEnTaller} onAbrir={onAbrirAuto} />}
              </>
            }
            avisoKm={
              kmMenor && (
                <>
                  <p style={{ color: COLORS.danger, fontSize: 13, fontWeight: 700, margin: "6px 0 0" }}>
                    ⚠ Menos km que la última visita ({kmAnterior.toLocaleString("es-AR")} km)
                  </p>
                  {direccion && (
                    <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, fontSize: 13.5, fontWeight: 700, color: COLORS.text, cursor: "pointer" }}>
                      <input type="checkbox" checked={kmConfirmado} onChange={(e) => setKmConfirmado(e.target.checked)} style={{ width: 20, height: 20 }} />
                      Los km de antes estaban mal: guardar igual
                    </label>
                  )}
                </>
              )
            }
          />

          {direccion && !form.fotoArchivo && (
            <p style={{ ...S.rowMeta, whiteSpace: "normal", marginBottom: 12 }}>Con tu perfil podés guardar sin la foto del frente.</p>
          )}

          {error && <p style={{ color: "#DC2626", fontSize: 14, marginBottom: 12 }}>{error}</p>}

          <button style={S.btnPrimary} type="submit" disabled={paso !== null}>
            {paso === "foto" ? "Subiendo foto..." : paso === "auto" ? "Guardando auto..." : "Guardar"}
          </button>
        </form>
      </div>
    </div>
  );
}

// "Este auto ya estuvo en el taller (3 visitas, la última el 12/08)"
// Si todavía está en el taller no se puede cargar de nuevo: se abre ese ingreso.
function AvisoVisitas({ visitas, yaEnTaller, onAbrir }) {
  const ultima = new Date(visitas[0].fecha_ingreso).toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" });
  if (yaEnTaller) {
    return (
      <div style={{ ...S.aviso, marginTop: 8, marginBottom: 0, flexDirection: "column", alignItems: "stretch" }}>
        <span>Este auto ya está en el taller (ingresó el {ultima}). No hace falta cargarlo de nuevo: agregale el trabajo a ese ingreso.</span>
        {onAbrir && (
          <button type="button" style={{ ...S.btnChico, alignSelf: "flex-start" }} onClick={() => onAbrir(yaEnTaller.id)}>
            Abrir ese ingreso
          </button>
        )}
      </div>
    );
  }
  return (
    <div style={{ ...S.aviso, marginTop: 8, marginBottom: 0 }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        Este auto ya vino al taller ({visitas.length} {visitas.length === 1 ? "visita" : "visitas"}, la última el {ultima}): esta
        va a ser su visita {visitas.length + 1}. Completamos los datos con los del último ingreso: revisalos.
      </span>
    </div>
  );
}
