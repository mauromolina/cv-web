"use client";
// JCV Awards · revelación en 16:9. Barra espaciadora (o flecha derecha, o un clic) avanza; flecha izquierda vuelve.
// La pantalla se diseñó a 1600×900: las medidas van en "cqw" (1cqw = 16px a ese tamaño) y se adaptan a cualquier proyector.
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import type { Nominado } from "@/lib/jcv/categorias";
import { Foto } from "@/components/jcv/Foto";
import { FondoVivo } from "@/components/jcv/FondoVivo";
import { TituloAwards } from "@/components/jcv/TituloAwards";

export type CategoriaRevelada = {
  id: string;
  nombre: string;
  nominados: Nominado[];
  ganadores: Nominado[];
  porcentaje: number;
  /** Joven del Año: en vez de todos, se presentan los más votados. */
  finalistas?: boolean;
};

type Paso = { tipo: "inicio" } | { tipo: "categoria"; i: number } | { tipo: "ganador"; i: number } | { tipo: "fin" };

const LOGO = "/landing/jcv-logo.png";
const px = (n: number) => `${n / 16}cqw`; // medida del diseño (px a 1600 de ancho) → cqw

/**
 * Baja todas las fotos apenas se abre la revelación y las guarda en memoria (como "blob").
 * Después ya no se pide nada a internet: si se corta el Wi-Fi del salón, las fotos se ven igual.
 * Si alguna falla, la reintenta cada 5 segundos. Devuelve con qué dirección mostrar cada foto.
 */
function useFotosPrecargadas(urls: string[]) {
  const [listas, setListas] = useState<Record<string, string>>({});
  const clave = urls.join("|");
  useEffect(() => {
    let vivo = true;
    const creadas: string[] = [];
    const bajar = async (u: string): Promise<void> => {
      try {
        const r = await fetch(u, { cache: "force-cache" });
        if (!r.ok) throw new Error(String(r.status));
        const url = URL.createObjectURL(await r.blob());
        creadas.push(url);
        // Decodificarla antes evita el parpadeo la primera vez que aparece.
        const img = new window.Image();
        img.src = url;
        await img.decode().catch(() => {});
        if (vivo) setListas((l) => ({ ...l, [u]: url }));
      } catch {
        if (vivo) setTimeout(() => vivo && void bajar(u), 5000);
      }
    };
    clave.split("|").filter(Boolean).forEach((u) => void bajar(u));
    return () => {
      vivo = false;
      creadas.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [clave]);
  return { ver: (u?: string) => (u ? (listas[u] ?? u) : undefined), listas: Object.keys(listas).length };
}

export function Revelacion({ categorias, mostrarPorcentaje }: { categorias: CategoriaRevelada[]; mostrarPorcentaje: boolean }) {
  const urls = [...new Set(categorias.flatMap((c) => [...c.nominados, ...c.ganadores].map((x) => x.foto)).filter((u): u is string => !!u))].sort();
  const fotos = useFotosPrecargadas(urls);
  const pasos: Paso[] = [{ tipo: "inicio" }, ...categorias.flatMap((_, i): Paso[] => [{ tipo: "categoria", i }, { tipo: "ganador", i }]), { tipo: "fin" }];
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
      style={{ position: "fixed", inset: 0, background: "var(--jcv-fondo-revelacion)", display: "grid", placeItems: "center", cursor: "none", userSelect: "none" }}
    >
      <div style={{ width: "min(100vw, calc(100dvh * 16 / 9))", aspectRatio: "16 / 9", containerType: "inline-size", background: "var(--fondo-capa), var(--fondo)", position: "relative", overflow: "hidden" }}>
        {/* El fondo queda fuera del paso: los halos y las partículas siguen su movimiento al avanzar */}
        <FondoVivo fijo={false} />
        <div key={n} className="stage-capa" style={{ position: "absolute", inset: 0 }}>
        {paso.tipo === "inicio" && <Inicio total={categorias.length} fotosListas={fotos.listas} fotosTotal={urls.length} />}
        {paso.tipo === "categoria" && <PresentarCategoria categoria={categorias[paso.i]} numero={paso.i + 1} total={categorias.length} ver={fotos.ver} />}
        {paso.tipo === "ganador" && (
          <Ganador categoria={categorias[paso.i]} numero={paso.i + 1} ultima={paso.i === categorias.length - 1} mostrarPorcentaje={mostrarPorcentaje} ver={fotos.ver} />
        )}
        {paso.tipo === "fin" && <Fin />}
        </div>
      </div>
    </main>
  );
}

function Tecla({ texto }: { texto: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: px(10), color: "var(--on-band-muted)", fontSize: px(15) }}>
      <span style={{ display: "inline-grid", placeItems: "center", minWidth: px(72), height: px(28), borderRadius: px(8), boxShadow: `inset 0 0 0 ${px(1.5)} var(--line-strong)`, fontWeight: 600, fontSize: px(13) }}>Espacio</span>
      {texto}
    </div>
  );
}

const marco: React.CSSProperties = { position: "absolute", inset: 0, padding: `${px(56)} ${px(64)}`, display: "flex", flexDirection: "column", gap: px(40) };

