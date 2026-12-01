import { useLayoutEffect, useRef } from "react";
import { S } from "../styles";
import { formatMontoInput, parseMontoPegado, parseMontoTipeado } from "../lib/dinero";

// Input de dinero: muestra "250.000" mientras se escribe y entrega el número
// limpio (250000) o null si está vacío. Usar SIEMPRE para campos de plata,
// nunca <input type="number"> (ver comentario en lib/dinero.js).
export default function MontoInput({ value, onChange, placeholder, style, ...rest }) {
  const ref = useRef(null);
  const caretDigitos = useRef(null); // cuántos dígitos había antes del cursor

  // Después de reformatear (agregar/sacar puntos), dejar el cursor detrás del
  // mismo dígito en el que estaba, para poder corregir en el medio del número.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || caretDigitos.current === null || document.activeElement !== el) return;
    let pos = 0;
    let vistos = 0;
    while (pos < el.value.length && vistos < caretDigitos.current) {
      if (/\d/.test(el.value[pos])) vistos++;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    caretDigitos.current = null;
  });

  function handleChange(e) {
    const { value: texto, selectionStart } = e.target;
    caretDigitos.current = texto.slice(0, selectionStart ?? texto.length).replace(/\D/g, "").length;
    onChange(parseMontoTipeado(texto));
  }

  function handlePaste(e) {
    const pegado = e.clipboardData?.getData("text");
    if (pegado == null) return;
    e.preventDefault();
    caretDigitos.current = null;
    onChange(parseMontoPegado(pegado));
  }

  return (
    <input
      ref={ref}
      style={style || S.input}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={formatMontoInput(value)}
      onChange={handleChange}
      onPaste={handlePaste}
      placeholder={placeholder}
      {...rest}
    />
  );
}
