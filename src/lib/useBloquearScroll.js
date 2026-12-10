import { useEffect } from "react";

// Con un menú o modal abierto, la pantalla de atrás no se tiene que mover.
// Se cuentan los abiertos (puede haber uno arriba de otro): el fondo se
// bloquea con el primero y se libera al cerrar el último, en el mismo lugar
// donde estaba.
//
// "overflow: hidden" solo no alcanza en el iPhone: si lo de adelante no tiene
// nada para scrollear (p. ej. el menú ☰ de Caja), el gesto pasa al fondo. Por
// eso además se frena el gesto cuando no hay nada que mover adentro de la
// capa. Toda capa que use este hook lleva el atributo data-capa.

let abiertos = 0;
let previo = null;
let inicio = null; // { x, y, el } del dedo

// ¿Hay algo adentro de la capa (y debajo del dedo) que se pueda mover hacia ahí?
function puedeMoverse(el, dx, dy) {
  const vertical = Math.abs(dy) >= Math.abs(dx);
  for (let n = el; n instanceof Element; n = n.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(n);
    if (vertical && /auto|scroll/.test(overflowY) && n.scrollHeight > n.clientHeight) {
      if (dy > 0 ? n.scrollTop > 0 : n.scrollTop + n.clientHeight < n.scrollHeight - 1) return true;
    }
    if (!vertical && /auto|scroll/.test(overflowX) && n.scrollWidth > n.clientWidth) return true;
    if (n.hasAttribute("data-capa")) return false;
  }
  return false;
}

function onStart(e) {
  const t = e.touches[0];
  inicio = e.touches.length === 1 ? { x: t.clientX, y: t.clientY, el: e.target } : null;
}

function onMove(e) {
  if (!inicio || e.touches.length !== 1 || !e.cancelable) return;
  // Con el teclado abierto el iPhone necesita poder correr la vista para
  // llegar a lo que quedó tapado.
  const vv = window.visualViewport;
  if (vv && window.innerHeight - vv.height > 120) return;
  const t = e.touches[0];
  const dx = t.clientX - inicio.x, dy = t.clientY - inicio.y;
  if (dx === 0 && dy === 0) return;
  if (!puedeMoverse(inicio.el, dx, dy)) e.preventDefault();
}

function bloquear() {
  const html = document.documentElement;
  const barra = window.innerWidth - html.clientWidth; // en la compu: que no salte al irse la barra
  previo = { overflow: html.style.overflow, padding: document.body.style.paddingRight };
  html.style.overflow = "hidden";
  if (barra > 0) document.body.style.paddingRight = `${barra}px`;
  window.addEventListener("touchstart", onStart, { passive: true });
  window.addEventListener("touchmove", onMove, { passive: false });
}

function liberar() {
  document.documentElement.style.overflow = previo.overflow;
  document.body.style.paddingRight = previo.padding;
  previo = null;
  inicio = null;
  window.removeEventListener("touchstart", onStart);
  window.removeEventListener("touchmove", onMove);
}

export function useBloquearScroll(activo = true) {
  useEffect(() => {
    if (!activo) return undefined;
    abiertos += 1;
    if (abiertos === 1) bloquear();
    return () => {
      abiertos -= 1;
      if (abiertos === 0) liberar();
    };
  }, [activo]);
}
