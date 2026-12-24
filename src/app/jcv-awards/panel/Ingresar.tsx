"use client";
import { useActionState } from "react";
import Image from "next/image";
import { Candado } from "@/components/jcv/Iconos";
import { ingresar } from "./acciones";

export function Ingresar({ configurada }: { configurada: boolean }) {
  const [estado, accion, enviando] = useActionState(ingresar, null);
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24 }}>
      <form action={accion} className="card entra" style={{ width: "100%", maxWidth: 400, padding: 28, display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Image src="/landing/jcv-logo.png" alt="" width={36} height={36} style={{ filter: "invert(1)" }} />
          <span className="t-3" style={{ fontSize: 19 }}>
            JCV Awards · Panel
          </span>
        </div>
        <h1 className="t-1" style={{ fontSize: 36 }}>
          Solo organizadores<span className="pt">.</span>
        </h1>
        {configurada ? (
          <>
            <div className="campo">
              <label htmlFor="clave">Contraseña</label>
              <input id="clave" name="clave" type="password" className="input" autoComplete="current-password" required autoFocus style={{ background: "var(--surface-raised)" }} />
            </div>
            {estado?.error && (
              <p className="aviso" role="alert">
                {estado.error}
              </p>
            )}
            <button className="btn btn--lg" disabled={enviando}>
              {enviando ? "Entrando…" : "Entrar"}
            </button>
          </>
        ) : (
          <p className="aviso">Falta configurar la contraseña del panel (variable JCV_PANEL_CLAVE en Vercel).</p>
        )}
        <p className="cap muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <Candado style={{ width: 16, height: 16 }} />
          La sesión dura 12 horas en este navegador.
        </p>
      </form>
    </main>
  );
}
