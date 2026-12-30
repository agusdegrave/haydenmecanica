import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { S, COLORS } from "../styles";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setCargando(false);
    if (error) setError("Email o contraseña incorrectos.");
  }

  return (
    <div style={S.app}>
      <div style={{ ...S.page, paddingTop: "22vh" }}>
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div
            style={{
              ...S.logoBox,
              width: 56,
              height: 56,
              fontSize: 22,
              borderRadius: 14,
              margin: "0 auto 16px",
            }}
          >
            H
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: COLORS.text, margin: 0 }}>
            Hayden Mecánica
          </h1>
        </div>

        <form onSubmit={onSubmit}>
          <div style={S.field}>
            <label style={S.label}>Email</label>
            <input
              style={S.input}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />
          </div>
          <div style={S.field}>
            <label style={S.label}>Contraseña</label>
            <input
              style={S.input}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <p style={{ color: COLORS.danger, fontSize: 13, fontWeight: 600, marginBottom: 16 }}>
              {error}
            </p>
          )}

          <button style={S.btnPrimary} type="submit" disabled={cargando}>
            {cargando ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </div>
  );
}
