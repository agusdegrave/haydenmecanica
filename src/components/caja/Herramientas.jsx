import { useEffect, useRef, useState } from "react";
import { S, COLORS } from "../../styles";
import { useBloquearScroll } from "../../lib/useBloquearScroll";

// Barra de herramientas de la pestaña Caja (como la de Titus): buscador a la
// izquierda y los botones a la derecha, con "+ Nuevo movimiento" (gastos,
// cobros, otros ingresos) como el principal. En el celular no hay barra: todo
// va en el menú ☰ del encabezado y las cajas quedan directo debajo de los
// chicos que se deslizan de costado (el principal va fijo abajo).

const Icono = ({ children }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const ILista = () => (
  <Icono>
    <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />
  </Icono>
);
const IFlechas = () => (
  <Icono>
    <path d="M7 7h13l-4-4M17 17H4l4 4" />
  </Icono>
);
const IPersona = () => (
  <Icono>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 11h6" />
  </Icono>
);
const IBandera = () => (
  <Icono>
    <path d="M5 21V4M5 4h11l-2 4 2 4H5" />
  </Icono>
);
const ICaja = () => (
  <Icono>
    <rect x="3.5" y="6" width="17" height="13" rx="2.5" />
    <path d="M12 10v5M9.5 12.5h5" />
  </Icono>
);
const IBuscar = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);

