"use client";
// JCV Awards · revelación en 16:9. Barra espaciadora (o flecha derecha, o un clic) avanza; flecha izquierda vuelve.
// La pantalla se diseñó a 1600×900: las medidas van en "cqw" (1cqw = 16px a ese tamaño) y se adaptan a cualquier proyector.
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import type { Nominado } from "@/lib/jcv/ternas";
import { Foto } from "@/components/jcv/Foto";

export type TernaRevelada = { id: string; nombre: string; nominados: Nominado[]; ganadores: Nominado[]; porcentaje: number };

type Paso = { tipo: "inicio" } | { tipo: "terna"; i: number } | { tipo: "ganador"; i: number } | { tipo: "fin" };

const LOGO = "/landing/jcv-logo.png";
const px = (n: number) => `${n / 16}cqw`; // medida del diseño (px a 1600 de ancho) → cqw

export function Revelacion({ ternas, mostrarPorcentaje }: { ternas: TernaRevelada[]; mostrarPorcentaje: boolean }) {
  const pasos: Paso[] = [{ tipo: "inicio" }, ...ternas.flatMap((_, i): Paso[] => [{ tipo: "terna", i }, { tipo: "ganador", i }]), { tipo: "fin" }];
  const [n, setN] = useState(0);
  const total = pasos.length;

  const avanzar = useCallback(() => setN((x) => Math.min(x + 1, total - 1)), [total]);
  const volver = useCallback(() => setN((x) => Math.max(x - 1, 0)), []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ([" ", "ArrowRight", "PageDown", "Enter"].includes(e.key)) {
        e.preventDefault();
        avanzar();
      } else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) {
        e.preventDefault();
        volver();
      } else if (e.key === "f" || e.key === "F") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.();
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [avanzar, volver]);

  const paso = pasos[n];

  return (
    <main
      onClick={avanzar}
      style={{ position: "fixed", inset: 0, background: "#000", display: "grid", placeItems: "center", cursor: "none", userSelect: "none" }}
    >
      <div
        key={n}
        style={{ width: "min(100vw, calc(100dvh * 16 / 9))", aspectRatio: "16 / 9", containerType: "inline-size", background: "var(--surface)", position: "relative", overflow: "hidden" }}
      >
        {paso.tipo === "inicio" && <Inicio total={ternas.length} />}
        {paso.tipo === "terna" && <PresentarTerna terna={ternas[paso.i]} numero={paso.i + 1} total={ternas.length} />}
        {paso.tipo === "ganador" && (
          <Ganador terna={ternas[paso.i]} numero={paso.i + 1} ultima={paso.i === ternas.length - 1} mostrarPorcentaje={mostrarPorcentaje} />
        )}
        {paso.tipo === "fin" && <Fin />}
      </div>
    </main>
  );
}

function Tecla({ texto }: { texto: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: px(10), color: "var(--on-band-muted)", fontSize: px(15) }}>
      <span style={{ display: "inline-grid", placeItems: "center", minWidth: px(72), height: px(28), borderRadius: px(8), boxShadow: `inset 0 0 0 ${px(1.5)} #5f8a8f`, fontWeight: 600, fontSize: px(13) }}>Espacio</span>
      {texto}
    </div>
  );
}

const marco: React.CSSProperties = { position: "absolute", inset: 0, padding: `${px(56)} ${px(64)}`, display: "flex", flexDirection: "column", gap: px(40) };

function Inicio({ total }: { total: number }) {
  return (
    <div style={{ ...marco, justifyContent: "center", alignItems: "flex-start" }}>
      <Image className="rv-entra" src={LOGO} alt="Jóvenes CV" width={96} height={96} style={{ width: px(96), height: px(96) }} priority />
      <h1 className="t-hero rv-entra" style={{ fontSize: px(200), animationDelay: "120ms" }}>
        JCV Awards<span className="pt rv-cae">.</span>
      </h1>
      <p className="rv-entra" style={{ fontSize: px(32), color: "var(--on-band-muted)", animationDelay: "240ms" }}>
        {total} ternas · Jóvenes Cristo Viviente
      </p>
      <div style={{ position: "absolute", left: px(64), bottom: px(56) }}>
        <Tecla texto="empieza con la terna 1" />
      </div>
    </div>
  );
}

