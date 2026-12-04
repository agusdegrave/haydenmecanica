import { useCallback, useEffect, useRef, useState } from "react";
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
// - guardarItem(fila): fila completa de peritaje_items (sin id).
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

export function useAutoguardado(peritajeId) {
  const pend = useRef(leerPendientes(peritajeId));
  const [estado, setEstado] = useState(() => (hayPendientes(pend.current) ? "guardando" : "ok"));
  const timer = useRef(null);
  const enVuelo = useRef(null); // promesa del envío en curso

  const persistir = useCallback(() => {
    try {
      if (hayPendientes(pend.current)) localStorage.setItem(claveStorage(peritajeId), JSON.stringify(pend.current));
      else localStorage.removeItem(claveStorage(peritajeId));
    } catch {
      /* sin lugar en el celular: igual queda en memoria */
    }
  }, [peritajeId]);

  const enviar = useCallback(async () => {
    clearTimeout(timer.current);
    if (enVuelo.current) await enVuelo.current.catch(() => {});

    const items = { ...pend.current.items };
    const campos = { ...pend.current.campos };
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
    enVuelo.current = tarea;

    try {
      await tarea;
      // Se sacan de la cola solo los que no cambiaron mientras se enviaban.
      for (const [k, fila] of Object.entries(items)) {
        if (pend.current.items[k] === fila) delete pend.current.items[k];
      }
      for (const [c, v] of Object.entries(campos)) {
        if (pend.current.campos[c] === v) delete pend.current.campos[c];
      }
      persistir();
      if (hayPendientes(pend.current)) {
        timer.current = setTimeout(enviar, 300);
        return false;
      }
      setEstado("ok");
      return true;
    } catch (err) {
      console.error("No se pudo guardar el peritaje", err);
      setEstado("error");
      timer.current = setTimeout(enviar, 5000);
      return false;
    } finally {
      if (enVuelo.current === tarea) enVuelo.current = null;
    }
  }, [peritajeId, persistir]);

  const programar = useCallback(
    (ms) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(enviar, ms);
    },
    [enviar]
  );

  const guardarItem = useCallback(
    (fila) => {
      // Todas las filas con las mismas columnas (un upsert de varias filas lo exige).
      pend.current.items[claveItem(fila.seccion, fila.item)] = {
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
    },
    [peritajeId, persistir, programar]
  );

  const guardarCampos = useCallback(
    (campos) => {
      Object.assign(pend.current.campos, campos);
      persistir();
      setEstado("guardando");
      programar(600);
    },
    [persistir, programar]
  );

  useEffect(() => {
    // Lo que quedó sin guardar la vez anterior se manda apenas se abre.
    if (hayPendientes(pend.current)) programar(0);
    const alOcultar = () => {
      if (document.visibilityState === "hidden") enviar();
    };
    document.addEventListener("visibilitychange", alOcultar);
    return () => {
      document.removeEventListener("visibilitychange", alOcultar);
      clearTimeout(timer.current);
      // Al salir de la pantalla se intenta mandar lo pendiente (y si no se
      // puede, queda en el celular para la próxima).
      if (hayPendientes(pend.current)) enviar();
    };
  }, [enviar, programar]);

  return { estado, guardarItem, guardarCampos, guardarYa: enviar };
}
