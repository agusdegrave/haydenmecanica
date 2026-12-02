// Última lista de autos cargada: al volver a la lista se muestra al instante
// y se refresca por detrás, en vez de dejar la pantalla en "Cargando...".
// Se borra cuando un cambio la deja vieja de golpe (entregar o eliminar un
// auto), para que no aparezca un auto que ya no corresponde.
let cache = null;

export function leerCacheTaller() {
  return cache;
}

export function guardarCacheTaller(autos) {
  cache = autos;
}

export function olvidarCacheTaller() {
  cache = null;
}
