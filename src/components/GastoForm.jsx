import { useEffect, useId, useRef, useState } from "react";
import { S, COLORS } from "../styles";
import { fmtMoney } from "../lib/dinero";
import { comprimirImagen } from "../lib/imagen";
import { agregarACatalogo, useCatalogo } from "../lib/catalogos";
import {
  eliminarGasto,
  guardarGasto,
  hoyISO,
  subirComprobante,
  sugerirConceptos,
  traerAutosEnTaller,
  traerConceptos,
} from "../lib/gastos";
import { useSinGuardar } from "../lib/sinGuardar";
import { mesDeFecha, nombreMes, traerMesesCerrados } from "../lib/finanzas";
import MontoInput from "./MontoInput";
import SelectorCatalogo from "./SelectorCatalogo";

const PAGO_VACIO = { caja_id: null, monto: null };

// Quién paga un gasto asignado a un auto.
//  - "cliente": se le cobra (al costo); - "taller": lo absorbe;
//  - "directo": el cliente le pagó a la repuestera. Usa sola la caja especial
//    "Pagó el cliente": no se eligen cajas, solo el monto.
const QUIEN_PAGA = [
  { id: "cliente", texto: "Se le cobra al cliente", color: COLORS.green },
  { id: "taller", texto: "Lo absorbe el taller", color: COLORS.amber },
  { id: "directo", texto: "El cliente le pagó a la repuestera", textoExtra: "Lo pagó el cliente directo", color: COLORS.blue },
];
const esCajaCliente = (p) => p.cajas?.tipo === "cliente";

