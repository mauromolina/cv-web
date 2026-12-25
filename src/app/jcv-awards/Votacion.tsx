"use client";
// JCV Awards · el recorrido del que vota: entrar → una pantalla por categoría → revisar → "Votaste".
import { TituloAwards } from "@/components/jcv/TituloAwards";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Image from "next/image";
import type { Categoria } from "@/lib/jcv/categorias";
import { linkWhatsApp } from "@/lib/jcv/config";
import { Foto } from "@/components/jcv/Foto";
import { fotoChica } from "@/lib/jcv/fotos";
import { Check, Flecha, Info, Volver, WhatsApp } from "@/components/jcv/Iconos";
import { entrar, enviarVotos, salir } from "./acciones";

type Props = {
  abierta: boolean;
  nombres: { id: string; nombre: string }[];
  categorias: Categoria[];
  /** Si ya había entrado y todavía no votó: quién es (el id sirve para que no se vote a sí mismo). */
  sigueComo: { id: string; nombre: string } | null;
  cierre: string;
  ceremonia: string;
  lugar: string;
  /** A quién pedirle que te sume al grupo. */
  contactos: { nombre: string; numero: string }[];
  whatsappOrganizador: string;
};

type Pantalla =
  | { p: "entrar" }
  | { p: "categoria"; i: number }
  | { p: "revisar" }
  | { p: "listo"; nombre: string }
  | { p: "ya-voto"; nombre: string; cuando: string };

const GUARDADO = "jcv-elecciones";
const LOGO = "/landing/jcv-logo.png";

export function Votacion(props: Props) {
  const [pantalla, setPantalla] = useState<Pantalla>(props.sigueComo ? { p: "categoria", i: 0 } : { p: "entrar" });
  const [nombre, setNombre] = useState(props.sigueComo?.nombre ?? "");
  const [votanteId, setVotanteId] = useState(props.sigueComo?.id ?? "");
  // Uno se ve en las categorías donde está nominado, pero no se puede elegir (ver VotarCategoria).
  const categorias = props.categorias;
  const [elecciones, setElecciones] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  // Si recarga la página a mitad de camino, no pierde lo que ya eligió.
  useEffect(() => {
    if (!props.sigueComo) return;
    try {
      const g = JSON.parse(sessionStorage.getItem(GUARDADO) ?? "{}");
      if (g && typeof g === "object") setElecciones(g); // eslint-disable-line react-hooks/set-state-in-effect
    } catch {}
  }, [props.sigueComo]);
  useEffect(() => {
    try {
      sessionStorage.setItem(GUARDADO, JSON.stringify(elecciones));
    } catch {}
  }, [elecciones]);

  // Cada pantalla nueva arranca arriba de todo.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pantalla]);

  if (!props.abierta && pantalla.p !== "listo") return <Cerrada />;

  if (pantalla.p === "entrar")
    return (
      <Entrar
        {...props}
        onEntrar={(id, digitos) =>
          iniciar(async () => {
            setError(null);
            const r = await entrar(id, digitos);
            if (r.tipo === "error") return setError(r.mensaje);
            setNombre(r.nombre);
            setVotanteId(id);
            if (r.tipo === "ya-voto") return setPantalla({ p: "ya-voto", nombre: r.nombre, cuando: r.cuando });
            setElecciones({});
            setPantalla({ p: "categoria", i: 0 });
          })
        }
        error={error}
        enviando={enviando}
      />
    );

  if (pantalla.p === "categoria") {
    const i = pantalla.i;
    const t = categorias[i];
    return (
      <VotarCategoria
        key={t.id}
        categoria={t}
        numero={i + 1}
        total={categorias.length}
        elegido={elecciones[t.id]}
        votanteId={votanteId}
        onElegir={(n) => setElecciones((e) => ({ ...e, [t.id]: n }))}
        onAnterior={() => {
          if (i > 0) return setPantalla({ p: "categoria", i: i - 1 });
          void salir();
          setPantalla({ p: "entrar" });
        }}
        onSiguiente={() => setPantalla(i + 1 < categorias.length ? { p: "categoria", i: i + 1 } : { p: "revisar" })}
      />
    );
  }

  if (pantalla.p === "revisar")
    return (
      <Revisar
        categorias={categorias}
        elecciones={elecciones}
        nombre={nombre}
        error={error}
        enviando={enviando}
        onCambiar={(i) => setPantalla({ p: "categoria", i })}
        onEnviar={() =>
          iniciar(async () => {
            setError(null);
            const r = await enviarVotos(elecciones);
            if (r.tipo === "error") {
              setError(r.mensaje);
              if (r.volver) setPantalla({ p: "entrar" });
              return;
            }
            sessionStorage.removeItem(GUARDADO);
            setPantalla(r.tipo === "ok" ? { p: "listo", nombre: r.nombre } : { p: "ya-voto", nombre: r.nombre, cuando: r.cuando });
          })
        }
      />
    );

  if (pantalla.p === "listo") return <Listo nombre={pantalla.nombre} ceremonia={props.ceremonia} lugar={props.lugar} />;

  return (
    <YaVoto
      nombre={pantalla.nombre}
      cuando={pantalla.cuando}
      whatsapp={props.whatsappOrganizador}
      onOtroNombre={() => {
        setError(null);
        setPantalla({ p: "entrar" });
      }}
    />
  );
}

