import { useEffect, useRef, useState } from "react";
import { COLORS, F } from "../../styles";
import { fmtPlata } from "../../lib/finanzas";

// Grupos de cajas (etapa 14), como la Caja de Titus: cada grupo con su título
// y su total; cada caja, una tarjeta cuadrada con el nombre y el saldo grande
// (negativo en rojo).
//
// ARRASTRAR para cambiar el orden o pasar de grupo: en la compu, con el mouse
// (se arranca al moverlo unos px); en el celular, MANTENIENDO APRETADO medio
// segundo (si el dedo se mueve antes, es scroll y no pasa nada). Se suelta
// sobre otra tarjeta (queda antes de ella) o sobre el espacio del grupo (va al
// final). Las tarjetas "calculadas" (Nos deben) no se arrastran.

const MANTENER_MS = 450;
const MOVER_MOUSE = 6;
const MOVER_DEDO = 10;

function useArrastre(onSoltar) {
  const [arrastre, setArrastre] = useState(null); // { id, nombre, valor, x, y, ancho }
  const [destino, setDestino] = useState(null); // { grupoId, antesDe }
  const inicio = useRef(null); // { id, card, x, y, tipo, timer, rect }
  const evitarClick = useRef(false);
  const vivo = useRef({ arrastre: null, destino: null });
  useEffect(() => {
    vivo.current = { arrastre, destino };
  });

  useEffect(() => {
    const destinoEn = (x, y) => {
      const el = document.elementFromPoint(x, y);
      const card = el?.closest?.("[data-caja-id]");
      if (card && card.dataset.cajaId) return { grupoId: card.dataset.grupoId, antesDe: card.dataset.cajaId };
      const grupo = el?.closest?.("[data-grupo-drop]");
      if (grupo) return { grupoId: grupo.dataset.grupoDrop, antesDe: null };
      return null;
    };
    const arrancar = (x, y) => {
      const i = inicio.current;
      if (!i) return;
      clearTimeout(i.timer);
      evitarClick.current = true;
      setArrastre({ id: i.id, nombre: i.card.nombre, valor: i.card.valor, x, y, ancho: i.rect.width, dx: i.x - i.rect.left, dy: i.y - i.rect.top });
      navigator.vibrate?.(20);
    };
    const mover = (x, y, e) => {
      const i = inicio.current;
      if (!i) return;
      if (!vivo.current.arrastre) {
        const lejos = Math.hypot(x - i.x, y - i.y);
        if (i.tipo === "mouse" && lejos > MOVER_MOUSE) arrancar(x, y);
        else if (i.tipo === "touch" && lejos > MOVER_DEDO) {
          clearTimeout(i.timer); // se movió antes: es scroll
          inicio.current = null;
        }
        return;
      }
      if (e?.cancelable) e.preventDefault(); // arrastrando con el dedo: que no scrollee
      setArrastre((a) => (a ? { ...a, x, y } : a));
      setDestino(destinoEn(x, y));
    };
    const soltar = () => {
      const i = inicio.current;
      if (i) clearTimeout(i.timer);
      inicio.current = null;
      const { arrastre: a, destino: d } = vivo.current;
      if (a && d && d.antesDe !== a.id) onSoltar(a.id, d.grupoId, d.antesDe);
      setArrastre(null);
      setDestino(null);
      // El click que el navegador manda al soltar no tiene que abrir la caja.
      setTimeout(() => (evitarClick.current = false), 50);
    };
    const mm = (e) => mover(e.clientX, e.clientY, e);
    const tm = (e) => mover(e.touches[0].clientX, e.touches[0].clientY, e);
    window.addEventListener("mousemove", mm);
    window.addEventListener("mouseup", soltar);
    window.addEventListener("touchmove", tm, { passive: false });
    window.addEventListener("touchend", soltar);
    window.addEventListener("touchcancel", soltar);
    inicio.arrancar = arrancar;
    return () => {
      window.removeEventListener("mousemove", mm);
      window.removeEventListener("mouseup", soltar);
      window.removeEventListener("touchmove", tm);
      window.removeEventListener("touchend", soltar);
      window.removeEventListener("touchcancel", soltar);
    };
  }, [onSoltar]);

  // Handlers para cada tarjeta arrastrable.
  function agarre(card) {
    const empezar = (x, y, tipo, el) => {
      const rect = el.getBoundingClientRect();
      inicio.current = { id: card.id, card, x, y, tipo, rect, timer: null };
      if (tipo === "touch") inicio.current.timer = setTimeout(() => inicio.arrancar?.(x, y), MANTENER_MS);
    };
    return {
      onMouseDown: (e) => {
        if (e.button !== 0) return;
        empezar(e.clientX, e.clientY, "mouse", e.currentTarget);
      },
      onTouchStart: (e) => {
        if (e.touches.length !== 1) return;
        empezar(e.touches[0].clientX, e.touches[0].clientY, "touch", e.currentTarget);
      },
      onContextMenu: (e) => e.preventDefault(), // sin el menú del navegador al mantener apretado
    };
  }

  return { arrastre, destino, agarre, evitarClick };
}

const tarjeta = (extra) => ({
  position: "relative",
  minWidth: 0,
  background: COLORS.card,
  border: `1px solid ${COLORS.cardBorder}`,
  borderRadius: 14,
  padding: "10px 12px 12px",
  cursor: "pointer",
  userSelect: "none",
  WebkitUserSelect: "none",
  WebkitTouchCallout: "none",
  boxSizing: "border-box",
  ...extra,
});

