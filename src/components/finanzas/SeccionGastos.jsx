import { useState } from "react";
import { S, COLORS, F } from "../../styles";
import { nombreEnCatalogo } from "../../lib/catalogos";
import { fmtFechaCorta } from "../../lib/gastos";
import { fmtPlata } from "../../lib/finanzas";
import Modal from "../Modal";
import GastoForm from "../GastoForm";
import Lightbox from "../Lightbox";
import { Card, Fila, Tabla } from "./Piezas";

const cajasDe = (g) =>
  (g.gasto_pagos || []).map((p) => nombreEnCatalogo("cajas", p.caja_id)).filter(Boolean).join(" + ");
const autoDe = (g) =>
  g.tipo === "asignado" ? [g.autos?.patente?.toUpperCase() || "Auto", [g.autos?.marca, g.autos?.modelo].filter(Boolean).join(" ")].filter(Boolean).join(" · ") : "General";

function agrupar(gastos, clave) {
  const m = new Map();
  for (const g of gastos) {
    const k = clave(g);
    m.set(k, (m.get(k) || 0) + Number(g.total || 0));
  }
  return [...m.entries()].map(([nombre, total]) => ({ nombre, total })).sort((a, b) => b.total - a.total);
}

// Todos los gastos con fecha del mes, con filtros. Tocar uno muestra el
// comprobante y deja editarlo.
export default function SeccionGastos({ compu, res, filtroInicial, onCambio }) {
  const [tipo, setTipo] = useState(filtroInicial?.tipo || "");
  const [concepto, setConcepto] = useState("");
  const [caja, setCaja] = useState("");
  const [proveedor, setProveedor] = useState("");
  const [auto, setAuto] = useState("");
  const [abierto, setAbierto] = useState(null);
  const [foto, setFoto] = useState(null);

  const gastos = res.gastos;
  const opciones = (f) => [...new Map(gastos.map(f).filter(([id]) => id)).entries()];
  const proveedores = opciones((g) => [g.proveedor_id, g.proveedores?.nombre || "Proveedor"]);
  const autos = opciones((g) => [g.auto_id, autoDe(g)]);
  const cajas = [...new Set(gastos.flatMap((g) => (g.gasto_pagos || []).map((p) => p.caja_id)))];

  const t = concepto.trim().toLowerCase();
  const filas = gastos.filter(
    (g) =>
      (!tipo || g.tipo === tipo) &&
      (!t || g.concepto.toLowerCase().includes(t)) &&
      (!caja || (g.gasto_pagos || []).some((p) => p.caja_id === caja)) &&
      (!proveedor || g.proveedor_id === proveedor) &&
      (!auto || g.auto_id === auto)
  );
  const total = filas.reduce((acc, g) => acc + Number(g.total || 0), 0);
  const porConcepto = agrupar(filas, (g) => g.concepto.trim());
  const porProveedor = agrupar(filas, (g) => g.proveedores?.nombre || "Sin proveedor");

  const filtro = (label, valor, set, opts, todos = "Todos") => (
    <div style={{ minWidth: 0 }}>
      <label style={S.label}>{label}</label>
      <select style={S.select} value={valor} onChange={(e) => set(e.target.value)}>
        <option value="">{todos}</option>
        {opts.map(([id, nombre]) => (
          <option key={id} value={id}>{nombre}</option>
        ))}
      </select>
    </div>
  );

  return (
    <>
      <Card titulo="Filtros">
        <div style={{ display: "grid", gridTemplateColumns: compu ? "repeat(5, minmax(0,1fr))" : "minmax(0,1fr) minmax(0,1fr)", gap: 10 }}>
          {filtro("Tipo", tipo, setTipo, [["general", "General"], ["asignado", "Asignado a un auto"]])}
          <div style={{ minWidth: 0 }}>
            <label style={S.label}>Concepto</label>
            <input style={S.input} value={concepto} onChange={(e) => setConcepto(e.target.value)} placeholder="Buscar..." />
          </div>
          {filtro("Caja", caja, setCaja, cajas.map((id) => [id, nombreEnCatalogo("cajas", id) || "Caja"]), "Todas")}
          {filtro("Proveedor", proveedor, setProveedor, proveedores)}
          {filtro("Auto", auto, setAuto, autos)}
        </div>
      </Card>

      <div style={{ height: 12 }} />
      <Card titulo={`Gastos del mes (${filas.length})`} accion={<span style={{ ...F.num, color: COLORS.danger }}>{fmtPlata(total)}</span>}>
        <Tabla
          minWidth={720}
          conTotal
          vacio="No hay gastos con esos filtros."
          filas={filas}
          onFila={setAbierto}
          columnas={[
            { titulo: "Fecha", render: (g) => fmtFechaCorta(g.fecha), total: "Total" },
            { titulo: "Concepto", render: (g) => `${g.concepto}${g.comprobante_url ? " 🧾" : ""}` },
            { titulo: "Auto", render: autoDe },
            { titulo: "Proveedor", render: (g) => g.proveedores?.nombre || "-" },
            { titulo: "Caja", render: cajasDe },
            { titulo: "Total", derecha: true, render: (g) => fmtPlata(g.total), total: fmtPlata(total) },
          ]}
        />
      </Card>

      <div style={{ height: 12 }} />
      <div style={F.grilla(compu, 2)}>
        <Card titulo="Por concepto">
          {porConcepto.length === 0 && <p style={F.tarjetaSub}>-</p>}
          {porConcepto.map((x) => <Fila key={x.nombre} texto={x.nombre} valor={fmtPlata(x.total)} />)}
        </Card>
        <Card titulo="Por proveedor">
          {porProveedor.length === 0 && <p style={F.tarjetaSub}>-</p>}
          {porProveedor.map((x) => <Fila key={x.nombre} texto={x.nombre} valor={fmtPlata(x.total)} />)}
        </Card>
      </div>

      {abierto && (
        <Modal title="Gasto" onClose={() => setAbierto(null)}>
          {abierto.comprobante_url ? (
            <img
              src={abierto.comprobante_url}
              alt="Comprobante"
              onClick={() => setFoto(abierto.comprobante_url)}
              style={{ width: "100%", maxHeight: 260, objectFit: "contain", borderRadius: 12, background: "#000", marginBottom: 14, cursor: "zoom-in" }}
            />
          ) : (
            <p style={{ ...F.tarjetaSub, marginBottom: 14 }}>Sin foto del comprobante.</p>
          )}
          <GastoForm
            inicial={abierto}
            textoGuardar="Guardar cambios"
            onGuardado={() => {
              setAbierto(null);
              onCambio();
            }}
            onEliminado={() => {
              setAbierto(null);
              onCambio();
            }}
          />
        </Modal>
      )}
      <Lightbox url={foto} onClose={() => setFoto(null)} />
    </>
  );
}
