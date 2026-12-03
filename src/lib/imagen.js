// Comprime y redimensiona antes de subir a Storage, para que no tarde en 3G/4G
// del taller. Las fotos SIEMPRE van a Storage como archivo, nunca en base64
// dentro de la base (en Peritajes Titus eso rompió el rendimiento y costó migrar).

export const LIMITE_FOTO_MS = 20000;

// Corta la espera de una promesa: si no termina en `ms`, falla con `mensaje`.
// (La operación de fondo no se cancela, pero la pantalla deja de esperarla.)
export function conLimite(promesa, ms, mensaje) {
  let timer;
  const vencida = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(mensaje)), ms);
  });
  return Promise.race([promesa, vencida]).finally(() => clearTimeout(timer));
}

function comprimirSinLimite(file, maxDim, calidad) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async";

    img.onload = () => {
      let { width, height } = img;
      if (!width || !height) {
        URL.revokeObjectURL(url);
        reject(new Error("No se pudo leer la foto."));
        return;
      }
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      // La foto original ya no hace falta: se libera antes de armar el JPG
      // (en iPhone la memoria es lo que más aprieta).
      URL.revokeObjectURL(url);
      img.src = "";

      canvas.toBlob(
        (blob) => {
          // Liberar la memoria del canvas (iOS no lo hace solo enseguida).
          canvas.width = 0;
          canvas.height = 0;
          if (blob) resolve(blob);
          else reject(new Error("No se pudo comprimir la foto."));
        },
        "image/jpeg",
        calidad
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      const esHeic = /heic|heif/i.test(file.type) || /\.hei[cf]$/i.test(file.name || "");
      reject(
        new Error(
          esHeic
            ? "Este navegador no puede abrir fotos HEIC. Probá desde el iPhone o con una foto JPG."
            : "No se pudo leer la foto."
        )
      );
    };

    img.src = url;
  });
}

export function comprimirImagen(file, { maxDim = 1600, calidad = 0.75, limiteMs = LIMITE_FOTO_MS } = {}) {
  return conLimite(
    comprimirSinLimite(file, maxDim, calidad),
    limiteMs,
    "La foto tardó demasiado en procesarse."
  );
}