function CajaTarjeta({ card, grupoId, arrastrando, marcada, agarre, onAbrir, onMenu, evitarClick }) {
  return (
    <div
      data-caja-id={card.virtual ? "" : card.id}
      data-grupo-id={grupoId}
      {...(card.virtual ? {} : agarre(card))}
      onClick={() => !evitarClick.current && onAbrir(card)}
      title={card.virtual ? card.nombre : `${card.nombre} — tocá para ver sus movimientos; arrastrá para moverla`}
      style={tarjeta({
        opacity: arrastrando ? 0.35 : 1,
        borderColor: marcada ? COLORS.accent : COLORS.cardBorder,
        boxShadow: marcada ? `-3px 0 0 ${COLORS.accent}` : "none",
        borderStyle: card.virtual ? "dashed" : "solid",
      })}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <span
          style={{
            flex: 1,
            minWidth: 0,
            fontSize: 12,
            fontWeight: 700,
            color: COLORS.textDim,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {card.nombre}
        </span>
        {!card.virtual && onMenu && (
          <button
            type="button"
            aria-label={`Opciones de ${card.nombre}`}
            onClick={(e) => {
              e.stopPropagation();
              onMenu(card);
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            style={{
              flexShrink: 0,
              background: "none",
              border: "none",
              color: COLORS.textFaint,
              fontSize: 16,
              lineHeight: 1,
              padding: "0 2px",
              cursor: "pointer",
              fontFamily: "inherit",
            }}
          >
            ⋯
          </button>
        )}
      </div>
      <div
        style={{
          ...F.num,
          fontSize: 19,
          fontWeight: 900,
          marginTop: 6,
          color: card.valor < 0 ? COLORS.danger : COLORS.text,
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {fmtPlata(card.valor)}
      </div>
      {card.sub && (
        <div style={{ fontSize: 11, color: COLORS.textFaint, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {card.sub}
        </div>
      )}
    </div>
  );
}

// grupos: [{ id, nombre, cards: [{ id, nombre, valor, sub, virtual }] }]
export default function GruposCajas({ compu, grupos, onAbrir, onMenu, onMenuGrupo, onSoltar }) {
  const { arrastre, destino, agarre, evitarClick } = useArrastre(onSoltar);
  const columnas = compu ? 7 : 2;

  return (
    <div data-no-swipe>
      {grupos.map((g) => {
        const total = g.cards.reduce((a, c) => a + c.valor, 0);
        const dropAca = arrastre && destino?.grupoId === g.id && !destino.antesDe;
        return (
          <div key={g.id} style={{ marginBottom: 18 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 8, whiteSpace: "nowrap" }}>
              <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: 1.2, color: COLORS.textFaint, textTransform: "uppercase", flexShrink: 0 }}>
                {g.nombre}
              </span>
              <span style={{ ...F.num, fontSize: 13, fontWeight: 800, color: total < 0 ? COLORS.danger : COLORS.text, overflow: "hidden", textOverflow: "ellipsis" }}>
                {fmtPlata(total)}
              </span>
              {onMenuGrupo && (
                <button
                  type="button"
                  aria-label={`Opciones del grupo ${g.nombre}`}
                  onClick={() => onMenuGrupo(g)}
                  style={{ background: "none", border: "none", color: COLORS.textFaint, fontSize: 16, cursor: "pointer", padding: "0 4px", fontFamily: "inherit" }}
                >
                  ⋯
                </button>
              )}
            </div>
            <div
              data-grupo-drop={g.id}
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(${columnas}, minmax(0, 1fr))`,
                gap: 10,
                minHeight: 64,
                borderRadius: 14,
                outline: dropAca ? `2px dashed ${COLORS.accent}` : "none",
                outlineOffset: 3,
              }}
            >
              {g.cards.map((c) => (
                <CajaTarjeta
                  key={c.id}
                  card={c}
                  grupoId={g.id}
                  arrastrando={arrastre?.id === c.id}
                  marcada={arrastre && destino?.antesDe === c.id && arrastre.id !== c.id}
                  agarre={agarre}
                  onAbrir={onAbrir}
                  onMenu={onMenu}
                  evitarClick={evitarClick}
                />
              ))}
              {g.cards.length === 0 && (
                <div style={{ gridColumn: "1 / -1", fontSize: 13, color: COLORS.textFaint, padding: "18px 4px" }}>
                  Grupo vacío: arrastrá una caja acá o usá "Mover a…".
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* La tarjeta que viaja con el dedo / el mouse. */}
      {arrastre && (
        <div
          style={tarjeta({
            position: "fixed",
            left: arrastre.x - arrastre.dx,
            top: arrastre.y - arrastre.dy,
            width: arrastre.ancho,
            zIndex: 500,
            pointerEvents: "none",
            borderColor: COLORS.accent,
            boxShadow: "0 10px 30px rgba(0,0,0,.18)",
            transform: "rotate(-2deg)",
          })}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: COLORS.textDim, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {arrastre.nombre}
          </div>
          <div style={{ ...F.num, fontSize: 19, fontWeight: 900, marginTop: 6, color: arrastre.valor < 0 ? COLORS.danger : COLORS.text }}>
            {fmtPlata(arrastre.valor)}
          </div>
        </div>
      )}
    </div>
  );
}
