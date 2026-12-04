import { conLimite } from "./imagen";
import { fmtFechaHoraLarga } from "./tiempo";
import {
  FOTOS_GENERALES,
  NIVELES_NAFTA,
  PARTE_A,
  PARTE_B,
  claveItem,
  esProblema,
  labelZona,
  tituloDanio,
  textoExtra,
  textoValor,
} from "./checklistPeritaje";

// PDF del peritaje firmado, estilo "foja de servicio": encabezado, auto y
// cliente, puntaje, fotos, estado de entrada (daños, cristales, interior,
// pertenencias), revisión técnica por secciones con colores, lo observado
// con fotos, observaciones, próximo service y la firma con fecha y hora.
//
// Se arma en el celular con jsPDF (se descarga recién al firmar). Las fotos
// se bajan de Storage y se achican antes de meterlas, para que el PDF pese
// poco y se pueda mandar por WhatsApp.

const A4 = { w: 210, h: 297 };
const M = 12; // margen
const ANCHO = A4.w - 2 * M;

const C = {
  negro: [17, 17, 17],
  naranja: [249, 115, 22],
  texto: [30, 30, 30],
  gris: [110, 110, 110],
  grisClaro: [225, 225, 225],
  fondo: [246, 246, 246],
  bien: [22, 163, 74],
  regular: [202, 138, 4],
  mal: [220, 38, 38],
  na: [150, 150, 150],
};

function colorValor(valor) {
  if (valor === "bien" || valor === "si") return C.bien;
  if (valor === "regular") return C.regular;
  if (valor === "mal") return C.mal;
  return C.na;
}

function colorPuntaje(p) {
  if (p == null) return C.gris;
  if (p >= 80) return C.bien;
  if (p >= 60) return C.regular;
  return C.mal;
}

function miles(n) {
  return n == null ? "-" : Number(n).toLocaleString("es-AR");
}

// Baja una foto y la recorta (tipo "cover") al tamaño del recuadro.
function cargarImagen(url, anchoMm, altoMm) {
  const pxPorMm = 9;
  const W = Math.round(anchoMm * pxPorMm);
  const H = Math.round(altoMm * pxPorMm);
  const tarea = (async () => {
    const r = await fetch(url, { mode: "cors" });
    if (!r.ok) throw new Error("No se pudo bajar la foto");
    const blob = await r.blob();
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error("Foto ilegible"));
        i.src = objUrl;
      });
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const escala = Math.max(W / img.width, H / img.height);
      const dw = img.width * escala;
      const dh = img.height * escala;
      canvas.getContext("2d").drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
      const data = canvas.toDataURL("image/jpeg", 0.72);
      canvas.width = 0;
      canvas.height = 0;
      return data;
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  })();
  return conLimite(tarea, 20000, "La foto tardó demasiado").catch((err) => {
    console.error("Foto sin cargar en el PDF", url, err);
    return null;
  });
}