/* ---------------- Entrar ---------------- */

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function Entrar({ nombres, contactos, cierre, onEntrar, error, enviando }: Props & { onEntrar: (id: string, digitos: string) => void; error: string | null; enviando: boolean }) {
  const [texto, setTexto] = useState("");
  const [elegido, setElegido] = useState<{ id: string; nombre: string } | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(0);
  const [digitos, setDigitos] = useState(["", "", "", ""]);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const sugerencias = useMemo(() => {
    const q = sinTildes(texto.trim());
    if (!q) return [];
    const palabras = q.split(/\s+/);
    return nombres.filter((n) => palabras.every((p) => sinTildes(n.nombre).split(/\s+/).some((w) => w.startsWith(p)))).slice(0, 8);
  }, [texto, nombres]);

  const elegir = (n: { id: string; nombre: string }) => {
    setElegido(n);
    setTexto(n.nombre);
    setAbierto(false);
    refs.current[0]?.focus();
  };

  const escribirDigito = (i: number, v: string) => {
    const solo = v.replace(/\D/g, "");
    if (solo.length > 1) {
      // Pegó varios números juntos
      const d = solo.slice(-4).padEnd(4, "").split("").slice(0, 4);
      const nuevos = [0, 1, 2, 3].map((k) => d[k] ?? "");
      setDigitos(nuevos);
      refs.current[Math.min(3, solo.length - 1)]?.focus();
      return;
    }
    const nuevos = [...digitos];
    nuevos[i] = solo;
    setDigitos(nuevos);
    if (solo && i < 3) refs.current[i + 1]?.focus();
  };

  const completo = elegido && digitos.every((d) => d.length === 1);

  return (
    <main className="movil entra" style={{ gap: 20 }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 16, paddingTop: 8 }}>
        <Image className="medalla" src="/jcv-awards/medalla.jpg" alt="" width={168} height={168} priority style={{ mixBlendMode: "screen" }} />
        <TituloAwards tamano="clamp(48px, 14.5vw, 66px)" centrado />
        <p className="lead muted">Elegí a tu favorito en cada categoría. Es un voto por persona y es secreto.</p>
        <span className="chip">
          <span className="dot dot--vivo" />
          Votación abierta
        </span>
        {cierre && <span className="cap muted">Cierra el {cierre}</span>}
      </div>

      <form
        className="card"
        style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}
        onSubmit={(e) => {
          e.preventDefault();
          if (completo && !enviando) onEntrar(elegido.id, digitos.join(""));
        }}
      >
        <div className="campo" style={{ position: "relative" }}>
          <label htmlFor="jcv-nombre">Tu nombre</label>
          <input
            id="jcv-nombre"
            className="input"
            value={texto}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            role="combobox"
            aria-expanded={abierto && sugerencias.length > 0}
            aria-controls="jcv-sugerencias"
            aria-autocomplete="list"
            placeholder="Empezá a escribir"
            onChange={(e) => {
              setTexto(e.target.value);
              setElegido(null);
              setAbierto(true);
              setActiva(0);
            }}
            onFocus={() => setAbierto(true)}
            onBlur={() => setTimeout(() => setAbierto(false), 150)}
            onKeyDown={(e) => {
              if (!abierto || sugerencias.length === 0) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiva((a) => Math.min(a + 1, sugerencias.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiva((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                elegir(sugerencias[activa]);
              }
            }}
          />
          {abierto && !elegido && sugerencias.length > 0 && (
            <ul id="jcv-sugerencias" className="sugerencias" role="listbox">
              {sugerencias.map((n, k) => (
                <li key={n.id} role="option" aria-selected={k === activa}>
                  <button type="button" data-activa={k === activa} onPointerDown={(e) => {
                      // Elegir apenas se toca (antes de que el campo pierda el foco y se cierre la lista).
                      e.preventDefault();
                      elegir(n);
                    }}
                    onClick={() => elegir(n)}>
                    {n.nombre}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {texto.trim() && !elegido && sugerencias.length === 0 ? (
            <span className="cap muted">No encontramos ese nombre en la lista del grupo. Probá con tu apellido.</span>
          ) : (
            <span className="cap muted">{elegido ? <>Elegiste <strong>{elegido.nombre}</strong>.</> : "Empezá a escribir y elegilo de la lista del grupo."}</span>
          )}
        </div>

        <fieldset className="campo" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="etiqueta" style={{ marginBottom: 8, padding: 0 }}>
            Últimos 4 dígitos de tu celular
          </legend>
          <div style={{ display: "flex", gap: 10 }}>
            {digitos.map((d, i) => (
              <input
                key={i}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                className="digito"
                value={d}
                inputMode="numeric"
                autoComplete="off"
                maxLength={i === 0 ? 4 : 1}
                aria-label={`Dígito ${i + 1}`}
                onChange={(e) => escribirDigito(i, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Backspace" && !digitos[i] && i > 0) refs.current[i - 1]?.focus();
                }}
                onFocus={(e) => e.target.select()}
              />
            ))}
          </div>
        </fieldset>

        {error && (
          <p className="aviso" role="alert">
            <Info style={{ marginTop: 2 }} />
            {error}
          </p>
        )}

        <button type="submit" className="btn btn--lg" style={{ width: "100%" }} disabled={!completo || enviando}>
          {enviando ? "Entrando…" : "Entrar a votar"}
          {!enviando && <Flecha />}
        </button>
      </form>

      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <Info style={{ color: "var(--on-band-muted)", marginTop: 1 }} />
        <p className="cap muted">
          ¿No estás en el grupo? No vas a poder votar hasta que te sumen: pedile a{" "}
          {contactos.map((c, k) => (
            <span key={c.nombre}>
              {k > 0 && (k === contactos.length - 1 ? " o " : ", ")}
              <span style={{ fontWeight: 600 }}>{c.nombre}</span>
            </span>
          ))}{" "}
          que te agreguen :)
        </p>
      </div>
    </main>
  );
}

/* ---------------- Una categoría ---------------- */

function Encabezado({ titulo, progreso, onVolver, total, actual }: { titulo: string; progreso: number; onVolver: () => void; total: number; actual: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <button type="button" className="btn btn--ghost btn--icono" aria-label="Volver" onClick={onVolver}>
          <Volver />
        </button>
        <span className="rotulo">{titulo}</span>
        <span style={{ width: 44 }} />
      </div>
      <div className="barra" role="progressbar" aria-valuenow={actual} aria-valuemin={0} aria-valuemax={total} aria-label="Progreso">
        <span style={{ width: `${progreso}%` }} />
      </div>
    </div>
  );
}

function VotarCategoria({ categoria, numero, total, elegido, votanteId, onElegir, onAnterior, onSiguiente }: { categoria: Categoria; numero: number; total: number; elegido?: string; votanteId: string; onElegir: (id: string) => void; onAnterior: () => void; onSiguiente: () => void }) {
  // De 6 nominados para arriba, la lista se achica un poco para que entre mejor en el celular.
  const muchos = categoria.nominados.length > 5;
  // Joven del Año (son todos los del grupo): con buscador.
  const [busca, setBusca] = useState("");
  const q = sinTildes(busca.trim());
  const lista = q ? categoria.nominados.filter((n) => sinTildes(n.nombre).includes(q)) : categoria.nominados;
  // La opción propia (o un nominado doble del que es parte) se ve, pero no se puede elegir.
  const esPropia = (n: { personas?: string[] }) => !!votanteId && !!n.personas?.includes(votanteId);
  const estaNominado = categoria.nominados.some(esPropia);
  const elegidoValido = categoria.nominados.find((n) => n.id === elegido && !esPropia(n));
  const elegidoNombre = elegidoValido?.nombre;
  return (
    <main className="movil entra">
      <Encabezado titulo={`Categoría ${numero} de ${total}`} progreso={(numero / (total + 1)) * 100} actual={numero} total={total} onVolver={onAnterior} />
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <h1 className="t-1" style={{ fontSize: 40 }}>
          {categoria.nombre}
        </h1>
        <p className="small muted">{categoria.todos ? "Buscá y tocá a tu favorito." : "Tocá a tu favorito. Podés cambiarlo antes de enviar."}</p>
        {estaNominado && !categoria.todos && <p className="small nominado-aviso">¡Estás nominado en esta categoría! Tu nombre se ve, pero no te podés votar.</p>}
      </div>
      {categoria.todos && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <input
            className="input"
            type="search"
            placeholder="Buscar por nombre"
            aria-label="Buscar por nombre"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            autoComplete="off"
            enterKeyHint="search"
          />
          {elegidoNombre && (
            <span className="small muted">
              Elegiste: <strong style={{ color: "var(--ink)" }}>{elegidoNombre}</strong>
            </span>
          )}
        </div>
      )}
      <div role="radiogroup" aria-label="Nominados" style={{ display: "flex", flexDirection: "column", gap: muchos ? 8 : 12 }}>
        {lista.map((n, i) => {
          const propia = esPropia(n);
          return (
            <button
              key={n.id}
              type="button"
              className={`opcion opcion--entra${propia ? " opcion--propia" : ""}`}
              role="radio"
              aria-checked={!propia && elegido === n.id}
              aria-disabled={propia || undefined}
              disabled={propia}
              onClick={() => !propia && onElegir(n.id)}
              // cada nominado entra un poco después que el anterior (cascada); en listas largas, solo los primeros 10
              style={{ ...(categoria.todos ? { padding: "14px 16px", minHeight: 56 } : muchos ? { padding: 10 } : {}), "--i": Math.min(i, 10) } as unknown as React.CSSProperties}
            >
              {/* En Joven del Año no hay fotos de todos: solo el nombre, para que la lista sea pareja. */}
              {!categoria.todos && <Foto src={fotoChica(n.foto)} nombre={n.nombre} size={muchos ? 56 : 72} fontSize={muchos ? 18 : 22} />}
              <span style={{ flex: 1, display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                <span className="t-3">{n.nombre}</span>
                {propia && <span className="sos-vos">Sos vos · no te podés votar</span>}
              </span>
              {!propia && (
                <span className="radio">
                  <Check style={{ width: 14, height: 14, strokeWidth: 3 }} />
                </span>
              )}
            </button>
          );
        })}
        {categoria.todos && lista.length === 0 && <p className="small muted">No hay nadie con ese nombre. Probá con otra parte del nombre.</p>}
      </div>
      <div className="pie-fijo" style={{ display: "flex", gap: 10 }}>
        <button type="button" className="btn btn--ghost btn--lg" style={{ flex: 1 }} onClick={onAnterior}>
          Anterior
        </button>
        <button type="button" className="btn btn--lg" style={{ flex: 2 }} disabled={!elegidoValido} onClick={onSiguiente}>
          Siguiente
          <Flecha />
        </button>
      </div>
    </main>
  );
}

/* ---------------- Revisar ---------------- */

function Revisar({ categorias, elecciones, nombre, error, enviando, onCambiar, onEnviar }: { categorias: Categoria[]; elecciones: Record<string, string>; nombre: string; error: string | null; enviando: boolean; onCambiar: (i: number) => void; onEnviar: () => void }) {
  const falta = categorias.findIndex((t) => !elecciones[t.id]);
  return (
    <main className="movil entra" style={{ gap: 20 }}>
      <Encabezado titulo="Último paso" progreso={100} actual={categorias.length} total={categorias.length} onVolver={() => onCambiar(categorias.length - 1)} />
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h1 className="t-1" style={{ fontSize: 40 }}>
          Revisá tus votos<span className="pt">.</span>
        </h1>
        <p className="small muted">Votando como {nombre}.</p>
      </div>
      <ul className="card" style={{ listStyle: "none", margin: 0, padding: "4px 16px" }}>
        {categorias.map((t, i) => {
          const n = t.nominados.find((x) => x.id === elecciones[t.id]);
          return (
            <li key={t.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: i < categorias.length - 1 ? "1px solid var(--line)" : 0 }}>
              <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
                <span className="cap muted">
                  Categoría {i + 1} · {t.nombre}
                </span>
                <span style={{ fontWeight: 600, fontSize: 17, color: n ? undefined : "var(--peligro)" }}>{n?.nombre ?? "Sin elegir"}</span>
              </div>
              <button type="button" className="btn btn--link" style={{ fontSize: 15 }} onClick={() => onCambiar(i)}>
                Cambiar
              </button>
            </li>
          );
        })}
      </ul>
      {error && (
        <p className="aviso" role="alert">
          <Info style={{ marginTop: 2 }} />
          {error}
        </p>
      )}
      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
        {falta >= 0 ? (
          <button type="button" className="btn btn--lg" style={{ width: "100%" }} onClick={() => onCambiar(falta)}>
            Te falta elegir en la categoría {falta + 1}
          </button>
        ) : (
          <button type="button" className="btn btn--lg" style={{ width: "100%" }} disabled={enviando} onClick={onEnviar}>
            {enviando ? "Enviando…" : "Enviar mis votos"}
          </button>
        )}
        <p className="cap muted" style={{ textAlign: "center" }}>
          Una vez enviados no se pueden cambiar.
        </p>
      </div>
    </main>
  );
}

/* ---------------- Listo ---------------- */

function Listo({ nombre, ceremonia, lugar }: { nombre: string; ceremonia: string; lugar: string }) {
  return (
    <main className="movil entra" style={{ paddingTop: 24 }}>
      <div style={{ position: "relative", height: 260, borderRadius: 24, overflow: "hidden", flex: "none" }}>
        <Image src="/landing/jovenes/09.jpg" alt="Chicos de Jóvenes CV sonriendo en una reunión" fill sizes="480px" style={{ objectFit: "cover", objectPosition: "center 30%" }} priority />
        <div style={{ position: "absolute", inset: "auto 0 0 0", height: "60%", background: "var(--velo-foto)" }} />
        <div style={{ position: "absolute", inset: 0, borderRadius: "inherit", boxShadow: "var(--foto-filo)", background: "var(--destello)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", left: 16, bottom: 16, width: 56, height: 56, borderRadius: "50%", background: "var(--action)", display: "grid", placeItems: "center" }}>
          <Check style={{ width: 28, height: 28, color: "var(--on-action)", strokeWidth: 2.5 }} />
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h1 className="t-hero" style={{ fontSize: 72 }}>
          Votaste<span className="pt">.</span>
        </h1>
        <p className="lead muted">Gracias, {nombre}. Tus votos ya están guardados y nadie va a ver qué elegiste.</p>
      </div>
      <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 6 }}>
        <span className="cap muted">Los ganadores se conocen en la ceremonia</span>
        <span className="t-3">{ceremonia}</span>
        <span className="small muted">{lugar}</span>
      </div>
      <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: 10 }}>
        <Image src={LOGO} alt="Jóvenes CV" width={32} height={32} />
        <span className="cap muted">Podés cerrar esta página.</span>
      </div>
    </main>
  );
}

/* ---------------- Ya votó ---------------- */

function YaVoto({ nombre, cuando, whatsapp, onOtroNombre }: { nombre: string; cuando: string; whatsapp: string; onOtroNombre: () => void }) {
  return (
    <main className="movil entra" style={{ paddingTop: 24 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Image src={LOGO} alt="Jóvenes CV" width={40} height={40} />
        <span style={{ fontWeight: 600, fontSize: 15 }}>JCV Awards</span>
      </div>
      <div style={{ width: 64, height: 64, borderRadius: "50%", background: "var(--surface-raised)", display: "grid", placeItems: "center", marginTop: 40 }}>
        <Info style={{ width: 30, height: 30, color: "var(--ink)" }} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <h1 className="t-1" style={{ fontSize: 48 }}>
          Este nombre ya votó<span className="pt">.</span>
        </h1>
        <p className="lead muted">
          {nombre} votó {cuando}.
        </p>
      </div>
      <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <span className="t-3">¿No fuiste vos?</span>
          <p className="small muted">Avisale a Fede o Cami. Anulamos ese voto y podés votar de nuevo.</p>
        </div>
        {whatsapp && (
          <a
            className="btn btn--lg"
            style={{ width: "100%" }}
            target="_blank"
            rel="noreferrer"
            href={linkWhatsApp(whatsapp, `Hola, soy ${nombre}. Quise votar en los JCV Awards y me dice que mi nombre ya votó, pero no fui yo.`)}
          >
            <WhatsApp />
            Avisar por WhatsApp
          </a>
        )}
      </div>
      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
        <button type="button" className="btn btn--ghost btn--lg" style={{ width: "100%" }} onClick={onOtroNombre}>
          Elegí otro nombre
        </button>
        <p className="cap muted" style={{ textAlign: "center" }}>
          ¿Te equivocaste de nombre? Volvé y buscá el tuyo.
        </p>
      </div>
    </main>
  );
}

/* ---------------- Cerrada ---------------- */

function Cerrada() {
  return (
    <main className="movil entra" style={{ justifyContent: "center" }}>
      <Image src={LOGO} alt="Jóvenes CV" width={56} height={56} />
      <h1 className="t-1" style={{ fontSize: 48 }}>
        La votación cerró<span className="pt">.</span>
      </h1>
      <p className="lead muted">Gracias a todos los que votaron. Los ganadores se conocen en la ceremonia.</p>
    </main>
  );
}
