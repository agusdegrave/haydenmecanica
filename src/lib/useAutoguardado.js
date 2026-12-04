import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import { conLimite, LIMITE_FOTO_MS } from "./imagen";
import { claveItem } from "./checklistPeritaje";

// Guardado automático del peritaje en borrador.
//
// Cada toque queda primero en una "cola" que también se copia al
// localStorage del celular; después se manda a la base (agrupado, a los
// ~400 ms). Si no hay señal o la app se cierra, lo pendiente no se pierde:
// se reintenta solo cada 5 s y al volver a abrir el peritaje.
//
// - guardarItem(fila): fila de peritaje_items (seccion, item, valor, ...).
// - guardarCampos({ km, nivel_nafta, ... }): columnas de `peritajes`.
// - estado: "ok" | "guardando" | "error".
// - guardarYa(): manda todo lo pendiente; devuelve true si quedó todo guardado.

function claveStorage(peritajeId) {
  return `hayden-peritaje-pendiente-${peritajeId}`;
}

export function leerPendientes(peritajeId) {
  try {
    const raw = localStorage.getItem(claveStorage(peritajeId));
    const p = raw ? JSON.parse(raw) : null;
    return { items: p?.items || {}, campos: p?.campos || {} };
  } catch {
    return { items: {}, campos: {} };
  }
}

function hayPendientes(p) {
  return Object.keys(p.items).length > 0 || Object.keys(p.campos).length > 0;
}

function crearGuardador(peritajeId) {
  const pend = leerPendientes(peritajeId);
  let timer = null;
  let enVuelo = null;
  let avisar = () => {};
  let estado = hayPendientes(pend) ? "guardando" : "ok";

  function setEstado(e) {
    estado = e;
    avisar(e);
  }

  function persistir() {
    try {
      if (hayPendientes(pend)) localStorage.setItem(claveStorage(peritajeId), JSON.stringify(pend));
      else localStorage.removeItem(claveStorage(peritajeId));
    } catch {
      /* sin lugar en el celular: igual queda en memoria */
    }
  }

  function programar(ms) {
    clearTimeout(timer);
    timer = setTimeout(enviar, ms);
  }

  async function enviar() {
    clearTimeout(timer);
    if (enVuelo) await enVuelo.catch(() => {});

    const items = { ...pend.items };
    const campos = { ...pend.campos };
    if (!hayPendientes({ items, campos })) {
      setEstado("ok");
      return true;
    }

    setEstado("guardando");
    const tarea = (async () => {
      const filas = Object.values(items);
      if (filas.length > 0) {
        const { error } = await conLimite(
          supabase.from("peritaje_items").upsert(filas, { onConflict: "peritaje_id,seccion,item" }),
          LIMITE_FOTO_MS,
          "Sin conexión"
        );
        if (error) throw error;
      }
      if (Object.keys(campos).length > 0) {
        const { error } = await conLimite(
          supabase.from("peritajes").update(campos).eq("id", peritajeId),
          LIMITE_FOTO_MS,
          "Sin conexión"
        );
        if (error) throw error;
      }
    })();
    enVuelo = tarea;

    try {
      await tarea;
      // Se sacan de la cola solo los que no cambiaron mientras se enviaban.
      for (const [k, fila] of Object.entries(items)) {
        if (pend.items[k] === fila) delete pend.items[k];
      }
      for (const [c, v] of Object.entries(campos)) {
        if (pend.campos[c] === v) delete pend.campos[c];
      }
      persistir();
      if (hayPendientes(pend)) {
        programar(300);
        return false;
      }
      setEstado("ok");
      return true;
    } catch (err) {
      console.error("No se pudo guardar el peritaje", err);
      setEstado("error");
      programar(5000);
      return false;
    } finally {
      if (enVuelo === tarea) enVuelo = null;
    }
  }

  function guardarItem(fila) {
    // Todas las filas con las mismas columnas (un upsert de varias filas lo exige).
    pend.items[claveItem(fila.seccion, fila.item)] = {
      peritaje_id: peritajeId,
      seccion: fila.seccion,
      item: fila.item,
      valor: fila.valor ?? null,
      porcentaje: fila.porcentaje ?? null,
      numero: fila.numero ?? null,
      nota: fila.nota ?? null,
      foto_url: fila.foto_url ?? null,
    };
    persistir();
    setEstado("guardando");
    programar(400);
  }

  function guardarCampos(campos) {
    Object.assign(pend.campos, campos);
    persistir();
    setEstado("guardando");
    programar(600);
  }

  function alOcultar() {
    if (document.visibilityState === "hidden") enviar();
  }

  return {
    estadoInicial: () => estado,
    guardarItem,
    guardarCampos,
    enviar,
    iniciar(fn) {
      avisar = fn;
      // Lo que quedó sin guardar la vez anterior se manda apenas se abre.
      if (hayPendientes(pend)) programar(0);
      document.addEventListener("visibilitychange", alOcultar);
    },
    detener() {
      avisar = () => {};
      document.removeEventListener("visibilitychange", alOcultar);
      clearTimeout(timer);
      // Al salir de la pantalla se intenta mandar lo pendiente (y si no se
      // puede, queda en el celular para la próxima vez que se abra).
      if (hayPendientes(pend)) enviar();
    },
  };
}

export function useAutoguardado(peritajeId) {
  const [g] = useState(() => crearGuardador(peritajeId));
  const [estado, setEstado] = useState(() => g.estadoInicial());

  useEffect(() => {
    g.iniciar(setEstado);
    return () => g.detener();
  }, [g]);

  return { estado, guardarItem: g.guardarItem, guardarCampos: g.guardarCampos, guardarYa: g.enviar };
}