// Pestañas Caja | Arqueos, con un globito con los arqueos pendientes de aprobación.
export function PestanasCaja({ tab, onTab, arqueosPendientes }) {
  return (
    <div style={{ display: "inline-flex", borderRadius: 10, border: `1px solid ${COLORS.cardBorder}`, overflow: "hidden", marginBottom: 12 }}>
      {["caja", "arqueos"].map((t) => (
        <button
          key={t}
          type="button"
          onClick={() => onTab(t)}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            height: 36,
            padding: "0 16px",
            border: "none",
            background: tab === t ? COLORS.accent : COLORS.card,
            color: tab === t ? "#fff" : COLORS.textDim,
            fontSize: 13,
            fontWeight: 800,
            cursor: "pointer",
            fontFamily: "inherit",
          }}
        >
          {t === "caja" ? "Caja" : "Arqueos"}
          {t === "arqueos" && arqueosPendientes > 0 && (
            <span
              title={`${arqueosPendientes} arqueo${arqueosPendientes === 1 ? "" : "s"} pendiente${arqueosPendientes === 1 ? "" : "s"} de aprobación`}
              style={{
                minWidth: 18,
                height: 18,
                padding: "0 5px",
                borderRadius: 9,
                background: tab === t ? "#fff" : COLORS.accent,
                color: tab === t ? COLORS.accent : "#fff",
                fontSize: 11,
                fontWeight: 900,
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {arqueosPendientes}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function Boton({ icono: I, texto, onClick, compu }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={texto}
      aria-label={texto}
      style={{
        flexShrink: 0,
        display: "inline-flex",
        flexDirection: compu ? "row" : "column",
        alignItems: "center",
        justifyContent: "center",
        gap: compu ? 6 : 3,
        height: compu ? 36 : 56,
        minWidth: compu ? 0 : 68,
        padding: compu ? "0 12px" : "0 6px",
        borderRadius: 10,
        border: `1px solid ${COLORS.cardBorder}`,
        background: COLORS.card,
        color: COLORS.text,
        fontSize: compu ? 13 : 10.5,
        fontWeight: 700,
        cursor: "pointer",
        fontFamily: "inherit",
        whiteSpace: "nowrap",
      }}
    >
      <I />
      <span>{texto}</span>
    </button>
  );
}

// "⋯": lo que se usa poco (nuevo grupo).
function MenuMas({ items }) {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!abierto) return;
    const cerrar = (e) => {
      if (!ref.current?.contains(e.target)) setAbierto(false);
    };
    document.addEventListener("mousedown", cerrar);
    document.addEventListener("touchstart", cerrar);
    return () => {
      document.removeEventListener("mousedown", cerrar);
      document.removeEventListener("touchstart", cerrar);
    };
  }, [abierto]);
  return (
    <div ref={ref} style={{ position: "relative", flexShrink: 0 }}>
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-label="Más acciones"
        title="Más acciones"
        style={{ height: 36, width: 36, borderRadius: 10, border: `1px solid ${COLORS.cardBorder}`, background: COLORS.card, color: COLORS.text, fontSize: 18, cursor: "pointer", fontFamily: "inherit" }}
      >
        ⋯
      </button>
      {abierto && (
        <div style={{ position: "absolute", right: 0, top: "calc(100% + 4px)", zIndex: 60, minWidth: 170, background: COLORS.card, border: `1px solid ${COLORS.cardBorder}`, borderRadius: 10, padding: 4, boxShadow: "0 8px 24px rgba(0,0,0,.15)" }}>
          {items.map((it) => (
            <button
              key={it.texto}
              type="button"
              onClick={() => {
                setAbierto(false);
                it.onClick();
              }}
              style={{ display: "block", width: "100%", textAlign: "left", padding: "9px 10px", background: "none", border: "none", color: COLORS.text, fontSize: 13, fontWeight: 600, cursor: "pointer", borderRadius: 8, fontFamily: "inherit" }}
            >
              {it.texto}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Herramientas({
  compu,
  buscar,
  onBuscar,
  encontradas,
  onAbrirUnica,
  onMovimientos,
  onTransferir,
  onRetiro,
  onSaldoInicial,
  onNuevaCaja,
  onNuevoGrupo,
  onManual,
}) {
  const buscando = buscar.trim() !== "";
  const buscador = (
    <div style={{ position: "relative", width: 280, flexShrink: 0 }}>
      <span style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: COLORS.textFaint, display: "flex" }}>
        <IBuscar />
      </span>
      <input
        value={buscar}
        onChange={(e) => onBuscar(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && buscando && encontradas === 1) onAbrirUnica();
          if (e.key === "Escape") onBuscar("");
        }}
        placeholder="Buscar caja…"
        style={{ ...S.input, height: 36, minHeight: 0, padding: "0 30px 0 32px", fontSize: 14 }}
      />
      {buscar && (
        <button
          type="button"
          onClick={() => onBuscar("")}
          aria-label="Borrar la búsqueda"
          style={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: COLORS.textFaint, fontSize: 16, cursor: "pointer" }}
        >
          ×
        </button>
      )}
    </div>
  );
  const botones = (
    <>
      <Boton compu={compu} icono={ILista} texto="Movimientos" onClick={onMovimientos} />
      <Boton compu={compu} icono={IFlechas} texto="Transferir" onClick={onTransferir} />
      <Boton compu={compu} icono={IPersona} texto="Retiro de socio" onClick={onRetiro} />
      <Boton compu={compu} icono={IBandera} texto="Saldo inicial" onClick={onSaldoInicial} />
      <Boton compu={compu} icono={ICaja} texto="Nueva caja" onClick={onNuevaCaja} />
    </>
  );

  if (compu) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap", marginBottom: 16 }}>
        {buscador}
        {buscando && (
          <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", fontSize: 12, color: COLORS.textFaint }}>
            {encontradas === 0 ? "Ninguna caja coincide." : encontradas === 1 ? "Enter para ver sus movimientos" : `${encontradas} cajas`}
          </span>
        )}
        <div style={{ flex: 1 }} />
        {botones}
        <button
          type="button"
          onClick={onManual}
          style={{ flexShrink: 0, height: 36, padding: "0 14px", borderRadius: 10, border: "none", background: COLORS.accent, color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}
        >
          + Nuevo movimiento
        </button>
        <MenuMas items={[{ texto: "Nuevo grupo", onClick: onNuevoGrupo }]} />
      </div>
    );
  }

  // Celular: nada (las acciones están en el menú ☰ del encabezado).
  return null;
}

// ── Celular ────────────────────────────────────────────────────────────────
// Botón ☰ del encabezado y el menú que sube desde abajo con todas las acciones.

export function BotonMenuCaja({ onClick }) {
  return (
    <button type="button" style={S.iconoBtn} onClick={onClick} aria-label="Opciones de caja" title="Opciones de caja">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    </button>
  );
}

const IMas = () => (
  <Icono>
    <path d="M12 5v14M5 12h14" />
  </Icono>
);
const IArqueo = () => (
  <Icono>
    <rect x="4" y="3.5" width="16" height="17" rx="2.5" />
    <path d="M8.5 12.5l2.5 2.5 4.5-5" />
  </Icono>
);
const IReloj = () => (
  <Icono>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Icono>
);
const IGrupo = () => (
  <Icono>
    <rect x="3.5" y="4" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="4" width="7" height="7" rx="1.5" />
    <rect x="3.5" y="14" width="7" height="7" rx="1.5" />
    <path d="M17 14.5v6M14 17.5h6" />
  </Icono>
);

const OPCIONES_MENU_CAJA = [
  { id: "nuevo", texto: "Nuevo movimiento", icono: IMas },
  { id: "arqueo", texto: "Hacer arqueo", icono: IArqueo },
  { id: "transferencia", texto: "Transferir", icono: IFlechas },
  { id: "retiro_socio", texto: "Retiro de socio", icono: IPersona },
  { id: "movimientos", texto: "Movimientos", icono: ILista },
  { id: "arqueos", texto: "Arqueos", icono: IReloj },
  { id: "saldo_inicial", texto: "Saldo inicial", icono: IBandera },
  { id: "caja", texto: "Nueva caja", icono: ICaja },
  { id: "grupo", texto: "Nuevo grupo", icono: IGrupo },
];

export function MenuCajaCelu({ arqueosPendientes, onElegir, onClose }) {
  useBloquearScroll();
  return (
    <div style={S.modalOverlay} data-no-swipe data-capa onClick={onClose}>
      <div style={{ ...S.modalSheet, padding: "8px 8px", paddingBottom: "calc(10px + env(safe-area-inset-bottom))" }} onClick={(e) => e.stopPropagation()}>
        <div style={{ width: 36, height: 4, borderRadius: 2, background: COLORS.cardBorder, margin: "4px auto 8px" }} />
        {OPCIONES_MENU_CAJA.map((o) => {
          const I = o.icono;
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => onElegir(o.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                width: "100%",
                minHeight: 48,
                padding: "0 12px",
                background: "none",
                border: "none",
                borderRadius: 10,
                color: o.id === "nuevo" ? COLORS.accent : COLORS.text,
                fontSize: 15,
                fontWeight: 700,
                textAlign: "left",
                cursor: "pointer",
                fontFamily: "inherit",
                whiteSpace: "nowrap",
              }}
            >
              <span style={{ display: "flex", color: o.id === "nuevo" ? COLORS.accent : COLORS.textDim }}>
                <I />
              </span>
              <span style={{ flex: 1 }}>{o.texto}</span>
              {o.id === "arqueos" && arqueosPendientes > 0 && (
                <span
                  title={`${arqueosPendientes} arqueo${arqueosPendientes === 1 ? "" : "s"} pendiente${arqueosPendientes === 1 ? "" : "s"} de aprobación`}
                  style={{ minWidth: 20, height: 20, padding: "0 6px", borderRadius: 10, background: COLORS.accent, color: "#fff", fontSize: 11.5, fontWeight: 900, display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                >
                  {arqueosPendientes}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