export async function generarPdfPeritaje({ auto, peritaje, items, fotos, firmaDataUrl }) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });

  const fecha = fmtFechaHoraLarga(peritaje.firmado_at || new Date().toISOString());
  const patente = (auto.patente || "").toUpperCase();
  let y = 0;

  // ── utilidades de dibujo ──
  const color = (c) => doc.setTextColor(c[0], c[1], c[2]);
  const relleno = (c) => doc.setFillColor(c[0], c[1], c[2]);
  const linea = (c) => doc.setDrawColor(c[0], c[1], c[2]);
  const fuente = (tam, estilo = "normal") => {
    doc.setFont("helvetica", estilo);
    doc.setFontSize(tam);
  };
  // Corta el texto con "..." para que entre en una sola línea.
  const cortar = (texto, max) => {
    let t = String(texto ?? "");
    if (doc.getTextWidth(t) <= max) return t;
    while (t.length > 1 && doc.getTextWidth(`${t}...`) > max) t = t.slice(0, -1);
    return `${t.trimEnd()}...`;
  };
  const LIMITE_Y = A4.h - 14;

  function encabezadoContinuacion() {
    relleno(C.negro);
    doc.rect(0, 0, A4.w, 12, "F");
    fuente(9, "bold");
    color([255, 255, 255]);
    doc.text("HAYDEN MECÁNICA", M, 7.8);
    color(C.naranja);
    doc.text(`Peritaje de ingreso · ${patente}`, A4.w - M, 7.8, { align: "right" });
    y = 18;
  }

  function nuevaPagina() {
    doc.addPage();
    encabezadoContinuacion();
  }

  function asegurar(alto) {
    if (y + alto > LIMITE_Y) nuevaPagina();
  }

  function tituloSeccion(texto) {
    asegurar(12);
    fuente(10, "bold");
    color(C.naranja);
    doc.text(texto.toUpperCase(), M, y + 4);
    linea(C.naranja);
    doc.setLineWidth(0.4);
    doc.line(M, y + 5.5, M + ANCHO, y + 5.5);
    y += 9;
  }

  // Fila de fotos con epígrafe. lista: [{ url, epigrafe }]
  async function filaFotos(lista, porFila = 5, alto = 26) {
    const gap = 3;
    const w = (ANCHO - gap * (porFila - 1)) / porFila;
    const datos = await Promise.all(lista.map((f) => (f.url ? cargarImagen(f.url, w, alto) : null)));
    for (let i = 0; i < lista.length; i += porFila) {
      asegurar(alto + 7);
      lista.slice(i, i + porFila).forEach((f, j) => {
        const x = M + j * (w + gap);
        const data = datos[i + j];
        if (data) {
          doc.addImage(data, "JPEG", x, y, w, alto);
        } else {
          relleno(C.fondo);
          doc.rect(x, y, w, alto, "F");
          fuente(7);
          color(C.gris);
          doc.text("Sin foto", x + w / 2, y + alto / 2, { align: "center" });
        }
        linea(C.grisClaro);
        doc.setLineWidth(0.2);
        doc.rect(x, y, w, alto);
        fuente(7, "bold");
        color(C.texto);
        doc.text(cortar(f.epigrafe, w), x, y + alto + 3.5);
      });
      y += alto + 7;
    }
  }

  // Renglón "etiqueta ........ valor" con punto de color.
  function renglon(x, ancho, etiqueta, valorTexto, colorV) {
    relleno(colorV);
    doc.circle(x + 1, y - 1, 0.9, "F");
    fuente(7.2);
    color(C.texto);
    const vW = Math.min(doc.getTextWidth(valorTexto) + 1, ancho * 0.5);
    doc.text(cortar(etiqueta, ancho - vW - 4), x + 3, y);
    fuente(7.2, "bold");
    color(colorV);
    doc.text(cortar(valorTexto, ancho * 0.5), x + ancho, y, { align: "right" });
  }

  // ── 1) Encabezado ──
  relleno(C.negro);
  doc.rect(0, 0, A4.w, 28, "F");
  relleno(C.naranja);
  doc.roundedRect(M, 7, 14, 14, 2, 2, "F");
  fuente(16, "bold");
  color([255, 255, 255]);
  doc.text("H", M + 7, 16.8, { align: "center" });
  fuente(17, "bold");
  doc.text("HAYDEN MECÁNICA", M + 19, 14);
  fuente(9, "bold");
  color(C.naranja);
  doc.text("FOJA DE SERVICIO · PERITAJE DE INGRESO", M + 19, 20);
  fuente(9);
  color([255, 255, 255]);
  doc.text(fecha, A4.w - M, 14, { align: "right" });
  fuente(12, "bold");
  doc.text(patente, A4.w - M, 20.5, { align: "right" });
  y = 34;

  // ── 2) Auto y cliente + puntaje ──
  const alturaCaja = 34;
  const anchoPuntaje = 52;
  const anchoAuto = ANCHO - anchoPuntaje - 4;
  relleno(C.fondo);
  doc.roundedRect(M, y, anchoAuto, alturaCaja, 2, 2, "F");
  doc.roundedRect(M + anchoAuto + 4, y, anchoPuntaje, alturaCaja, 2, 2, "F");

  const nafta = NIVELES_NAFTA.find((n) => n.valor === peritaje.nivel_nafta)?.label || "-";
  const datosAuto = [
    ["Vehículo", [auto.marca, auto.modelo, auto.anio].filter(Boolean).join(" ") || "-"],
    ["Patente / color", [patente, auto.color].filter(Boolean).join(" · ")],
    ["Km / nafta", `${miles(peritaje.km)} km · Nafta: ${nafta}`],
    ["Titular", auto.cliente_nombre || "-"],
    ["Teléfono", auto.cliente_telefono || "-"],
    ["Testigos tablero", peritaje.testigos_tablero?.trim() || "Ninguno"],
  ];
  let yy = y + 6;
  for (const [k, v] of datosAuto) {
    fuente(7.5, "bold");
    color(C.gris);
    doc.text(k.toUpperCase(), M + 4, yy);
    fuente(8.5, "bold");
    color(C.texto);
    doc.text(cortar(v, anchoAuto - 40), M + 36, yy);
    yy += 5;
  }

  const xP = M + anchoAuto + 4 + anchoPuntaje / 2;
  fuente(7.5, "bold");
  color(C.gris);
  doc.text("ESTADO GENERAL", xP, y + 6, { align: "center" });
  fuente(26, "bold");
  color(colorPuntaje(peritaje.puntaje));
  doc.text(peritaje.puntaje != null ? String(peritaje.puntaje) : "-", xP, y + 18, { align: "center" });
  fuente(8, "bold");
  color(C.gris);
  doc.text("sobre 100", xP, y + 22.5, { align: "center" });
  fuente(7.5, "bold");
  doc.text("PRÓXIMO SERVICE", xP, y + 28, { align: "center" });
  fuente(9, "bold");
  color(C.texto);
  doc.text(peritaje.proximo_service_km != null ? `${miles(peritaje.proximo_service_km)} km` : "-", xP, y + 32, {
    align: "center",
  });
  y += alturaCaja + 6;

  // ── 3) Fotos del auto ──
  tituloSeccion("Fotos de ingreso");
  await filaFotos(
    FOTOS_GENERALES.map((g) => ({ url: fotos.find((f) => f.tipo === g.tipo)?.url, epigrafe: g.label }))
  );

  // ── 4) Estado de entrada ──
  tituloSeccion("Estado de entrada");
  const danios = fotos.filter((f) => f.tipo === "danio");
  const colW = (ANCHO - 6) / 2;
  const xIzq = M;
  const xDer = M + colW + 6;
  const yInicio = y;

  // Columna izquierda: daños
  fuente(8, "bold");
  color(C.texto);
  doc.text(`Daños de carrocería (${danios.length})`, xIzq, y + 3);
  y += 7.5;
  if (danios.length === 0) {
    renglon(xIzq, colW, "Sin daños marcados", "", C.bien);
    y += 4.2;
  }
  for (const d of danios) {
    renglon(xIzq, colW, d.zona ? labelZona(d.zona) : d.nota || "Daño", d.zona ? d.nota || "" : "", C.regular);
    y += 4.2;
  }
  const yFinIzq = y;

  // Columna derecha: cristales, interior, radio, pertenencias
  y = yInicio;
  for (const sec of PARTE_A) {
    fuente(8, "bold");
    color(C.texto);
    doc.text(sec.titulo, xDer, y + 3);
    y += 7.5;
    for (const def of sec.items) {
      const fila = items[claveItem(sec.id, def.id)];
      let col = C.na;
      if (def.tipo === "cristal") col = colorValor(fila?.valor);
      else if (def.siPideFoto) col = fila?.valor === "si" ? C.regular : fila?.valor === "no" ? C.bien : C.na;
      else if (def.tipo === "sino") col = fila?.valor === "si" ? C.bien : C.na;
      else col = C.gris;
      let v = textoValor(def, fila);
      if ((def.tipo === "cristal" || def.siPideFoto) && fila?.nota?.trim()) v += ` (${fila.nota.trim()})`;
      renglon(xDer, colW, def.label, v, col);
      y += 4.2;
    }
    y += 1;
  }
  y = Math.max(y, yFinIzq) + 3;

  // Fotos de daños y de detalles de cristales / interior
  const fotosEntrada = [
    ...danios.map((d) => ({ url: d.url, epigrafe: tituloDanio(d) })),
    ...PARTE_A.flatMap((sec) =>
      sec.items
        .map((def) => ({ def, fila: items[claveItem(sec.id, def.id)] }))
        .filter(({ def, fila }) => fila?.foto_url && ((def.tipo === "cristal" && fila.valor === "regular") || (def.siPideFoto && fila.valor === "si")))
        .map(({ def, fila }) => ({ url: fila.foto_url, epigrafe: def.tipo === "cristal" ? def.label : "Interior" }))
    ),
  ];
  if (fotosEntrada.length > 0) await filaFotos(fotosEntrada, 6, 20);

  // ── 5) Revisión técnica (3 columnas, como un diario) ──
  asegurar(30); // que la revisión no arranque justo al pie de una hoja
  tituloSeccion("Revisión técnica");
  {
    const cols = 3;
    const gap = 5;
    const w = (ANCHO - gap * (cols - 1)) / cols;
    const alto = (sec) => 10 + sec.items.length * 4;
    let restante = PARTE_B.reduce((acc, sec) => acc + alto(sec), 0);
    let col = 0;
    let top = y;
    let yCol = y;
    let masBajo = y; // hasta dónde llegó la columna más larga de la página
    // Alto de columna buscado en esta página: lo que queda repartido en 3
    // columnas parejas (o lo que entre, si la hoja no da).
    const objetivoDe = () => Math.min(LIMITE_Y - top, restante / cols + 10);
    let objetivo = objetivoDe();
    for (const sec of PARTE_B) {
      const h = alto(sec);
      // En la última columna solo se corta por el fin de la hoja.
      const noEntra = yCol + h > LIMITE_Y || (col < cols - 1 && yCol > top && yCol + h > top + objetivo);
      if (noEntra) {
        col += 1;
        yCol = top;
        if (col >= cols) {
          nuevaPagina();
          col = 0;
          top = y;
          yCol = y;
          masBajo = y;
          objetivo = objetivoDe();
        }
      }
      restante -= h;
      const x = M + col * (w + gap);
      relleno(C.fondo);
      doc.rect(x, yCol, w, 5, "F");
      fuente(7.5, "bold");
      color(C.negro);
      doc.text(cortar(sec.titulo.toUpperCase(), w - 4), x + 1.5, yCol + 3.6);
      y = yCol + 9;
      for (const def of sec.items) {
        const fila = items[claveItem(sec.id, def.id)];
        const extra = textoExtra(def, fila);
        const v = `${textoValor(def, fila)}${extra ? ` ${extra}` : ""}`;
        const c = def.tipo === "mmaa" ? (fila?.valor === "no_aplica" ? C.na : C.gris) : colorValor(fila?.valor);
        renglon(x, w, def.label, v, c);
        y += 4;
      }
      yCol = y + 1;
      masBajo = Math.max(masBajo, yCol);
    }
    // Se sigue debajo de la columna más larga de esta página.
    y = masBajo + 3;
  }

  // Leyenda de colores
  asegurar(8);
  fuente(7);
  let xl = M;
  for (const [txt, c] of [["Bien", C.bien], ["Regular", C.regular], ["Mal", C.mal], ["No aplica", C.na]]) {
    relleno(c);
    doc.circle(xl + 1, y - 1, 0.9, "F");
    color(C.gris);
    doc.text(txt, xl + 3, y);
    xl += doc.getTextWidth(txt) + 9;
  }
  color(C.gris);
  doc.text("Puntaje: Bien = 1, Regular = 0,5, Mal = 0, sobre los ítems evaluados.", A4.w - M, y, { align: "right" });
  y += 6;

  // ── 6) Lo observado (Regular y Mal), con fotos ──
  const observados = PARTE_B.flatMap((sec) =>
    sec.items
      .map((def) => ({ def, sec, fila: items[claveItem(sec.id, def.id)] }))
      .filter(({ def, fila }) => def.tipo !== "mmaa" && esProblema(fila))
  );
  if (observados.length > 0) {
    tituloSeccion(`A revisar (${observados.length})`);
    for (const { def, sec, fila } of observados) {
      asegurar(5);
      const extra = textoExtra(def, fila);
      const etiqueta = `${sec.titulo} · ${def.label}${extra ? ` (${extra})` : ""}${fila.nota?.trim() ? `: ${fila.nota.trim()}` : ""}`;
      renglon(M, ANCHO, etiqueta, fila.valor === "mal" ? "Mal · urgente" : "Regular · pronto", colorValor(fila.valor));
      y += 4.4;
    }
    y += 2;
    const conFoto = observados.filter(({ fila }) => fila.foto_url);
    if (conFoto.length > 0) {
      await filaFotos(
        conFoto.map(({ def, fila }) => ({ url: fila.foto_url, epigrafe: `${def.label} · ${fila.valor === "mal" ? "Mal" : "Regular"}` })),
        6,
        20
      );
    }
  }

  // ── 7) Observaciones ──
  if (peritaje.observaciones?.trim()) {
    tituloSeccion("Observaciones");
    fuente(8.5);
    color(C.texto);
    const lineas = doc.splitTextToSize(peritaje.observaciones.trim(), ANCHO);
    for (const l of lineas) {
      asegurar(5);
      doc.text(l, M, y);
      y += 4.2;
    }
    y += 3;
  }

  // ── 8) Conformidad y firma ──
  asegurar(52);
  tituloSeccion("Conformidad del titular");
  fuente(8);
  color(C.texto);
  const declaracion = doc.splitTextToSize(
    "El firmante declara que el vehículo ingresa al taller en el estado descripto en esta foja (fotos, daños de carrocería, cristales, interior y pertenencias) y que está de acuerdo con su contenido. Los ítems de la revisión técnica son una sugerencia de trabajos y no implican una orden de reparación.",
    ANCHO
  );
  doc.text(declaracion, M, y);
  y += declaracion.length * 3.8 + 3;

  const firmaW = 70;
  const firmaH = 26;
  if (firmaDataUrl) doc.addImage(firmaDataUrl, "PNG", M, y, firmaW, firmaH);
  linea(C.gris);
  doc.setLineWidth(0.3);
  doc.line(M, y + firmaH + 1, M + firmaW, y + firmaH + 1);
  fuente(8.5, "bold");
  color(C.texto);
  doc.text(cortar(peritaje.firmante_nombre || "-", firmaW), M, y + firmaH + 5.5);
  fuente(7.5);
  color(C.gris);
  doc.text(`Firmado el ${fecha} hs`, M, y + firmaH + 9.5);

  relleno(C.fondo);
  const xs = M + firmaW + 10;
  doc.roundedRect(xs, y, ANCHO - firmaW - 10, firmaH + 10, 2, 2, "F");
  fuente(7.5, "bold");
  color(C.gris);
  doc.text("PRÓXIMO SERVICE", xs + 5, y + 7);
  fuente(14, "bold");
  color(C.naranja);
  doc.text(peritaje.proximo_service_km != null ? `${miles(peritaje.proximo_service_km)} km` : "-", xs + 5, y + 15);
  fuente(7.5, "bold");
  doc.text("HAYDEN MECÁNICA", xs + 5, y + 31);

  // ── Pie de página ──
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    fuente(7);
    color(C.gris);
    doc.text(`Hayden Mecánica · Peritaje de ingreso ${patente} · ${fecha}`, M, A4.h - 7);
    doc.text(`Página ${i} de ${total}`, A4.w - M, A4.h - 7, { align: "right" });
  }

  return doc.output("blob");
}
