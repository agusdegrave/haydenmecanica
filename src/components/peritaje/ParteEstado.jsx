import { useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import { S, COLORS } from "../../styles";
import {
  FOTOS_GENERALES,
  NIVELES_NAFTA,
  PARTE_A,
  KM_PROXIMO_SERVICE,
  claveItem,
  labelZona,
} from "../../lib/checklistPeritaje";
import { BotonFoto, Opciones } from "./Piezas";
import { OPCIONES_CRISTAL, OPCIONES_SINO, OPCIONES_SINO_INVERTIDO } from "../../lib/opcionesPeritaje";
import MarcarDanioModal from "./MarcarDanioModal";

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

export default function ParteEstado({ ctx }) {
  const { auto, peritaje, items, setItem, campos, setCampo, fotos, setFotos, subiendo, subir, verFoto, setErrorFoto } = ctx;
  const [marcandoDanio, setMarcandoDanio] = useState(false);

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

  async function borrarDanio(d) {
    const { error } = await supabase.from("peritaje_fotos").delete().eq("id", d.id);
    if (error) setErrorFoto(`No se pudo quitar el daño: ${error.message}`);
    else setFotos((fs) => fs.filter((f) => f.id !== d.id));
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
    const fila = filaDe(sec, def);
    const clave = claveItem(sec.id, def.id);

    if (def.tipo === "numero") {
      const n = fila?.numero ?? null;
      return (
        <div key={clave} style={S.itemBloque}>
          <div style={S.itemCabecera}>
            <span style={{ ...S.rowTitle, flex: 1 }}>{def.label} *</span>
          </div>
          <div style={S.opcionesFila(3)}>
            <button type="button" style={S.opcion(false, COLORS.accent)} onClick={() => cambiar(sec, def, { numero: Math.max(0, (n ?? 1) - 1) })}>
              −
            </button>
            <div style={{ ...S.opcion(n != null, COLORS.accent), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
              {n ?? "-"}
            </div>
            <button type="button" style={S.opcion(false, COLORS.accent)} onClick={() => cambiar(sec, def, { numero: (n ?? 0) + 1 })}>
              +
            </button>
          </div>
        </div>
      );
    }

    if (def.tipo === "texto") {
      return (
        <div key={clave} style={S.itemBloque}>
          <label style={S.label}>{def.label}</label>
          <input
            style={S.input}
            value={fila?.nota || ""}
            onChange={(e) => cambiar(sec, def, { nota: e.target.value })}
            placeholder="Anteojos de sol, cargador..."
          />
        </div>
      );
    }

    const opciones =
      def.tipo === "cristal" ? OPCIONES_CRISTAL : def.siPideFoto ? OPCIONES_SINO_INVERTIDO : OPCIONES_SINO;
    const conDetalle = (def.tipo === "cristal" && fila?.valor === "regular") || (def.siPideFoto && fila?.valor === "si");

    return (
      <div key={clave} style={S.itemBloque}>
        <div style={S.itemCabecera}>
          <span style={{ ...S.rowTitle, flex: 1 }}>{def.label}</span>
        </div>
        <Opciones opciones={opciones} valor={fila?.valor} onElegir={(v) => cambiar(sec, def, { valor: v })} />
        {conDetalle && (
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 8 }}>
            <BotonFoto
              url={fila?.foto_url}
              subiendo={subiendo[clave]}
              requerida
              texto="Foto"
              onArchivo={(file) => fotoItem(sec, def, file)}
              onVer={verFoto}
            />
            <input
              style={S.input}
              value={fila?.nota || ""}
              onChange={(e) => cambiar(sec, def, { nota: e.target.value })}
              placeholder={def.siPideFoto ? "Qué tiene y dónde *" : "Detalle (opcional)"}
            />
          </div>
        )}
      </div>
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

      <div style={S.card}>
        <p style={S.sectionTitle}>Daños de carrocería ({danios.length})</p>
        {danios.length === 0 && <p style={{ ...S.rowMeta, marginBottom: 10 }}>Sin daños marcados.</p>}
        {danios.map((d) => (
          <div key={d.id} style={{ ...S.checkpointRow, gap: 10 }}>
            <img
              src={d.url}
              alt=""
              onClick={() => verFoto(d.url)}
              style={{ width: 52, height: 52, borderRadius: 10, objectFit: "cover", flexShrink: 0, cursor: "pointer" }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={S.rowTitle}>{labelZona(d.zona)}</p>
              <p style={S.rowSub}>{d.nota || "-"}</p>
            </div>
            <button type="button" style={{ ...S.linkBtn, color: COLORS.danger, padding: "10px 4px" }} onClick={() => borrarDanio(d)}>
              ✕ Quitar
            </button>
          </div>
        ))}
        <button type="button" style={{ ...S.btnSecondary, marginTop: 12 }} onClick={() => setMarcandoDanio(true)}>
          + Marcar daño
        </button>
      </div>

      {PARTE_A.map((sec) => (
        <div key={sec.id} style={S.card}>
          <p style={{ ...S.sectionTitle, marginBottom: 0 }}>{sec.titulo}</p>
          {sec.items.map((def) => renderItem(sec, def))}
        </div>
      ))}

      {marcandoDanio && (
        <MarcarDanioModal
          peritajeId={peritaje.id}
          onClose={() => setMarcandoDanio(false)}
          onCreado={(fila) => {
            setFotos((fs) => [...fs, fila]);
            setMarcandoDanio(false);
          }}
        />
      )}
    </>
  );
}
