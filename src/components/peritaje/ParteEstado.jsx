import { useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { S, COLORS } from "../../styles";
import {
  FOTOS_GENERALES,
  NIVELES_NAFTA,
  PARTE_A,
  KM_PROXIMO_SERVICE,
  claveItem,
} from "../../lib/checklistPeritaje";
import { BotonesChicos, DetalleItemModal, FilaItem, LineaProblema, Opciones } from "./Piezas";
import { OPCIONES_CRISTAL, OPCIONES_SINO, OPCIONES_SINO_INVERTIDO } from "../../lib/opcionesPeritaje";
import DaniosCarroceria from "./DaniosCarroceria";

// Pantalla 1 del peritaje: cómo entró el auto (fotos, km, nafta, daños,
// cristales, interior, radio y pertenencias).

function FotoGeneral({ g, foto, subiendo, onArchivo, onVer, soloLectura }) {
  const id = `foto-general-${g.tipo}`;
  const contenido = (
    <>
      {foto ? (
        <img src={foto.url} alt={g.label} style={S.fotoTileImg} />
      ) : (
        <>
          <span style={{ fontSize: 26 }}>📷</span>
          <span>{g.label} *</span>
        </>
      )}
      {foto && <span style={S.fotoTileEtiqueta}>{g.label}</span>}
      {subiendo && (
        <span style={{ ...S.fotoTileEtiqueta, top: 0, bottom: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          Subiendo...
        </span>
      )}
    </>
  );

  if (soloLectura) {
    return (
      <div style={{ ...S.fotoTile, borderStyle: "solid" }} onClick={() => foto && onVer(foto.url)}>
        {contenido}
      </div>
    );
  }
  return (
    <>
      <input
        id={id}
        type="file"
        accept="image/*"
        style={{ display: "none" }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onArchivo(file);
        }}
      />
      <label htmlFor={id} style={{ ...S.fotoTile, borderStyle: foto ? "solid" : "dashed", borderColor: foto ? COLORS.cardBorder : COLORS.accent }}>
        {contenido}
      </label>
    </>
  );
}

// Un ítem de la pantalla 1 en UN renglón: nombre + botones chicos a la
// derecha (Sí / No, Bien / Con detalle, − n +). Si tiene un detalle, debajo
// va la línea "📷 nota" que se toca para cargar foto y nota.
function ItemEntrada({ def, fila, cambiar, subiendo, onFoto, verFoto }) {
  const [detalleAbierto, setDetalleAbierto] = useState(false);

  if (def.tipo === "numero") {
    const n = fila?.numero ?? null;
    return (
      <FilaItem
        nombre={`${def.label} *`}
        derecha={
          <>
            <button type="button" style={S.botonChico(false)} onClick={() => cambiar({ numero: Math.max(0, (n ?? 1) - 1) })} aria-label="Uno menos">
              −
            </button>
            <span style={{ ...S.botonChico(n != null, COLORS.accent), cursor: "default" }}>{n ?? "-"}</span>
            <button type="button" style={S.botonChico(false)} onClick={() => cambiar({ numero: (n ?? 0) + 1 })} aria-label="Uno más">
              +
            </button>
          </>
        }
      />
    );
  }

  if (def.tipo === "texto") {
    return (
      <div style={S.itemBloque}>
        <label style={S.label}>{def.label}</label>
        <input
          style={S.input}
          value={fila?.nota || ""}
          onChange={(e) => cambiar({ nota: e.target.value })}
          placeholder="Anteojos de sol, cargador..."
        />
      </div>
    );
  }

  const cristal = def.tipo === "cristal";
  const base = cristal ? OPCIONES_CRISTAL : def.siPideFoto ? OPCIONES_SINO_INVERTIDO : OPCIONES_SINO;
  const opciones = base.map((op) => ({
    valor: op.valor,
    letra: op.label,
    color: op.color,
    ancho: cristal ? "auto" : undefined,
  }));
  const conDetalle = (cristal && fila?.valor === "regular") || (def.siPideFoto && fila?.valor === "si");
  const nota = fila?.nota?.trim();
  const falta = conDetalle && (!fila?.foto_url || (def.siPideFoto && !nota));
  const texto = !conDetalle
    ? null
    : !fila?.foto_url
      ? `📷 Falta la foto${nota ? ` · ${nota}` : ""}`
      : `📷 ${nota || (def.siPideFoto ? "Falta qué tiene y dónde" : "Agregar detalle")}`;

  function elegir(v) {
    cambiar({ valor: v });
    const pasaADetalle = (cristal && v === "regular") || (def.siPideFoto && v === "si");
    if (pasaADetalle && !conDetalle && !fila?.foto_url) setDetalleAbierto(true);
  }

  return (
    <>
      <FilaItem
        nombre={def.label}
        derecha={<BotonesChicos opciones={opciones} valor={fila?.valor} onElegir={elegir} />}
        debajo={texto && <LineaProblema color={COLORS.amber} texto={texto} falta={falta} onTocar={() => setDetalleAbierto(true)} />}
      />
      {detalleAbierto && (
        <DetalleItemModal
          titulo={def.label}
          conFoto
          fotoUrl={fila?.foto_url}
          subiendo={subiendo}
          onFoto={onFoto}
          nota={fila?.nota}
          onNota={(t) => cambiar({ nota: t })}
          placeholder={def.siPideFoto ? "Qué tiene y dónde *" : "Detalle (opcional)"}
          onVer={verFoto}
          onClose={() => setDetalleAbierto(false)}
        />
      )}
    </>
  );
}

export default function ParteEstado({ ctx }) {
  const { auto, peritaje, items, setItem, campos, setCampo, fotos, setFotos, subiendo, subir, verFoto, setErrorFoto } = ctx;

  const danios = fotos.filter((f) => f.tipo === "danio");

  async function fotoGeneral(tipo, file) {
    const url = await subir(`general-${tipo}`, file, tipo);
    if (!url) return;
    const existente = fotos.find((f) => f.tipo === tipo);
    const consulta = existente
      ? supabase.from("peritaje_fotos").update({ url }).eq("id", existente.id).select().single()
      : supabase.from("peritaje_fotos").insert({ peritaje_id: peritaje.id, tipo, url }).select().single();
    const { data, error } = await consulta;
    if (error) {
      setErrorFoto(`No se pudo guardar la foto: ${error.message}`);
      return;
    }
    setFotos((fs) => (existente ? fs.map((f) => (f.id === data.id ? data : f)) : [...fs, data]));
    // Si el auto entró sin foto (autos viejos), la del frente pasa a ser la de la card.
    if (tipo === "frente" && !auto.foto_url) {
      await supabase.from("autos").update({ foto_url: url }).eq("id", auto.id);
    }
  }

  function cambiarKm(texto) {
    const km = texto === "" ? null : Math.max(0, Math.round(Number(texto)));
    const cambios = { km };
    // El próximo service sigue al km mientras no se haya cambiado a mano.
    const anterior = campos.km;
    if (
      campos.proximo_service_km == null ||
      (anterior != null && campos.proximo_service_km === anterior + KM_PROXIMO_SERVICE)
    ) {
      cambios.proximo_service_km = km != null ? km + KM_PROXIMO_SERVICE : null;
    }
    setCampo(cambios);
  }

  function filaDe(sec, def) {
    return items[claveItem(sec.id, def.id)] || null;
  }

  function cambiar(sec, def, cambios) {
    setItem(sec.id, def.id, cambios);
  }

  async function fotoItem(sec, def, file) {
    const url = await subir(claveItem(sec.id, def.id), file, `${sec.id}-${def.id}`);
    if (url) cambiar(sec, def, { foto_url: url });
  }

  function renderItem(sec, def) {
    const clave = claveItem(sec.id, def.id);
    return (
      <ItemEntrada
        key={clave}
        def={def}
        fila={filaDe(sec, def)}
        cambiar={(cambios) => cambiar(sec, def, cambios)}
        subiendo={subiendo[clave]}
        onFoto={(file) => fotoItem(sec, def, file)}
        verFoto={verFoto}
      />
    );
  }

  return (
    <>
      <div style={S.card}>
        <p style={S.sectionTitle}>Fotos del auto</p>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          {FOTOS_GENERALES.map((g) => (
            <FotoGeneral
              key={g.tipo}
              g={g}
              foto={fotos.find((f) => f.tipo === g.tipo)}
              subiendo={subiendo[`general-${g.tipo}`]}
              onArchivo={(file) => fotoGeneral(g.tipo, file)}
              onVer={verFoto}
            />
          ))}
        </div>
      </div>

      <div style={S.card}>
        <p style={S.sectionTitle}>Tablero</p>
        <div style={S.field}>
          <label style={S.label}>Km *</label>
          <input
            style={S.input}
            type="number"
            inputMode="numeric"
            value={campos.km ?? ""}
            onChange={(e) => cambiarKm(e.target.value)}
            placeholder="85000"
          />
        </div>
        <div style={S.field}>
          <label style={S.label}>Nivel de nafta *</label>
          <Opciones
            opciones={NIVELES_NAFTA.map((n) => ({ ...n, color: COLORS.accent }))}
            valor={campos.nivel_nafta}
            onElegir={(v) => setCampo({ nivel_nafta: v })}
          />
        </div>
        <div style={{ ...S.field, marginBottom: 0 }}>
          <label style={S.label}>Testigos encendidos en el tablero</label>
          <textarea
            style={{ ...S.textarea, minHeight: 60 }}
            value={campos.testigos_tablero || ""}
            onChange={(e) => setCampo({ testigos_tablero: e.target.value })}
            placeholder="Check engine, ABS... (vacío si no hay ninguno)"
          />
        </div>
      </div>

      <DaniosCarroceria peritajeId={peritaje.id} danios={danios} setFotos={setFotos} />

      {PARTE_A.map((sec) => (
        <div key={sec.id} style={S.card}>
          <p style={{ ...S.sectionTitle, marginBottom: 4 }}>{sec.titulo}</p>
          {sec.items.map((def) => renderItem(sec, def))}
        </div>
      ))}

    </>
  );
}
