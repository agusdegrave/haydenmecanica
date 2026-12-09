import { useState } from "react";
import { COLORS, F } from "../../styles";
import { nombreEnCatalogo, useCatalogo } from "../../lib/catalogos";
import { textoArqueo } from "../../lib/cajas";
import { fmtFechaCorta } from "../../lib/gastos";
import { fmtDias, fmtEstadiaCorta } from "../../lib/tiempo";
import {
  equilibrios,
  esCajaTitus,
  fmtHoras,
  fmtPlata,
  INICIO_PRUEBA,
  LIMITE_DEUDA,
  MESES_PRUEBA,
  nombreMes,
  nombreTipo,
  numeroMesPrueba,
  porHora,
} from "../../lib/finanzas";
import { Barra, Card, Fila, Tabla, Tarjeta } from "./Piezas";

const verde = COLORS.green;
// Timestamp → "dd/mm" en hora argentina (UTC-3).
const fechaAR = (ts) => fmtFechaCorta(new Date(new Date(ts).getTime() - 3 * 3600000).toISOString());
const rojo = COLORS.danger;

// Reparto entre socios del mes (también se usa en Socios).
export function Reparto({ mes, fila, alertas }) {
  if (!fila) {
    return (
      <Card titulo="Reparto entre socios">
        <p style={F.tarjetaSub}>El acuerdo de sociedad arranca en {nombreMes(INICIO_PRUEBA).toLowerCase()}.</p>
      </Card>
    );
  }
  const cambioDeuda = fila.deudaFinal - fila.deudaAnterior;
  const n = numeroMesPrueba(mes);
  return (
    <Card titulo="Reparto entre socios" accion={<span style={F.estado(fila.cerrado)}>{fila.cerrado ? "Cerrado" : "Provisorio"}</span>}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 10 }}>
        <div style={{ ...F.card, background: "#181818", padding: 12 }}>
          <p style={{ ...F.filaTexto, fontWeight: 800 }}>Agustín Hayden</p>
          <p style={{ ...F.tarjetaSub, marginTop: 2 }}>Le toca (50%) {fmtPlata(fila.parte)}</p>
          <p style={F.tarjetaValor(COLORS.text)}>{fmtPlata(fila.retiroHayden)}</p>
          <p style={F.tarjetaSub}>retira</p>
          {cambioDeuda > 0 && <p style={{ ...F.tarjetaSub, color: rojo, marginTop: 4 }}>Suma deuda {fmtPlata(cambioDeuda)}</p>}
          {cambioDeuda < 0 && <p style={{ ...F.tarjetaSub, color: verde, marginTop: 4 }}>Baja deuda {fmtPlata(-cambioDeuda)}</p>}
        </div>
        <div style={{ ...F.card, background: "#181818", padding: 12 }}>
          <p style={{ ...F.filaTexto, fontWeight: 800 }}>Titus SAS</p>
          <p style={{ ...F.tarjetaSub, marginTop: 2 }}>Le toca (50%) {fmtPlata(fila.parte)}</p>
          <p style={F.tarjetaValor(fila.titusRecibe < 0 ? rojo : COLORS.text)}>{fmtPlata(fila.titusRecibe)}</p>
          <p style={F.tarjetaSub}>{fila.titusRecibe < 0 ? "pone (recibe negativo)" : "recibe"}</p>
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <div style={{ ...F.fila, borderBottom: "none", padding: 0 }}>
          <span style={F.tarjetaSub}>Deuda acumulada de Hayden</span>
          <span style={{ ...F.num, color: fila.deudaFinal > LIMITE_DEUDA ? rojo : COLORS.text }}>
            {fmtPlata(fila.deudaFinal)} <span style={{ color: COLORS.textFaint, fontWeight: 600 }}>de {fmtPlata(LIMITE_DEUDA)}</span>
          </span>
        </div>
        <Barra pct={(fila.deudaFinal / LIMITE_DEUDA) * 100} color={fila.deudaFinal > LIMITE_DEUDA * 0.66 ? rojo : COLORS.amber} />
        <p style={{ ...F.tarjetaSub, marginTop: 8 }}>
          {n <= MESES_PRUEBA ? `Mes ${n} de ${MESES_PRUEBA} de prueba` : "Período de prueba terminado"}
        </p>
      </div>
      {alertas.map((a) => (
        <p key={a} style={F.alerta}>⚠ {a}</p>
      ))}
    </Card>
  );
}