function PresentarTerna({ terna, numero, total }: { terna: TernaRevelada; numero: number; total: number }) {
  return (
    <div style={marco}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: px(14) }}>
          <Image src={LOGO} alt="Jóvenes CV" width={48} height={48} style={{ width: px(48), height: px(48) }} />
          <span style={{ font: `700 ${px(22)}/1 var(--display)`, letterSpacing: "-0.02em" }}>JCV Awards</span>
        </div>
        <span className="chip" style={{ minHeight: px(40), fontSize: px(17), padding: `0 ${px(18)}` }}>
          Terna {numero} de {total}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: px(12) }}>
        <span className="rv-entra" style={{ fontSize: px(24), fontWeight: 500, color: "var(--on-band-muted)" }}>
          Los nominados son
        </span>
        <h1 className="t-hero rv-entra" style={{ fontSize: px(104), animationDelay: "100ms" }}>
          {terna.nombre}
          <span className="pt">.</span>
        </h1>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${terna.nominados.length}, minmax(0, 1fr))`, gap: px(32) }}>
        {terna.nominados.map((nom, k) => (
          <div key={nom.id} className="rv-entra" style={{ display: "flex", flexDirection: "column", gap: px(16), animationDelay: `${300 + k * 220}ms` }}>
            <Foto src={nom.foto} nombre={nom.nombre} radio={px(24)} fontSize={px(96)} className="rv-foto" />
            <span className="t-2" style={{ fontSize: px(32) }}>
              {nom.nombre}
            </span>
          </div>
        ))}
      </div>
      <div style={{ marginTop: "auto" }}>
        <Tecla texto="revela al ganador" />
      </div>
    </div>
  );
}

function Ganador({ terna, numero, ultima, mostrarPorcentaje }: { terna: TernaRevelada; numero: number; ultima: boolean; mostrarPorcentaje: boolean }) {
  const g = terna.ganadores;
  const empate = g.length > 1;
  const titulo = g.length === 0 ? "Sin votos" : g.map((x) => x.nombre).join(" y ");
  return (
    <div style={{ ...marco, flexDirection: "row", gap: px(64) }}>
      <div style={{ width: px(620), flex: "none", display: "grid", gap: px(16), gridTemplateRows: `repeat(${Math.max(1, g.length)}, minmax(0, 1fr))` }}>
        {(g.length ? g : [{ id: "-", nombre: "?" } as Nominado]).map((x) => (
          <Foto key={x.id} src={x.foto} nombre={x.nombre} radio={px(24)} fontSize={px(empate ? 120 : 180)} className="rv-foto-ganador" />
        ))}
      </div>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: px(32) }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span className="chip" style={{ minHeight: px(40), fontSize: px(17), padding: `0 ${px(18)}` }}>
            Terna {numero} · {terna.nombre}
          </span>
          <Image src={LOGO} alt="Jóvenes CV" width={48} height={48} style={{ width: px(48), height: px(48) }} />
        </div>
        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: px(20) }}>
          <span className="rv-entra" style={{ fontSize: px(28), fontWeight: 500, color: "var(--on-band-muted)" }}>
            {empate ? "¡Empate! El premio es para" : "Y el premio es para"}
          </span>
          <h1 className="t-hero rv-ganador" style={{ fontSize: px(empate || titulo.length > 18 ? 96 : 136), overflowWrap: "anywhere" }}>
            {titulo}
            <span className="pt rv-cae">.</span>
          </h1>
        </div>
        {mostrarPorcentaje && g.length > 0 && (
          <div className="rv-entra" style={{ display: "flex", flexDirection: "column", gap: px(12), maxWidth: px(560), animationDelay: "900ms" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: px(17) }}>
              <span style={{ fontWeight: 600 }}>{empate ? "Cada uno" : g[0].nombre}</span>
              <span className="muted">{terna.porcentaje}% de los votos</span>
            </div>
            <div className="barra" style={{ height: px(10) }}>
              <span className="rv-barra" style={{ width: `${terna.porcentaje}%` }} />
            </div>
          </div>
        )}
        <div style={{ marginTop: "auto" }}>
          <Tecla texto={ultima ? "termina" : `pasa a la terna ${numero + 1}`} />
        </div>
      </div>
    </div>
  );
}

function Fin() {
  return (
    <div style={{ ...marco, justifyContent: "center", alignItems: "center", textAlign: "center" }}>
      <Image className="rv-entra" src={LOGO} alt="Jóvenes CV" width={120} height={120} style={{ width: px(120), height: px(120) }} />
      <h1 className="t-hero rv-entra" style={{ fontSize: px(160), animationDelay: "120ms" }}>
        ¡Gracias por votar<span className="pt rv-cae">!</span>
      </h1>
      <p className="rv-entra" style={{ fontSize: px(32), color: "var(--on-band-muted)", animationDelay: "240ms" }}>
        Jóvenes Cristo Viviente
      </p>
    </div>
  );
}