// Formulario "Cargar gasto". Sirve para:
//  - Caja › "Nuevo movimiento" (Gasto general / Gasto de un auto; preset = el tipo),
//  - editar un gasto (inicial = el gasto, con su botón Eliminar),
//  - "+ Agregar repuesto" en la ficha o en un trabajo (preset = asignado al
//    auto, y al trabajo si viene de ahí).
// onGuardado({ id, aviso }) / onEliminado(id).
export default function GastoForm({ inicial = null, preset = null, onGuardado, onEliminado, textoGuardar = "Guardar gasto" }) {
  const base = inicial || preset || {};
  const [tipo, setTipo] = useState(base.tipo || "general");
  const [autoId, setAutoId] = useState(base.auto_id || null);
  const [otId, setOtId] = useState(base.ot_id || null);
  const [proveedorId, setProveedorId] = useState(base.proveedor_id || null);
  const pagosIniciales = inicial?.gasto_pagos || [];
  const eraDirecto = pagosIniciales.length > 0 && pagosIniciales.every(esCajaCliente);
  const [quien, setQuien] = useState(eraDirecto ? "directo" : (base.cobrar_al_cliente ?? true) ? "cliente" : "taller");
  // Ya no se elige en el formulario; al editar un gasto viejo se conserva lo que tenía.
  const esHerramienta = base.es_herramienta ?? false;
  // Gasto extra de un auto (etapa 19): nafta, lavado, pulido, trabajos de
  // terceros... No es un repuesto y no va a un trabajo en particular. Si viene
  // de "+ Agregar repuesto" / "+ Agregar gasto extra" ya está decidido.
  const [esExtra, setEsExtra] = useState(Boolean(base.es_extra));
  const eligeQueEs = !(preset && preset.es_extra !== undefined);
  const [concepto, setConcepto] = useState(base.concepto || "");
  // Con "directo" hay una sola fila sin caja (se pone sola al guardar).
  const [pagos, setPagos] = useState(() => {
    if (!pagosIniciales.length) return [PAGO_VACIO];
    if (eraDirecto) return [{ caja_id: null, monto: pagosIniciales.reduce((acc, p) => acc + Number(p.monto), 0) }];
    return pagosIniciales.map((p) => ({ caja_id: p.caja_id, monto: Number(p.monto) }));
  });
  const [fecha, setFecha] = useState(base.fecha || hoyISO());
  const [foto, setFoto] = useState(null);
  const fotoComprimida = useRef(null);

  const [autos, setAutos] = useState(null);
  const [conceptosUsados, setConceptosUsados] = useState([]);
  const [conceptoEnfocado, setConceptoEnfocado] = useState(false);
  const [mesesCerrados, setMesesCerrados] = useState(null);
  const [cajas] = useCatalogo("cajas");
  const [nuevaCaja, setNuevaCaja] = useState(null); // null = cerrado
  const [guardando, setGuardando] = useState(null); // null | "foto" | "gasto" | "borrar"
  const [confirmarBorrar, setConfirmarBorrar] = useState(false);
  const [error, setError] = useState(null);
  const idRef = useRef(inicial?.id || null);
  const idInputFoto = `foto-comprobante-${useId()}`;

  // Mes cerrado (etapa 11): editar un gasto de ese mes no cambia el cierre.
  const mesCerrado =
    [mesDeFecha(inicial?.fecha), mesDeFecha(fecha)].find((m) => m && mesesCerrados?.has(m)) || null;

  const sucio = Boolean(concepto.trim() || pagos.some((p) => p.monto) || foto);
  useSinGuardar(sucio && !inicial);

  useEffect(() => {
    let vivo = true;
    traerAutosEnTaller().then((a) => vivo && setAutos(a), () => vivo && setAutos([]));
    traerConceptos().then((c) => vivo && setConceptosUsados(c), () => {});
    traerMesesCerrados().then((m) => vivo && setMesesCerrados(m), () => {});
    return () => {
      vivo = false;
    };
  }, []);

  // Si el auto ya se entregó (editar un gasto viejo, o agregar un repuesto a
  // un auto entregado), igual aparece en la lista.
  const opcionesAuto = [...(autos || [])];
  if (autoId && autos && !autos.some((a) => a.id === autoId)) {
    opcionesAuto.unshift({ id: autoId, patente: base.autos?.patente || base.patente || "Auto entregado", ordenes_trabajo: base.ordenes_trabajo_auto || [] });
  }
  const autoElegido = opcionesAuto.find((a) => a.id === autoId);
  const trabajosDelAuto = autoElegido?.ordenes_trabajo || [];

  // La primera fila de pago arranca en la primera caja (Efectivo).
  // "Pagó el cliente" no se elige acá (va con el botón de quién paga), salvo en
  // un gasto viejo que la tenga mezclada con otras cajas.
  const directo = tipo === "asignado" && quien === "directo";
  const cajaCliente = (cajas || []).find((c) => c.tipo === "cliente");
  const cajasVisibles = (cajas || []).filter(
    (c) => c.tipo !== "cliente" || (tipo === "asignado" && pagos.some((p) => p.caja_id === c.id))
  );
  const cajaNormal = cajasVisibles.find((c) => (c.tipo || "normal") === "normal") || cajasVisibles[0];
  const cajaDe = (p, i) => p.caja_id || (i === 0 && cajaNormal?.id) || null;
  const tipoCajaDe = (p, i) => (cajas || []).find((c) => c.id === cajaDe(p, i))?.tipo || "normal";
  const usaAPagar = pagos.some((p, i) => p.monto > 0 && tipoCajaDe(p, i) === "a_pagar");
  const usaCliente = pagos.some((p, i) => p.monto > 0 && tipoCajaDe(p, i) === "cliente");
  const total = pagos.reduce((acc, p) => acc + Number(p.monto || 0), 0);
  const sugerencias = conceptoEnfocado ? sugerirConceptos(conceptosUsados, tipo, concepto) : [];

  function elegirQuien(id) {
    if (id === quien) return;
    // Al entrar o salir de "directo" cambian las cajas: queda una fila con el total.
    if (id === "directo" || quien === "directo") {
      setPagos([{ caja_id: null, monto: total || null }]);
      setNuevaCaja(null);
    }
    setQuien(id);
  }

  function setPago(i, campo, valor) {
    setPagos((ps) => ps.map((p, j) => (j === i ? { ...p, [campo]: valor } : p)));
  }

  async function agregarCaja() {
    if (!nuevaCaja?.trim()) return;
    try {
      const caja = await agregarACatalogo("cajas", nuevaCaja);
      setPago(pagos.length - 1, "caja_id", caja.id);
      setNuevaCaja(null);
    } catch (err) {
      setError(err.message);
    }
  }

  function elegirFoto(e) {
    const file = e.target.files?.[0] || null;
    setFoto(file);
    // Comprimir ya, mientras se completa el resto.
    fotoComprimida.current = file ? comprimirImagen(file) : null;
    fotoComprimida.current?.catch(() => {}); // si falla, se reintenta al guardar
  }

  async function guardar(e) {
    e.preventDefault();
    if (guardando) return;
    if (!concepto.trim()) return setError("Escribí el concepto.");
    if (tipo === "asignado" && !autoId) return setError("Elegí el auto.");
    const conMonto = pagos
      .map((p, i) => ({ caja_id: directo ? cajaCliente?.id : cajaDe(p, i), monto: p.monto }))
      .filter((p) => p.monto > 0);
    if (conMonto.length === 0) return setError("Cargá el monto.");
    if (directo && !cajaCliente) {
      return setError(cajas === null ? "Todavía se están cargando las cajas: probá de nuevo." : 'No se encontró la caja "Pagó el cliente".');
    }
    if (conMonto.some((p) => !p.caja_id)) return setError("Elegí la caja de cada pago.");

    setError(null);
    if (!idRef.current) idRef.current = crypto.randomUUID();
    const id = idRef.current;
    let aviso = null;

    let comprobante_url = inicial?.comprobante_url || null;
    if (foto) {
      setGuardando("foto");
      try {
        let blob = null;
        try {
          blob = await fotoComprimida.current;
        } catch {
          blob = null;
        }
        comprobante_url = await subirComprobante(id, blob || foto);
      } catch (err) {
        console.error("No se pudo subir el comprobante", err);
        aviso = "El gasto se guardó, pero no se pudo subir la foto del comprobante: reintentá desde Editar.";
      }
    }

    setGuardando("gasto");
    try {
      await guardarGasto(
        {
          id,
          fecha,
          tipo,
          concepto: concepto.trim(),
          auto_id: tipo === "asignado" ? autoId : null,
          ot_id: tipo === "asignado" && !esExtra ? otId : null,
          proveedor_id: proveedorId,
          // "directo" va como cobrable: así el cliente lo ve en su link como
          // "Lo pagó el cliente". No suma al total (lo excluye su caja).
          cobrar_al_cliente: tipo === "asignado" ? quien !== "taller" : false,
          es_herramienta: tipo === "general" ? esHerramienta : false,
          es_extra: tipo === "asignado" ? esExtra : false,
          comprobante_url,
        },
        conMonto
      );
    } catch (err) {
      setError(err.message);
      setGuardando(null);
      return;
    }
    setGuardando(null);
    onGuardado?.({ id, aviso });
  }

  async function borrar() {
    if (!confirmarBorrar) return setConfirmarBorrar(true);
    setGuardando("borrar");
    try {
      await eliminarGasto(inicial.id);
      onEliminado?.(inicial.id);
    } catch (err) {
      setError(err.message);
      setGuardando(null);
    }
  }

  return (
    <form onSubmit={guardar}>
      {/* Tipo de gasto (no se elige si viene de "+ Agregar repuesto") */}
      {!preset && (
        <div style={{ ...S.opcionesFila(2), marginBottom: 16 }}>
          <button type="button" style={S.opcion(tipo === "general", COLORS.accent)} onClick={() => setTipo("general")}>
            Gasto general
          </button>
          <button type="button" style={S.opcion(tipo === "asignado", COLORS.accent)} onClick={() => setTipo("asignado")}>
            Asignado a un auto
          </button>
        </div>
      )}

      {tipo === "asignado" && (
        <>
          {eligeQueEs && (
            <>
              <p style={S.label}>¿Qué es? *</p>
              <div style={{ ...S.opcionesFila(2), marginBottom: 16 }}>
                <button type="button" style={S.opcion(!esExtra, COLORS.accent)} onClick={() => setEsExtra(false)}>
                  Repuesto
                </button>
                <button type="button" style={S.opcion(esExtra, COLORS.accent)} onClick={() => setEsExtra(true)}>
                  Gasto extra
                </button>
              </div>
              {esExtra && (
                <p style={{ ...S.rowMeta, whiteSpace: "normal", margin: "-8px 0 14px" }}>
                  Nafta, lavado, pulido, trabajos que hace otro... No es un repuesto.
                </p>
              )}
            </>
          )}

          <div style={S.field}>
            <label style={S.label}>Auto *</label>
            <select
              style={S.select}
              value={autoId || ""}
              onChange={(e) => {
                setAutoId(e.target.value || null);
                setOtId(null);
              }}
              disabled={autos === null || Boolean(preset?.auto_id)}
            >
              <option value="">{autos === null ? "Cargando..." : "Elegir patente..."}</option>
              {opcionesAuto.map((a) => (
                <option key={a.id} value={a.id}>
                  {[a.patente, a.marca, a.modelo].filter(Boolean).join(" · ")}
                </option>
              ))}
            </select>
          </div>

          {!esExtra && autoId && (trabajosDelAuto.length > 0 || otId) && (
            <div style={S.field}>
              <label style={S.label}>Trabajo (opcional)</label>
              <select style={S.select} value={otId || ""} onChange={(e) => setOtId(e.target.value || null)}>
                <option value="">Sin trabajo en particular</option>
                {otId && !trabajosDelAuto.some((o) => o.id === otId) && (
                  <option value={otId}>{base.ordenes_trabajo?.titulo || "Trabajo"}</option>
                )}
                {trabajosDelAuto.map((o) => (
                  <option key={o.id} value={o.id}>{o.titulo}</option>
                ))}
              </select>
            </div>
          )}

          <SelectorCatalogo
            catalogo="proveedores"
            label="Proveedor"
            value={proveedorId}
            onChange={setProveedorId}
            opcional
            vacioLabel="Sin proveedor"
            textoNuevo="+ Nuevo proveedor"
            placeholderNuevo="Ej: Repuestos Norte"
          />

          <p style={S.label}>¿Quién paga? *</p>
          <div style={{ ...S.opcionesFila(1), marginBottom: 16 }}>
            {QUIEN_PAGA.map((q) => (
              <button key={q.id} type="button" style={S.opcion(quien === q.id, q.color)} onClick={() => elegirQuien(q.id)}>
                {esExtra && q.textoExtra ? q.textoExtra : q.texto}
              </button>
            ))}
          </div>
        </>
      )}

      <div style={{ ...S.field, position: "relative" }}>
        <label style={S.label}>Concepto *</label>
        <input
          style={S.input}
          value={concepto}
          onChange={(e) => setConcepto(e.target.value)}
          onFocus={() => setConceptoEnfocado(true)}
          onBlur={() => setConceptoEnfocado(false)}
          placeholder={esExtra ? "Nafta, lavado, pulido..." : (tipo === "asignado" ? "Kit de embrague" : "Luz, alquiler, llave de impacto...")}
          autoComplete="off"
        />
        {sugerencias.length > 0 && (
          <div style={S.sugerencias}>
            {sugerencias.map((s) => (
              <button
                key={s}
                type="button"
                style={S.sugerencia}
                // mousedown (antes del blur del input) para que el toque no se pierda
                onMouseDown={(e) => {
                  e.preventDefault();
                  setConcepto(s);
                  setConceptoEnfocado(false);
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      <p style={S.label}>{directo ? "Monto *" : "Pago *"}</p>
      {directo && (
        <div style={{ marginBottom: 8 }}>
          <MontoInput value={pagos[0].monto} onChange={(n) => setPago(0, "monto", n)} placeholder="Monto" />
        </div>
      )}
      {!directo && pagos.map((p, i) => (
        <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <select
            style={{ ...S.select, flex: 1, minWidth: 0 }}
            value={cajaDe(p, i) || ""}
            onChange={(e) => setPago(i, "caja_id", e.target.value || null)}
            disabled={cajas === null}
          >
            {!cajaDe(p, i) && <option value="">{cajas === null ? "Cargando..." : "Caja..."}</option>}
            {cajasVisibles.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
          <div style={{ flex: 1, minWidth: 0 }}>
            <MontoInput value={p.monto} onChange={(n) => setPago(i, "monto", n)} placeholder="Monto" />
          </div>
          {pagos.length > 1 && (
            <button
              type="button"
              style={{ ...S.linkBtn, color: COLORS.danger, padding: "0 6px", flexShrink: 0 }}
              onClick={() => setPagos((ps) => ps.filter((_, j) => j !== i))}
              aria-label="Quitar pago"
            >
              ✕
            </button>
          )}
        </div>
      ))}

      {!directo && (
        <div style={{ display: "flex", gap: 16, marginBottom: 8 }}>
          <button type="button" style={{ ...S.linkBtn, padding: "6px 0" }} onClick={() => setPagos((ps) => [...ps, PAGO_VACIO])}>
            + Pagar con otra caja
          </button>
          {nuevaCaja === null && (
            <button type="button" style={{ ...S.linkBtn, padding: "6px 0" }} onClick={() => setNuevaCaja("")}>
              + Nueva caja
            </button>
          )}
        </div>
      )}

      {!directo && nuevaCaja !== null && (
        <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
          <input
            style={{ ...S.input, flex: 1, minWidth: 0 }}
            autoFocus
            value={nuevaCaja}
            onChange={(e) => setNuevaCaja(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                agregarCaja();
              }
            }}
            placeholder="Nombre de la caja"
          />
          <button type="button" style={{ ...S.btnPrimary, width: "auto", padding: "13px 18px" }} onClick={agregarCaja}>
            OK
          </button>
          <button type="button" style={{ ...S.linkBtn, padding: "0 6px" }} onClick={() => setNuevaCaja(null)}>
            ✕
          </button>
        </div>
      )}

      {(directo || usaCliente) && (
        <p style={{ ...S.rowMeta, whiteSpace: "normal", color: COLORS.green, marginBottom: 8 }}>
          Lo pagó el cliente: no mueve plata del taller y no se le suma al total a cobrar.
        </p>
      )}
      {usaAPagar && (
        <p style={{ ...S.rowMeta, whiteSpace: "normal", color: COLORS.amber, marginBottom: 8 }}>
          A pagar: queda como deuda con el proveedor (Caja › Debemos).
        </p>
      )}
      {usaAPagar && tipo === "general" && (
        <SelectorCatalogo
          catalogo="proveedores"
          label="Proveedor"
          value={proveedorId}
          onChange={setProveedorId}
          opcional
          vacioLabel="Sin proveedor"
          textoNuevo="+ Nuevo proveedor"
          placeholderNuevo="Ej: Repuestos Norte"
        />
      )}

      {!directo && (
        <div style={{ ...S.totalRow, marginBottom: 16 }}>
          <span>Total</span>
          <span>{fmtMoney(total)}</span>
        </div>
      )}

      <div style={S.field}>
        <label style={S.label}>Fecha</label>
        {/* En iOS el input de fecha tiene un ancho mínimo propio y se sale de la card */}
        <input
          style={{
            ...S.input,
            display: "block",
            width: "100%",
            minWidth: 0,
            maxWidth: "100%",
            boxSizing: "border-box",
            WebkitAppearance: "none",
            appearance: "none",
            minHeight: 50,
            textAlign: "left",
          }}
          type="date" value={fecha} onChange={(e) => setFecha(e.target.value || hoyISO())} />
      </div>

      <div style={S.field}>
        <label style={S.label}>Foto del comprobante</label>
        <input
          id={idInputFoto}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={elegirFoto}
          style={{ display: "none" }}
        />
        <label
          htmlFor={idInputFoto}
          style={{ ...S.btnSecondary, display: "block", textAlign: "center", boxSizing: "border-box" }}
        >
          {foto ? "✓ Foto lista" : inicial?.comprobante_url ? "Cambiar foto" : "+ Sacar foto"}
        </label>
      </div>

      {mesCerrado && (
        <p style={{ ...S.aviso, marginBottom: 12 }}>
          ⚠ Este gasto es de {nombreMes(mesCerrado).toLowerCase()}, que ya está cerrado: el cierre (reparto entre socios) no cambia.
        </p>
      )}

      {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}

      <button style={S.btnPrimary} type="submit" disabled={guardando !== null}>
        {guardando === "foto" ? "Subiendo foto..." : guardando === "gasto" ? "Guardando..." : textoGuardar}
      </button>

      {inicial && (
        <button type="button" style={{ ...S.btnPeligro, marginTop: 12 }} onClick={borrar} disabled={guardando !== null}>
          {guardando === "borrar" ? "Eliminando..." : confirmarBorrar ? "Tocá de nuevo para eliminar" : "Eliminar gasto"}
        </button>
      )}
    </form>
  );
}
