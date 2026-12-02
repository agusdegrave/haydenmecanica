// Estado del formulario del auto (components/FormAuto.jsx) y armado de la
// fila de `autos`. Lo usan "Ingresar auto" y "Editar datos".
//
// Foto: foto_url es la que ya está guardada; fotoArchivo es una nueva elegida
// ahora, y fotoComprimida la promesa de su versión comprimida (se empieza a
// comprimir apenas se elige, mientras se completa el resto del formulario).

export const AUTO_VACIO = {
  patente: "",
  marca: "",
  modelo: "",
  anio: "",
  color: "",
  km_ingreso: "",
  cliente_nombre: "",
  cliente_telefono: "",
  origen_id: null,
  notas_ingreso: "",
  foto_url: null,
  fotoArchivo: null,
  fotoComprimida: null,
};

// Para "Editar datos": pasa una fila de `autos` al formato del formulario.
export function formDesdeAuto(auto) {
  return {
    ...AUTO_VACIO,
    patente: auto.patente || "",
    marca: auto.marca || "",
    modelo: auto.modelo || "",
    anio: auto.anio != null ? String(auto.anio) : "",
    color: auto.color || "",
    km_ingreso: auto.km_ingreso != null ? String(auto.km_ingreso) : "",
    cliente_nombre: auto.cliente_nombre || "",
    cliente_telefono: auto.cliente_telefono || "",
    origen_id: auto.origen_id || null,
    notas_ingreso: auto.notas_ingreso || "",
    foto_url: auto.foto_url || null,
  };
}

// Patente: mayúsculas y sin ningún espacio ("AE 329 TS" → "AE329TS").
export function limpiarPatente(texto) {
  return String(texto || "").toUpperCase().replace(/\s+/g, "");
}

// Fila de `autos` lista para insert/update (sin la foto, que se sube aparte).
export function camposAuto(form) {
  return {
    patente: limpiarPatente(form.patente),
    marca: form.marca.trim(),
    modelo: form.modelo.trim(),
    anio: form.anio ? Number(form.anio) : null,
    color: form.color.trim() || null,
    km_ingreso: form.km_ingreso ? Number(form.km_ingreso) : null,
    cliente_nombre: form.cliente_nombre.trim(),
    cliente_telefono: form.cliente_telefono.trim(),
    origen_id: form.origen_id,
    notas_ingreso: form.notas_ingreso.trim(),
  };
}