export function CajasResumen({ cajas, numeros, porCobrar, onVer }) {
  const totalPorCobrar = porCobrar.reduce((acc, a) => acc + a.falta, 0);
  return (
    <Card titulo="Cajas" accion={<button type="button" style={F.btnChico} onClick={onVer}>Ver cajas</button>}>
      {cajas.filter((c) => !["cliente", "a_pagar"].includes(c.tipo)).map((c) =>
        esCajaTitus(c) ? (
          <Fila key={c.id} texto={c.nombre} sub="No es plata del taller" valor={`Titus puso este mes ${fmtPlata(numeros.titusPuso)}`} />
        ) : (
          <Fila key={c.id} texto={c.nombre} sub={textoArqueo(c)} valor={fmtPlata(c.saldo)} color={c.saldo < 0 ? rojo : undefined} />
        )
      )}
      <Fila
        texto={`Por cobrar (${porCobrar.length} ${porCobrar.length === 1 ? "auto" : "autos"})`}
        valor={fmtPlata(totalPorCobrar)}
        color={totalPorCobrar > 0 ? COLORS.amber : undefined}
      />
    </Card>
  );
}

// Una barra de equilibrio: % de la meta cubierto por la mano de obra del mes.
function Equilibrio({ titulo, detalle, e }) {
  const ok = e.pct >= 100;
  return (
    <div style={{ marginTop: 10 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <span style={{ ...F.filaTexto, fontWeight: 800 }}>
          {titulo} <span style={{ color: COLORS.textFaint, fontWeight: 600, fontSize: 11.5 }}>{detalle}</span>
        </span>
        <span style={{ ...F.num, fontSize: 18, color: ok ? verde : COLORS.text }}>{Math.max(0, Math.round(e.pct))}%</span>
      </div>
      <Barra pct={e.pct} color={ok ? verde : COLORS.accent} />
      <p style={{ ...F.tarjetaSub, fontSize: 11.5, marginTop: 4 }}>
        {ok ? `Cubierto (meta ${fmtPlata(e.meta)})` : `Faltan ${fmtPlata(e.falta)} de ganancia de autos (meta ${fmtPlata(e.meta)})`}
      </p>
    </div>
  );
}

// Detalle que se despliega al tocar una tarjeta del Resumen (etapa 13).
function DetalleFacturado({ res, onAbrirAuto }) {
  const filas = res.autos.flatMap((a) => [
    ...a.trabajos.map((t) => ({ id: t.id, a, titulo: t.titulo, tipo: nombreTipo(t.tipoId), manoObra: t.manoObra, rep: t.repCobrados })),
    ...(a.repSueltos > 0 ? [{ id: `s-${a.id}`, a, titulo: "Repuestos sin trabajo", tipo: "-", manoObra: 0, rep: a.repSueltos }] : []),
  ].map((f, i) => ({ ...f, primero: i === 0 }))); // la ganancia del auto va en su primer renglón
  return (
    <Card titulo={`Facturado: ${res.numeros.cantTrabajos} trabajos`}>
      <Tabla
        minWidth={880}
        conTotal
        vacio="Todavía no se entregó ningún auto este mes."
        filas={filas}
        onFila={(f) => onAbrirAuto?.(f.a.id)}
        columnas={[
          { titulo: "Entrega", render: (f) => fechaAR(f.a.fecha_egreso), total: "Total" },
          { titulo: "Patente", render: (f) => <b>{f.a.patente?.toUpperCase()}</b> },
          { titulo: "Trabajo", render: (f) => f.titulo },
          { titulo: "Tipo", render: (f) => f.tipo },
          { titulo: "Mano de obra", derecha: true, render: (f) => fmtPlata(f.manoObra), total: fmtPlata(res.numeros.manoObra) },
          { titulo: "Repuestos", derecha: true, render: (f) => fmtPlata(f.rep), total: fmtPlata(res.numeros.repCobrados) },
          { titulo: "Total", derecha: true, render: (f) => fmtPlata(f.manoObra + f.rep), total: fmtPlata(res.numeros.facturado) },
          {
            titulo: "Ganancia del auto",
            derecha: true,
            render: (f) =>
              f.primero ? <b style={{ color: f.a.ganancia >= 0 ? verde : rojo }}>{fmtPlata(f.a.ganancia)}</b> : "",
            total: <b style={{ color: verde }}>{fmtPlata(res.numeros.gananciaAutos)}</b>,
          },
        ]}
      />
    </Card>
  );
}

function DetalleGastos({ res }) {
  useCatalogo("cajas");
  const cajasDe = (g) => [...new Set(g.pagos.map((p) => nombreEnCatalogo("cajas", p.caja_id)).filter(Boolean))].join(" + ") || "-";
  return (
    <Card titulo={`Gastos generales del mes (${res.detalleGastos.length})`}>
      <Tabla
        minWidth={520}
        conTotal
        vacio="No hay gastos este mes."
        filas={res.detalleGastos}
        columnas={[
          { titulo: "Fecha", render: (g) => fmtFechaCorta(g.fecha), total: "Total" },
          { titulo: "Concepto", render: (g) => g.concepto },
          { titulo: "Caja", render: cajasDe },
          { titulo: "Monto", derecha: true, render: (g) => fmtPlata(g.monto), total: fmtPlata(res.numeros.gastosTotal) },
        ]}
      />
    </Card>
  );
}

function DetalleEsperado({ numeros, esperado, total, onAbrirAuto }) {
  const filas = [
    { id: "fact", texto: "Facturado (autos entregados)", sub: `${numeros.cantAutos} autos`, monto: numeros.facturado },
    ...esperado.trabajos.map((t) => ({
      id: t.id,
      autoId: t.autoId,
      texto: `${t.patente?.toUpperCase()} · ${t.titulo}`,
      sub: t.terminado ? "En el taller · terminado, sin cobrar" : "En el taller · sin terminar",
      monto: t.manoObra,
    })),
    ...esperado.turnos.map((t) => ({
      id: t.id,
      texto: `Turno ${fechaAR(t.fecha_hora)} · ${t.patente || t.cliente_nombre || "sin patente"}`,
      sub: t.monto > 0 ? t.descripcion || "Turno" : `${t.descripcion || "Turno"} · sin monto estimado`,
      monto: t.monto,
    })),
  ];
  return (
    <Card titulo="Esperado del mes" accion={<span style={F.num}>{fmtPlata(total)}</span>}>
      {filas.map((f) => (
        <Fila key={f.id} texto={f.texto} sub={f.sub} valor={fmtPlata(f.monto)} onClick={f.autoId ? () => onAbrirAuto?.(f.autoId) : undefined} />
      ))}
    </Card>
  );
}

export default function SeccionResumen({ compu, mes, res, numeros, fila, alertas, cajas, porCobrar, esperado, onAbrirAuto, irA }) {
  const eq = equilibrios(numeros);
  const [abierta, setAbierta] = useState(null); // "facturado" | "gastos" | "esperado"
  const alternar = (k) => setAbierta((x) => (x === k ? null : k));
  const esp = esperado || { trabajos: [], turnos: [] };
  const totalEsperado =
    numeros.facturado + esp.trabajos.reduce((a, t) => a + t.manoObra, 0) + esp.turnos.reduce((a, t) => a + t.monto, 0);
  const maxTipo = Math.max(1, ...res.porTipo.map((t) => t.manoObra));
  const topGenerales = res.generalesPorConcepto.slice(0, 8);

  return (
    <>
      <div style={F.grilla(compu, 5)}>
        <Tarjeta
          label="Facturado del mes"
          valor={fmtPlata(numeros.facturado)}
          sub={`${numeros.cantTrabajos} ${numeros.cantTrabajos === 1 ? "trabajo" : "trabajos"}`}
          onClick={() => alternar("facturado")}
          abierta={abierta === "facturado"}
        />
        <Tarjeta
          onClick={() => alternar("gastos")}
          abierta={abierta === "gastos"}
          label="Gastos del mes"
          valor={fmtPlata(numeros.gastosTotal)}
          color={rojo}
          sub={`Solo generales · ${res.detalleGastos.length} ${res.detalleGastos.length === 1 ? "gasto" : "gastos"}`}
        />
        <Tarjeta
          label="Ganancia neta"
          valor={fmtPlata(numeros.ganancia)}
          color={numeros.ganancia >= 0 ? verde : rojo}
          sub={`${fmtHoras(numeros.horasMs)} trabajadas · mano de obra ${porHora(numeros.manoObra, numeros.horasMs) != null ? `${fmtPlata(porHora(numeros.manoObra, numeros.horasMs))}/h` : "-"}`}
        />
        <div style={F.card}>
          <p style={F.tarjetaLabel}>Punto de equilibrio</p>
          <Equilibrio titulo="Negocio" detalle="generales + Hayden" e={eq.negocio} />
          <Equilibrio titulo="Socios" detalle="generales + Hayden + Titus" e={eq.socios} />
        </div>
        <Tarjeta
          label="Esperado del mes"
          valor={fmtPlata(totalEsperado)}
          sub={`Facturado + ${esp.trabajos.length} en el taller + ${esp.turnos.length} turnos`}
          onClick={() => alternar("esperado")}
          abierta={abierta === "esperado"}
        />
      </div>

      {abierta === "facturado" && <DetalleFacturado res={res} onAbrirAuto={onAbrirAuto} />}
      {abierta === "gastos" && <DetalleGastos res={res} />}
      {abierta === "esperado" && <DetalleEsperado numeros={numeros} esperado={esp} total={totalEsperado} onAbrirAuto={onAbrirAuto} />}
      {abierta && <div style={{ height: 12 }} />}

      <div style={F.grilla(compu, 2)}>
        <Reparto mes={mes} fila={fila} alertas={alertas} />
        <CajasResumen cajas={cajas} numeros={numeros} porCobrar={porCobrar} onVer={() => irA("cajas")} />
      </div>

      <div style={F.grilla(compu, 2)}>
        <Card titulo="De dónde viene la ganancia">
          <Tabla
            minWidth={460}
            vacio="No hay autos entregados este mes."
            filas={res.porTipo}
            columnas={[
              {
                titulo: "Tipo",
                render: (t) => (
                  <div style={{ minWidth: 120 }}>
                    <div>{nombreTipo(t.tipoId)}</div>
                    <div style={{ ...F.barra, height: 4, marginTop: 4 }}>
                      <div style={F.barraRelleno((t.manoObra / maxTipo) * 100, COLORS.accent)} />
                    </div>
                  </div>
                ),
              },
              { titulo: "Cant.", derecha: true, render: (t) => t.cantidad },
              { titulo: "Horas", derecha: true, render: (t) => fmtHoras(t.horasMs) },
              { titulo: "$ / hora", derecha: true, render: (t) => fmtPlata(porHora(t.manoObra, t.horasMs)) },
              { titulo: "Mano de obra", derecha: true, render: (t) => fmtPlata(t.manoObra) },
            ]}
          />
          {numeros.repAbsorbidos > 0 && (
            <Fila texto="Lo que absorbe el taller en los autos" valor={fmtPlata(-numeros.repAbsorbidos)} color={rojo} />
          )}
          <Fila texto="Gastos generales" valor={fmtPlata(-numeros.generales)} color={rojo} />
          <Fila texto={<b>Ganancia neta</b>} valor={fmtPlata(numeros.ganancia)} color={numeros.ganancia >= 0 ? verde : rojo} />
        </Card>

        <Card
          titulo="Gastos generales"
          accion={<button type="button" style={F.btnChico} onClick={() => irA("gastos", { tipo: "general" })}>Ver todos</button>}
        >
          {topGenerales.length === 0 && <p style={F.tarjetaSub}>No hay gastos generales este mes.</p>}
          {topGenerales.map((g) => (
            <Fila key={g.concepto} texto={g.concepto} sub={g.cantidad > 1 ? `${g.cantidad} gastos` : null} valor={fmtPlata(g.total)} />
          ))}
          {res.generalesPorConcepto.length > topGenerales.length && (
            <p style={{ ...F.tarjetaSub, marginTop: 8 }}>y {res.generalesPorConcepto.length - topGenerales.length} conceptos más</p>
          )}
          <Fila texto={<b>Total</b>} valor={fmtPlata(numeros.generales)} color={rojo} />
        </Card>
      </div>

      <Card
        titulo="Autos entregados en el mes"
        accion={res.autos.length > 0 && <span style={F.tarjetaSub}>Estadía promedio del mes {fmtDias(res.numeros.estadiaPromedioMs)}</span>}
      >
        <Tabla
          minWidth={840}
          conTotal
          vacio="Todavía no se entregó ningún auto este mes."
          filas={res.autos}
          onFila={(a) => onAbrirAuto?.(a.id)}
          columnas={[
            { titulo: "Entrega", render: (a) => fmtFechaCorta(new Date(new Date(a.fecha_egreso).getTime() - 3 * 3600000).toISOString()), total: "Total" },
            { titulo: "Auto", render: (a) => [a.patente?.toUpperCase(), a.modelo].filter(Boolean).join(" · ") },
            { titulo: "Trabajos", render: (a) => a.resumen },
            { titulo: "Estadía", derecha: true, render: (a) => fmtEstadiaCorta(a.estadiaMs) },
            { titulo: "Horas", derecha: true, render: (a) => fmtHoras(a.horasMs), total: fmtHoras(res.numeros.horasMs) },
            { titulo: "Mano de obra", derecha: true, render: (a) => fmtPlata(a.manoObra), total: fmtPlata(res.numeros.manoObra) },
            { titulo: "Repuestos", derecha: true, render: (a) => fmtPlata(a.repCobrados), total: fmtPlata(res.numeros.repCobrados) },
            { titulo: "Total", derecha: true, render: (a) => fmtPlata(a.total), total: fmtPlata(res.numeros.facturado) },
          ]}
        />
      </Card>
    </>
  );
}