function Inicio({ total, fotosListas, fotosTotal }: { total: number; fotosListas: number; fotosTotal: number }) {
  return (
    <div style={{ ...marco, justifyContent: "center", alignItems: "flex-start" }}>
      <Image className="rv-entra medalla" src="/jcv-awards/medalla.jpg" alt="" width={380} height={380} style={{ width: px(220), height: px(220), mixBlendMode: "screen" }} priority />
      <div className="rv-entra" style={{ animationDelay: "120ms" }}>
        <TituloAwards tamano={px(190)} />
      </div>
      <p className="rv-entra" style={{ fontSize: px(32), color: "var(--on-band-muted)", animationDelay: "240ms" }}>
        {total} categorías · Jóvenes Cristo Viviente
      </p>
      <div style={{ position: "absolute", left: px(64), bottom: px(56) }}>
        <Tecla texto="empieza con la categoría 1" />
      </div>
      {/* Para quien maneja la compu: hasta que diga "listas", no conviene cortar internet. */}
      {fotosTotal > 0 && (
        <div style={{ position: "absolute", right: px(64), bottom: px(56), fontSize: px(15), color: "var(--on-band-muted)" }}>
          {fotosListas < fotosTotal ? `Cargando fotos ${fotosListas}/${fotosTotal}…` : `Fotos listas (${fotosTotal})`}
        </div>
      )}
    </div>
  );
}

type Ver = (u?: string) => string | undefined;

function PresentarCategoria({ categoria, numero, total, ver }: { categoria: CategoriaRevelada; numero: number; total: number; ver: Ver }) {
  const cant = categoria.nominados.length;
  return (
    <div style={marco}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: px(14) }}>
          <Image src={LOGO} alt="Jóvenes CV" width={48} height={48} style={{ width: px(48), height: px(48) }} />
          <span style={{ font: `700 ${px(22)}/1 var(--display)`, letterSpacing: "-0.02em" }}>JCV Awards</span>
        </div>
        <span className="chip" style={{ minHeight: px(40), fontSize: px(17), padding: `0 ${px(18)}` }}>
          Categoría {numero} de {total}
        </span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: px(12) }}>
        <span className="rv-entra" style={{ fontSize: px(24), fontWeight: 500, color: "var(--on-band-muted)" }}>
          {categoria.finalistas ? "Los más votados son" : "Los nominados son"}
        </span>
        <h1 className="t-hero rv-entra" style={{ fontSize: px(cant > 5 ? 88 : 104), animationDelay: "100ms" }}>
          {categoria.nombre}
        </h1>
      </div>
      {/* Todos en una fila: de 3 a 8 nominados. Las fotos son verticales y se achican cuantos más son. */}
      <div style={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: `repeat(${Math.max(1, cant)}, minmax(0, 1fr))`, gap: px(cant > 5 ? 20 : 32), alignItems: "start", alignContent: "end" }}>
        {categoria.nominados.map((nom, k) => (
          <div key={nom.id} className="rv-entra" style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: px(14), animationDelay: `${300 + k * (cant > 5 ? 160 : 220)}ms` }}>
            <Foto src={ver(nom.foto)} nombre={nom.nombre} radio={px(cant > 5 ? 18 : 24)} fontSize={px(cant > 5 ? 56 : 88)} className="rv-foto" style={{ height: "auto", aspectRatio: "1 / 1" }} />
            <span className="t-2" style={{ fontSize: px(cant > 6 ? 24 : cant > 5 ? 27 : 32), overflowWrap: "anywhere" }}>
              {nom.nombre}
            </span>
          </div>
        ))}
      </div>
      <div>
        <Tecla texto="revela al ganador" />
      </div>
    </div>
  );
}

function Ganador({ categoria, numero, ultima, mostrarPorcentaje, ver }: { categoria: CategoriaRevelada; numero: number; ultima: boolean; mostrarPorcentaje: boolean; ver: Ver }) {
  const g = categoria.ganadores;
  const empate = g.length > 1;
  const titulo = g.length === 0 ? "Sin votos" : g.map((x) => x.nombre).join(" y ");
  return (
    <div style={{ ...marco, flexDirection: "row", gap: px(64) }}>
      {/* Fotos cuadradas con esquinas redondeadas (v2). Con empate se achican para entrar una debajo de otra. */}
      <div style={{ width: px(620), flex: "none", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: px(16) }}>
        {(g.length ? g : [{ id: "-", nombre: "?" } as Nominado]).map((x, _, todos) => {
          const lado = Math.min(620, (780 - 16 * (todos.length - 1)) / todos.length);
          return <Foto key={x.id} src={ver(x.foto)} nombre={x.nombre} radio={px(lado * 0.08)} fontSize={px(lado * 0.3)} className="rv-foto-ganador" style={{ width: px(lado), height: px(lado), flex: "none" }} />;
        })}
      </div>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: px(32) }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span className="chip" style={{ minHeight: px(40), fontSize: px(17), padding: `0 ${px(18)}` }}>
            Categoría {numero} · {categoria.nombre}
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
              <span className="muted">{categoria.porcentaje}% de los votos</span>
            </div>
            <div className="barra" style={{ height: px(10) }}>
              <span className="rv-barra" style={{ width: `${categoria.porcentaje}%` }} />
            </div>
          </div>
        )}
        <div style={{ marginTop: "auto" }}>
          <Tecla texto={ultima ? "termina" : `pasa a la categoría ${numero + 1}`} />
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
