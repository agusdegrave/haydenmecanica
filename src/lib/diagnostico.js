import { agregarACatalogo } from "./catalogos";

// "Diagnóstico": un trabajo para cuando todavía no se sabe qué tiene el auto.
// Se carga solo con los síntomas (van en `ordenes_trabajo.descripcion`), sin
// mano de obra ni horas estimadas; se completan después, editando el trabajo.
export const TITULO_DIAGNOSTICO = "Diagnóstico";

// Id del tipo de trabajo "Diagnóstico" (se crea la primera vez). Si falla,
// el trabajo se guarda igual, sin tipo.
export async function tipoDiagnosticoId() {
  try {
    return (await agregarACatalogo("tipos_trabajo", TITULO_DIAGNOSTICO)).id;
  } catch (err) {
    console.error("No se pudo traer el tipo Diagnóstico", err);
    return null;
  }
}

// Campos de la fila de `ordenes_trabajo` para un diagnóstico.
export async function camposDiagnostico(sintomas) {
  return {
    titulo: TITULO_DIAGNOSTICO,
    tipo_trabajo_id: await tipoDiagnosticoId(),
    descripcion: sintomas.trim(),
    mano_obra: null,
    horas_estimadas: null,
  };
}
