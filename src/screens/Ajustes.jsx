import { useEffect, useState } from "react";
import { S, COLORS } from "../styles";
import Header from "../components/Header";
import { CONFIG_DEFECTO, DIAS_CORTOS, guardarConfig, traerConfig } from "../lib/capacidad";

const HORAS = Array.from({ length: 49 }, (_, i) => i / 2); // 0, 0.5, ... 24
const fmt = (h) => `${Math.floor(h)}:${h % 1 ? "30" : "00"}`;

// Ajustes simples: horario del taller (días y horas laborables). Si se
// cambia, todos los cálculos de turnos se ajustan solos.
export default function Ajustes({ onBack }) {
  const [cfg, setCfg] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let vivo = true;
    traerConfig().then(
      (c) => vivo && setCfg(c),
      (err) => {
        if (!vivo) return;
        setError(err.message);
        setCfg(CONFIG_DEFECTO);
      }
    );
    return () => {
      vivo = false;
    };
  }, []);

  function toggleDia(d) {
    setAviso(null);
    setCfg((c) => ({
      ...c,
      dias_laborables: c.dias_laborables.includes(d) ? c.dias_laborables.filter((x) => x !== d) : [...c.dias_laborables, d].sort(),
    }));
  }

  async function guardar() {
    if (cfg.dias_laborables.length === 0) return setError("Elegí al menos un día.");
    if (cfg.hora_fin <= cfg.hora_inicio) return setError("La hora de cierre tiene que ser después de la de apertura.");
    setGuardando(true);
    setError(null);
    try {
      await guardarConfig(cfg);
      setAviso("Horario guardado ✓");
    } catch (err) {
      setError(err.message);
    }
    setGuardando(false);
  }

  return (
    <div style={S.app}>
      <Header title="Ajustes" subtitle="Hayden Mecánica" onBack={onBack} />
      <div style={S.page}>
        {!cfg && <div style={S.spinnerWrap}><p style={{ color: COLORS.textDim }}>Cargando...</p></div>}
        {cfg && (
          <div style={{ ...S.card, cursor: "default" }}>
            <p style={S.sectionTitle}>Horario del taller</p>
            <label style={S.label}>Días que se trabaja</label>
            <div style={{ ...S.opcionesFila(7), marginBottom: 16 }}>
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <button key={d} type="button" style={S.opcion(cfg.dias_laborables.includes(d), COLORS.accent)} onClick={() => toggleDia(d)}>
                  {DIAS_CORTOS[d].slice(0, 2)}
                </button>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
                <label style={S.label}>Abre</label>
                <select style={S.select} value={cfg.hora_inicio} onChange={(e) => { setAviso(null); setCfg((c) => ({ ...c, hora_inicio: Number(e.target.value) })); }}>
                  {HORAS.slice(0, -1).map((h) => <option key={h} value={h}>{fmt(h)}</option>)}
                </select>
              </div>
              <div style={{ ...S.field, flex: 1, minWidth: 0 }}>
                <label style={S.label}>Cierra</label>
                <select style={S.select} value={cfg.hora_fin} onChange={(e) => { setAviso(null); setCfg((c) => ({ ...c, hora_fin: Number(e.target.value) })); }}>
                  {HORAS.slice(1).map((h) => <option key={h} value={h}>{fmt(h)}</option>)}
                </select>
              </div>
            </div>
            <p style={{ ...S.rowMeta, marginBottom: 16 }}>
              {Math.max(0, cfg.hora_fin - cfg.hora_inicio)} horas por día · un solo mecánico
            </p>
            {error && <p style={{ color: COLORS.danger, fontSize: 14, marginBottom: 12 }}>{error}</p>}
            {aviso && <p style={{ color: COLORS.green, fontSize: 14, fontWeight: 700, marginBottom: 12 }}>{aviso}</p>}
            <button style={S.btnPrimary} onClick={guardar} disabled={guardando}>
              {guardando ? "Guardando..." : "Guardar horario"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
