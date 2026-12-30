import Modal from "./Modal";
import GastoForm from "./GastoForm";

// El formulario de gasto en un modal: editar un gasto, o "+ Agregar repuesto"
// (preset asignado al auto / trabajo).
export default function GastoModal({ inicial, preset, titulo, onClose, onGuardado, onEliminado }) {
  return (
    <Modal title={titulo || (inicial ? "Editar gasto" : "Cargar gasto")} onClose={onClose}>
      <GastoForm
        inicial={inicial}
        preset={preset}
        onGuardado={onGuardado}
        onEliminado={onEliminado}
        textoGuardar={preset && !inicial ? (preset.es_extra ? "Guardar gasto extra" : "Guardar repuesto") : "Guardar"}
      />
    </Modal>
  );
}
