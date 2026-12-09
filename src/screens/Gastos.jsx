import { useCallback, useEffect, useState } from "react";
import { S, COLORS } from "../styles";
import { fmtMoney } from "../lib/dinero";
import { fmtFechaCorta, traerUltimosGastos } from "../lib/gastos";
import { nombreEnCatalogo, useCatalogo } from "../lib/catalogos";
import Header from "../components/Header";
import GastoForm from "../components/GastoForm";
import GastoModal from "../components/GastoModal";

// Pestaña Gastos: "Cargar gasto" arriba y los últimos gastos abajo (tocar uno
// lo abre para editar o eliminar).
export default function Gastos() {
  const [gastos, setGastos] = useState(null);
  const [error, setError] = useState(null);
  const [editando, setEditando] = useState(null);
  const [formKey, setFormKey] = useState(0);
  const [aviso, setAviso] = useState(null);
  useCatalogo("cajas"); // para mostrar el nombre de la caja en la lista

  const cargar = useCallback(() => {
    traerUltimosGastos().then(
      (g) => {
        setGastos(g);
        setError(null);
      },
      (err) => setError(err.message)
    );
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  function guardado({ aviso: a }) {
    setAviso(a || "Gasto guardado ✓");
    setFormKey((k) => k + 1); // formulario limpio para el próximo
    setEditando(null);
    cargar();
  }

  return (
    <div style={S.app}>
      <Header title="Gastos" subtitle="Hayden Mecánica" />
      <div style={S.pageConTabs}>
        <div style={{ ...S.card, cursor: "default" }}>
          <p style={S.sectionTitle}>Cargar gasto</p>
          <GastoForm key={formKey} onGuardado={guardado} />
        </div>

        {aviso && (
          <p style={{ ...S.aviso, marginBottom: 12 }} onClick={() => setAviso(null)}>
            {aviso}
          </p>
        )}

        <p style={S.sectionTitle}>Últimos gastos</p>
        {error && <p style={{ color: COLORS.danger, fontSize: 14 }}>{error}</p>}
        {gastos === null && !error && <p style={S.rowMeta}>Cargando...</p>}
        {gastos?.length === 0 && <p style={S.rowMeta}>Todavía no hay gastos cargados.</p>}

        {gastos?.length > 0 && (
          <div style={{ ...S.card, padding: "4px 14px" }}>
            {gastos.map((g) => (
              <button key={g.id} type="button" style={S.filaGasto} onClick={() => setEditando(g)}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ ...S.rowTitle, margin: 0 }}>
                    {g.concepto}
                    {g.comprobante_url ? " 🧾" : ""}
                  </p>
                  <p style={{ ...S.rowMeta, margin: "2px 0 0" }}>{detalleGasto(g)}</p>
                </div>
                <span style={{ fontSize: 15, fontWeight: 800, color: COLORS.text, flexShrink: 0 }}>{fmtMoney(g.total)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {editando && (
        <GastoModal
          inicial={editando}
          onClose={() => setEditando(null)}
          onGuardado={guardado}
          onEliminado={() => {
            setEditando(null);
            setAviso("Gasto eliminado");
            cargar();
          }}
        />
      )}
    </div>
  );
}

// "04/12 · JZQ665 · Ford Ka · Absorbe taller · Efectivo + Transferencia"
// (un solo renglón; si no entra, se corta con "...").
function detalleGasto(g) {
  const partes = [fmtFechaCorta(g.fecha)];
  if (g.tipo === "asignado") {
    const a = g.autos;
    const marcaModelo = [a?.marca, a?.modelo].filter(Boolean).join(" ");
    partes.push(a?.patente || "Auto");
    if (marcaModelo) partes.push(marcaModelo);
    if (!g.cobrar_al_cliente) partes.push("Absorbe taller");
  } else {
    partes.push("General");
  }
  const cajas = (g.gasto_pagos || []).map((p) => nombreEnCatalogo("cajas", p.caja_id)).filter(Boolean);
  if (cajas.length) partes.push(cajas.join(" + "));
  return partes.join(" · ");
}
