"use client";
// JCV Awards · panel de organizadores (tema Claro): Participación, Integrantes y Resultados.
import { useEffect, useMemo, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Alerta, Buscar, Candado, Copiar, Ojo, Pantalla, WhatsApp } from "@/components/jcv/Iconos";
import { claveNombre } from "@/lib/jcv/nombres";
import { NINGUNO, PUNTOS_JUEZ } from "@/lib/jcv/datos/tipos";
import type { Vinculo } from "@/lib/jcv/vinculos";
import {
  agregarPersona,
  anularVoto,
  borrarLista,
  cambiarNombre,
  marcarIntegrante,
  vincularNominado,
  cambiarTexto,
  cambiarPorcentaje,
  cambiarVotacion,
  desbloquear,
  importarLista,
  liberarCelulares,
  linkParaMandar,
  numerosCompletos,
  quitarPersona,
  salirPanel,
  verResultados,
  type ResultadoCategoria,
} from "./acciones";

export type Fila = {
  id: string;
  nombre: string;
  digitos: string;
  origen: "grupo" | "agregado";
  estado: "voto" | "falta" | "anulado";
  hora: string | null;
  repetido: boolean;
  /** Entró con un número en lugar del nombre: deshabilitada (no vota ni aparece) hasta que le pongan nombre. */
  sinNombre: boolean;
  juez: boolean;
  enJovenDelAno: boolean;
  revisar: string | null;
  bloqueado: number | null;
};

type Props = {
  filas: Fila[];
  celularesBloqueados: number;
  abierta: boolean;
  mostrarPorcentaje: boolean;
  resultadosVistos: { veces: number; ultima: string } | null;
  cierre: string;
  ceremonia: string;
  link: string;
  datosDePrueba: boolean;
  /** Tablas que la API pública de Supabase podría leer (RLS apagado o con políticas). Vacío = todo bien. */
  problemasSeguridad: string[];
  /** Qué integrante es cada nominado de las categorías fijas (para que nadie se vote a sí mismo). */
  vinculos: Vinculo[];
  /** Personas habilitadas, para elegir el vínculo a mano. */
  personas: { id: string; nombre: string }[];
  hayQueBorrar: boolean;
  fechaBorrado: string;
};

type Pestana = "part" | "int" | "res";
const ESTADO = { voto: "Votó", falta: "Falta", anulado: "Anulado" } as const;

const sinTildes = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Cómo se muestra el nombre en el panel (los que no tienen, sin dejar la celda vacía). */
const nombreDe = (f: Fila) => (f.sinNombre ? "Sin nombre" : f.nombre);

/** Pide el nombre nuevo y lo guarda. Devuelve el aviso si quedó repetido. */
function pedirNombre(f: Fila, iniciar: (fn: () => Promise<void>) => void) {
  const nuevo = prompt(
    f.sinNombre
      ? `Esta persona entró sin nombre (celular terminado en ${f.digitos}). Poné su nombre y apellido para que pueda votar:`
      : f.repetido ? `Hay otra persona llamada ${f.nombre}. Poné un nombre que los distinga (por ejemplo, con el apellido completo o una inicial):` : `Nuevo nombre para ${f.nombre}:`,
    f.sinNombre ? "" : f.nombre,
  );
  if (nuevo === null || !nuevo.trim() || nuevo.trim() === f.nombre) return;
  iniciar(async () => {
    const r = await cambiarNombre(f.id, nuevo);
    if (!r.ok) alert(r.mensaje);
  });
}

function SinNombre() {
  return (
    <span className="chip" style={{ minHeight: 24, fontSize: 12, marginLeft: 8, padding: "0 8px", background: "var(--nota-fondo)", color: "var(--nota-tinta)" }}>
      Sin nombre · deshabilitada
    </span>
  );
}

function Repetido() {
  return (
    <span className="chip" style={{ minHeight: 24, fontSize: 12, marginLeft: 8, padding: "0 8px", background: "var(--nota-fondo)", color: "var(--nota-tinta)" }}>
      Repetido
    </span>
  );
}

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

export function Panel(props: Props) {
  const router = useRouter();
  const [pestana, setPestana] = useState<Pestana>("part");
  const [ocupado, iniciar] = useTransition();

  // La participación se actualiza sola cada 30 segundos.
  useEffect(() => {
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 30_000);
    return () => clearInterval(t);
  }, [router]);

  // Los que no tienen nombre no pueden votar: no cuentan en la participación.
  const habilitadas = props.filas.filter((f) => !f.sinNombre);
  const sinNombre = props.filas.length - habilitadas.length;
  const votaron = habilitadas.filter((f) => f.estado === "voto").length;
  const total = habilitadas.length;
  // Un grupo por nombre repetido ("Juan Pérez" y "juan perez" son el mismo): primer nombre tal como está y cuántos son.
  const grupos = new Map<string, { nombre: string; cuantos: number }>();
  for (const f of props.filas.filter((x) => x.repetido)) {
    const g = grupos.get(claveNombre(f.nombre));
    if (g) g.cuantos++;
    else grupos.set(claveNombre(f.nombre), { nombre: f.nombre, cuantos: 1 });
  }
  const repetidos = [...grupos.values()].map((g) => `${g.nombre} (${g.cuantos})`);
  // Nominados que todavía no se sabe quién son en la lista: podrían votarse a sí mismos.
  const sinVincular = props.vinculos.filter((v) => v.estado === "sin" || v.estado === "dudoso");

  return (
    <div style={{ padding: 8 }}>
      <header
        style={{ position: "sticky", top: 8, zIndex: 10, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "8px 8px 8px 16px", borderRadius: 16, background: "var(--material)", backdropFilter: "blur(20px) saturate(180%)", WebkitBackdropFilter: "blur(20px) saturate(180%)", boxShadow: "var(--shadow-float)" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Image src="/landing/jcv-logo.png" alt="" width={32} height={32} style={{ filter: "invert(1)" }} />
          <span style={{ font: "700 17px/1 var(--display)", letterSpacing: "-0.02em" }}>JCV Awards · Panel</span>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <span className="chip">
            <span className={`dot ${props.abierta ? "dot--vivo" : "dot--gris"}`} />
            {props.abierta ? "Votación abierta" : "Votación cerrada"}
          </span>
          <button
            className="btn btn--ghost"
            disabled={ocupado}
            onClick={() => {
              const msg = props.abierta ? "¿Cerrar la votación? Nadie más va a poder votar (la podés volver a abrir)." : "¿Abrir la votación de nuevo?";
              if (confirm(msg)) iniciar(() => cambiarVotacion(!props.abierta));
            }}
          >
            {props.abierta ? "Cerrar votación" : "Abrir votación"}
          </button>
          <a className="btn" href="/jcv-awards/revelacion" target="_blank" rel="noreferrer">
            <Pantalla />
            Abrir revelación
          </a>
          <button className="btn btn--link apagado" style={{ padding: "0 8px" }} onClick={() => iniciar(() => salirPanel())}>
            Salir
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 1200, margin: "0 auto", padding: "40px 16px 48px", display: "flex", flexDirection: "column", gap: 28 }}>
        {props.datosDePrueba && (
          <p className="ok" style={{ background: "var(--nota-fondo)", color: "var(--nota-tinta)" }}>
            <Alerta />
            Estás viendo datos de prueba (no hay base de datos conectada). Nada de esto es real.
          </p>
        )}
        {repetidos.length > 0 && (
          <div className="ok" style={{ background: "var(--nota-fondo)", color: "var(--nota-tinta)", flexWrap: "wrap" }}>
            <Alerta />
            <span style={{ flex: "1 1 260px" }}>
              {repetidos.length === 1 ? "Hay un nombre repetido" : `Hay ${repetidos.length} nombres repetidos`}: {repetidos.join(", ")}. Al votar se ven iguales y alguien puede elegir el que no es: cambialos para que se distingan.
            </span>
            {pestana !== "int" && (
              <button className="btn btn--ghost" style={{ minHeight: 36, fontSize: 14 }} onClick={() => setPestana("int")}>
                Ir a Integrantes
              </button>
            )}
          </div>
        )}
        {sinNombre > 0 && (
          <div className="ok" style={{ background: "var(--nota-fondo)", color: "var(--nota-tinta)", flexWrap: "wrap" }}>
            <Alerta />
            <span style={{ flex: "1 1 260px" }}>
              {sinNombre === 1 ? "Hay 1 persona sin nombre" : `Hay ${sinNombre} personas sin nombre`} (en la lista venía el teléfono en lugar del nombre). No pueden votar ni aparecen en Joven del Año hasta que les pongas uno.
            </span>
            {pestana !== "int" && (
              <button className="btn btn--ghost" style={{ minHeight: 36, fontSize: 14 }} onClick={() => setPestana("int")}>
                Ir a Integrantes
              </button>
            )}
          </div>
        )}
        {props.problemasSeguridad.length > 0 && (
          <div className="aviso" role="alert" style={{ flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Alerta />
              Ojo: los datos de la votación podrían quedar a la vista por la API pública de Supabase.
            </span>
            {props.problemasSeguridad.map((p) => (
              <span key={p} style={{ fontWeight: 400 }}>
                {p}
              </span>
            ))}
            <span style={{ fontWeight: 400 }}>Corré el SQL de &quot;Seguridad de la base&quot; del LEEME en Supabase (SQL Editor) y recargá.</span>
          </div>
        )}
        {sinVincular.length > 0 && props.filas.length > 0 && (
          <div className="ok" style={{ background: "var(--nota-fondo)", color: "var(--nota-tinta)", flexWrap: "wrap" }}>
            <Alerta />
            <span style={{ flex: "1 1 260px" }}>
              {sinVincular.length === 1 ? "Hay 1 nominado sin vincular" : `Hay ${sinVincular.length} nominados sin vincular`} con la lista: {sinVincular.map((v) => v.nombre).join(", ")}. Elegí quién es cada uno para que no se pueda votar a sí mismo.
            </span>
            {pestana !== "int" && (
              <button className="btn btn--ghost" style={{ minHeight: 36, fontSize: 14 }} onClick={() => setPestana("int")}>
                Ir a Integrantes
              </button>
            )}
          </div>
        )}
        {props.hayQueBorrar && (
          <p className="aviso">
            <Alerta />
            Ya pasaron 7 días de la ceremonia: borrá la lista de integrantes (pestaña Integrantes, abajo de todo).
          </p>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-end", justifyContent: "space-between", gap: 16 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <h1 className="t-1" style={{ fontSize: "clamp(36px, 6vw, 48px)" }}>
              Así va la votación
            </h1>
            <p className="small muted">Cierra el {props.cierre}. En Resultados, «Quién» muestra quiénes votaron a cada nominado.</p>
          </div>
          <div className="chips" role="group" aria-label="Vista">
            {(
              [
                ["part", "Participación"],
                ["int", "Integrantes"],
                ["res", "Resultados"],
              ] as const
            ).map(([id, label]) => (
              <button key={id} className="chip" aria-pressed={pestana === id} onClick={() => setPestana(id)}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {pestana === "part" && <Participacion {...props} filas={habilitadas} votaron={votaron} total={total} ocupado={ocupado} iniciar={iniciar} />}
        {pestana === "int" && (
          <>
            <Integrantes {...props} />
            <Nominados vinculos={props.vinculos} personas={props.personas} />
          </>
        )}
        {pestana === "res" && <Resultados {...props} />}
      </main>
    </div>
  );
}

/* ---------------- Participación ---------------- */

type Filtro = "todos" | "votaron" | "faltan" | "revisar";

function Participacion({ filas, celularesBloqueados, votaron, total, link, ocupado, iniciar }: Props & { votaron: number; total: number; ocupado: boolean; iniciar: (fn: () => Promise<void>) => void }) {
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [busca, setBusca] = useState("");
  const [copiado, setCopiado] = useState<string | null>(null);

  const faltan = total - votaron;
  const revisar = filas.filter((f) => f.revisar).length;
  const bloqueados = filas.filter((f) => f.bloqueado).length;
  const recordatorio = `Faltan ${faltan} para votar en los JCV Awards. Entrá, elegí tu nombre y poné los últimos 4 números de tu celu: ${link}`;

  const visibles = useMemo(() => {
    let r = filas;
    if (filtro === "votaron") r = r.filter((f) => f.estado === "voto");
    if (filtro === "faltan") r = r.filter((f) => f.estado !== "voto");
    if (filtro === "revisar") r = r.filter((f) => f.revisar || f.bloqueado || f.repetido);
    const q = sinTildes(busca.trim());
    if (q) r = r.filter((f) => sinTildes(f.nombre).includes(q) || f.digitos.includes(q));
    return r;
  }, [filas, filtro, busca]);

  const avisar = async (que: string, texto: string) => {
    if (await copiar(texto)) {
      setCopiado(que);
      setTimeout(() => setCopiado(null), 2000);
    }
  };

  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
        <Tarjeta titulo="Votaron">
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            <span className="num" style={{ fontSize: 56 }}>
              {votaron}
            </span>
            <span className="small muted">de {total}</span>
          </div>
          <div className="barra">
            <span style={{ width: `${total ? (votaron / total) * 100 : 0}%` }} />
          </div>
        </Tarjeta>
        <Tarjeta titulo="Faltan">
          <span className="num" style={{ fontSize: 56 }}>
            {faltan}
          </span>
          <span className="small muted">Mandales el recordatorio</span>
        </Tarjeta>
        <Tarjeta titulo="Para revisar">
          <span className="num" style={{ fontSize: 56, color: revisar ? "var(--accent-ink)" : undefined }}>
            {revisar}
          </span>
          <span className="small muted">Un mismo dispositivo votó por varios nombres</span>
        </Tarjeta>
        <Tarjeta titulo="Nombres bloqueados">
          <span className="num" style={{ fontSize: 56 }}>
            {bloqueados}
          </span>
          <span className="small muted">5 intentos fallidos, se libera en 15 min</span>
          {celularesBloqueados > 0 && (
            <span className="small" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              <span style={{ color: "var(--peligro)", fontWeight: 600 }}>
                + {celularesBloqueados} {celularesBloqueados === 1 ? "celular bloqueado" : "celulares bloqueados"}
              </span>
              <button
                className="btn btn--link"
                style={{ fontSize: 14 }}
                disabled={ocupado}
                onClick={() => {
                  if (confirm("¿Desbloquear todos los celulares? Hacelo si alguien te escribe que no puede entrar.")) iniciar(() => liberarCelulares());
                }}
              >
                Desbloquear
              </button>
            </span>
          )}
        </Tarjeta>
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
        <section className="card" style={{ flex: "999 1 560px", minWidth: 0, padding: "8px 0 0" }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 16px" }}>
            <div className="chips" role="group" aria-label="Filtrar">
              {(
                [
                  ["todos", "Todos"],
                  ["votaron", "Votaron"],
                  ["faltan", "Faltan"],
                  ["revisar", "Para revisar"],
                ] as const
              ).map(([id, label]) => (
                <button key={id} className="chip" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>
                  {label}
                </button>
              ))}
            </div>
            <Buscador valor={busca} onCambio={setBusca} />
          </div>
          <div style={{ overflowX: "auto" }}>
            <table className="tabla">
              <thead>
                <tr>
                  <th>Integrante</th>
                  <th>Celular</th>
                  <th>Estado</th>
                  <th>Hora</th>
                  <th>Para revisar</th>
                  <th>
                    <span className="sr">Acciones</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((f) => (
                  <tr key={f.id}>
                    <td style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                      {f.nombre}
                      {f.repetido && <Repetido />}
                    </td>
                    <td className="muted tabular" style={{ whiteSpace: "nowrap" }}>
                      •••• {f.digitos}
                    </td>
                    <td>
                      <Estado estado={f.estado} />
                    </td>
                    <td className="muted tabular">{f.hora ?? "—"}</td>
                    <td>
                      {f.revisar && (
                        <span className="alerta">
                          <Alerta style={{ width: 16, height: 16 }} />
                          {f.revisar}
                        </span>
                      )}
                      {f.bloqueado && (
                        <span className="alerta" style={{ color: "var(--peligro)" }}>
                          <Candado style={{ width: 16, height: 16 }} />
                          Bloqueado {f.bloqueado} min
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {f.bloqueado && (
                        <button className="btn btn--link" style={{ fontSize: 14, marginRight: 14 }} disabled={ocupado} onClick={() => iniciar(() => desbloquear(f.id))}>
                          Desbloquear
                        </button>
                      )}
                      {f.estado === "voto" && (
                        <button
                          className="btn btn--link"
                          style={{ fontSize: 14 }}
                          disabled={ocupado}
                          onClick={() => {
                            if (confirm(`¿Anular el voto de ${f.nombre}? Sus votos dejan de contar y puede votar de nuevo.`)) iniciar(() => anularVoto(f.id));
                          }}
                        >
                          Anular voto
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {visibles.length === 0 && (
                  <tr>
                    <td colSpan={6} className="muted" style={{ textAlign: "center", padding: 32 }}>
                      No hay nadie con ese filtro.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
            <span className="t-3">Link para el grupo</span>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 48, padding: "0 6px 0 14px", borderRadius: 12, background: "var(--surface-sunken)" }}>
              <span style={{ fontWeight: 600, fontSize: 15 }}>{link}</span>
              <button className="btn btn--ghost btn--icono" aria-label="Copiar link" style={{ minHeight: 36 }} onClick={() => avisar("link", `https://${link}`)}>
                <Copiar />
              </button>
            </div>
            {copiado === "link" && <span className="cap muted">Link copiado.</span>}
          </div>
          <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
            <span className="t-3">Recordatorio</span>
            <p className="small" style={{ padding: 14, borderRadius: 12, background: "var(--surface-sunken)" }}>
              {recordatorio}
            </p>
            <button className="btn" style={{ width: "100%" }} onClick={() => avisar("rec", recordatorio)}>
              {copiado === "rec" ? "¡Copiado!" : "Copiar mensaje"}
            </button>
            <button
              className="btn btn--ghost"
              style={{ width: "100%" }}
              onClick={() =>
                avisar(
                  "faltan",
                  filas
                    .filter((f) => f.estado !== "voto")
                    .map((f) => f.nombre)
                    .join("\n"),
                )
              }
            >
              {copiado === "faltan" ? "¡Copiado!" : "Copiar nombres de los que faltan"}
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}

function Tarjeta({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
      <span className="cap muted">{titulo}</span>
      {children}
    </div>
  );
}

function Estado({ estado }: { estado: Fila["estado"] }) {
  return (
    <span className="estado">
      <span className={`dot ${estado === "voto" ? "" : "dot--gris"}`} />
      {ESTADO[estado]}
    </span>
  );
}

function Buscador({ valor, onCambio }: { valor: string; onCambio: (v: string) => void }) {
  return (
    <label style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 44, padding: "0 14px", borderRadius: 12, background: "var(--surface-sunken)", minWidth: 220 }}>
      <Buscar style={{ color: "var(--ink-muted)" }} />
      <input
        placeholder="Buscar integrante"
        aria-label="Buscar integrante"
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        style={{ border: 0, background: "none", font: "500 15px var(--text)", color: "var(--ink)", outline: "none", width: "100%" }}
      />
    </label>
  );
}

/* ---------------- Integrantes ---------------- */

function Integrantes({ filas, fechaBorrado, cierre, ceremonia }: Props) {
  const [numeros, setNumeros] = useState<Record<string, string> | null>(null);
  const [busca, setBusca] = useState("");
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevoCel, setNuevoCel] = useState("");
  const [mensaje, setMensaje] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pegar, setPegar] = useState(false);
  const [lista, setLista] = useState("");
  const [importado, setImportado] = useState<{ agregados: number; repetidos: number; raros: string[]; sinNombre: number } | null>(null);
  const [confirmar, setConfirmar] = useState("");
  const [borrado, setBorrado] = useState<{ ok: boolean; mensaje: string } | null>(null);
  const [ocupado, iniciar] = useTransition();

  // Los conteos son de las personas habilitadas; las que no tienen nombre van aparte.
  const habilitadas = filas.filter((f) => !f.sinNombre);
  const sinNombre = filas.length - habilitadas.length;
  const agregados = habilitadas.filter((f) => f.origen === "agregado").length;
  const jueces = habilitadas.filter((f) => f.juez).length;
  const enJoven = habilitadas.filter((f) => f.enJovenDelAno).length;
  const visibles = useMemo(() => {
    const q = sinTildes(busca.trim());
    const r = q ? filas.filter((f) => sinTildes(nombreDe(f)).includes(q) || f.digitos.includes(q)) : filas;
    // Los que no tienen nombre, arriba de todo: son los que hay que arreglar.
    return [...r.filter((f) => f.sinNombre), ...r.filter((f) => !f.sinNombre)];
  }, [filas, busca]);

  const mandar = (id: string) => {
    // Se abre la pestaña ya (si no, el navegador la bloquea) y después se le pone el link.
    const ventana = window.open("about:blank", "_blank");
    iniciar(async () => {
      const url = await linkParaMandar(id);
      if (!url) return void ventana?.close();
      if (ventana) ventana.location.href = url;
      else window.location.href = url;
    });
  };

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
      <section className="card" style={{ flex: "999 1 560px", minWidth: 0, padding: "8px 0 0" }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 16px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span className="t-3">Quiénes pueden votar</span>
            <span className="cap muted">
              {habilitadas.length} personas{sinNombre ? ` · ${sinNombre} sin nombre` : ""} · {agregados} {agregados === 1 ? "agregada" : "agregadas"} a mano · {jueces} {jueces === 1 ? "juez" : "jueces"} · {enJoven} en Joven del Año
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <Buscador valor={busca} onCambio={setBusca} />
            <button
              className="chip"
              aria-pressed={!!numeros}
              disabled={ocupado}
              onClick={() => (numeros ? setNumeros(null) : iniciar(async () => setNumeros(await numerosCompletos())))}
            >
              <Ojo style={{ width: 16, height: 16 }} />
              {numeros ? "Ocultar números" : "Mostrar números"}
            </button>
            <button className="btn btn--ghost" style={{ fontSize: 15 }} onClick={() => setPegar((p) => !p)}>
              Pegar lista del grupo
            </button>
          </div>
        </div>

        {pegar && (
          <form
            style={{ padding: "4px 16px 16px", display: "flex", flexDirection: "column", gap: 10 }}
            onSubmit={(e) => {
              e.preventDefault();
              iniciar(async () => {
                const r = await importarLista(lista);
                setImportado(r);
                if (r.raros.length === 0) setLista("");
              });
            }}
          >
            <div className="campo">
              <label htmlFor="lista">Una persona por renglón: nombre y celular (también podés pegar las columnas nombre y teléfono de una planilla)</label>
              <textarea id="lista" className="input" value={lista} onChange={(e) => setLista(e.target.value)} placeholder={"Juan Pérez, 11 1234-5678\nAna Gómez +54 9 11 2345-6789"} style={{ background: "var(--surface-raised)" }} />
              <span className="cap muted">Si un celular ya está cargado, no se repite. Si en lugar del nombre viene un número, la persona entra deshabilitada hasta que le pongas nombre. Los números se guardan solo en la base de datos.</span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <button className="btn" disabled={ocupado || !lista.trim()}>
                Agregar a la lista
              </button>
              {importado && (
                <span className="small">
                  Se agregaron {importado.agregados}
                  {importado.sinNombre ? ` · ${importado.sinNombre} sin nombre, ponéselo en la lista` : ""}
                  {importado.repetidos ? ` · ${importado.repetidos} ya estaban` : ""}
                  {importado.raros.length ? ` · ${importado.raros.length} renglones no se entendieron (quedaron en el cuadro)` : ""}.
                </span>
              )}
            </div>
            {importado && importado.raros.length > 0 && (
              <p className="aviso" style={{ flexDirection: "column", gap: 4 }}>
                No se entendieron:
                {importado.raros.slice(0, 8).map((r) => (
                  <span key={r} style={{ fontWeight: 400 }}>
                    {r}
                  </span>
                ))}
              </p>
            )}
          </form>
        )}

        <div style={{ overflowX: "auto" }}>
          <table className="tabla">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Celular</th>
                <th>Origen</th>
                <th title={`Vota también Joven Servicial y Joven Adorador, y en Joven del Año su voto vale ${PUNTOS_JUEZ} puntos`}>Juez</th>
                <th title="Si aparece como opción en Joven del Año. Sacá a adultos y mentores.">En Joven del Año</th>
                <th>Estado</th>
                <th>
                  <span className="sr">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((f) => (
                <tr key={f.id}>
                  <td style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                    {f.sinNombre ? <span className="muted" style={{ fontStyle: "italic", fontWeight: 500 }}>Sin nombre</span> : f.nombre}
                    {f.sinNombre && <SinNombre />}
                    {f.repetido && <Repetido />}
                  </td>
                  <td className="tabular" style={{ whiteSpace: "nowrap" }}>
                    {numeros?.[f.id] ?? `•• ••••-${f.digitos}`}
                  </td>
                  <td>
                    <span className="chip" style={{ minHeight: 28, fontSize: 13, background: f.origen === "agregado" ? "var(--chip-destacado)" : undefined }}>
                      {f.origen === "agregado" ? "Agregado" : "Grupo"}
                    </span>
                  </td>
                  <td>
                    <label className="marca">
                      <input type="checkbox" checked={f.juez} disabled={ocupado} onChange={(e) => { const v = e.target.checked; iniciar(() => marcarIntegrante(f.id, { juez: v })); }} />
                      <span className="sr">{nombreDe(f)} es juez</span>
                    </label>
                  </td>
                  <td>
                    <label className="marca">
                      <input type="checkbox" checked={f.enJovenDelAno} disabled={ocupado} onChange={(e) => { const v = e.target.checked; iniciar(() => marcarIntegrante(f.id, { enJovenDelAno: v })); }} />
                      <span className="sr">{nombreDe(f)} aparece en Joven del Año</span>
                    </label>
                  </td>
                  <td>
                    <Estado estado={f.estado} />
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <button
                      className="btn btn--link"
                      style={{ fontSize: 14, marginRight: 14, color: f.repetido || f.sinNombre ? "var(--accent-ink)" : undefined, fontWeight: f.repetido || f.sinNombre ? 700 : undefined }}
                      disabled={ocupado}
                      onClick={() => pedirNombre(f, iniciar)}
                    >
                      {f.sinNombre ? "Ponerle nombre" : "Cambiar nombre"}
                    </button>
                    <button
                      className="btn btn--link"
                      style={{ fontSize: 14, marginRight: 14, gap: 6 }}
                      disabled={ocupado || f.sinNombre}
                      title={f.sinNombre ? "Primero ponele nombre" : undefined}
                      onClick={() => mandar(f.id)}
                    >
                      <WhatsApp style={{ width: 16, height: 16 }} />
                      Mandar link
                    </button>
                    <button
                      className="btn btn--link apagado"
                      style={{ fontSize: 14 }}
                      disabled={ocupado}
                      onClick={() => {
                        const extra = f.estado === "voto" ? " Ya votó: su voto también se borra." : "";
                        if (confirm(`¿Quitar a ${nombreDe(f)} de la lista?${extra}`)) iniciar(() => quitarPersona(f.id));
                      }}
                    >
                      Quitar
                    </button>
                  </td>
                </tr>
              ))}
              {visibles.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted" style={{ textAlign: "center", padding: 32 }}>
                    {filas.length ? "No hay nadie con ese nombre." : "Todavía no hay nadie en la lista. Pegá la lista del grupo."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <aside style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 16 }}>
        <FechasQueVen cierre={cierre} ceremonia={ceremonia} />
        <form
          className="card"
          style={{ padding: 20, display: "flex", flexDirection: "column", gap: 16 }}
          onSubmit={(e) => {
            e.preventDefault();
            iniciar(async () => {
              const r = await agregarPersona(nuevoNombre, nuevoCel);
              setMensaje({ ok: r.ok, texto: r.mensaje });
              if (r.ok) {
                setNuevoNombre("");
                setNuevoCel("");
              }
            });
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <span className="t-3">Agregar persona</span>
            <span className="small muted">Para quien viene y no está en el grupo.</span>
          </div>
          <div className="campo">
            <label htmlFor="nuevo-nombre">Nombre y apellido</label>
            <input id="nuevo-nombre" className="input" value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} placeholder="Cómo lo van a buscar" style={{ background: "var(--surface-raised)" }} />
          </div>
          <div className="campo">
            <label htmlFor="nuevo-cel">Celular</label>
            <input id="nuevo-cel" className="input" value={nuevoCel} onChange={(e) => setNuevoCel(e.target.value)} inputMode="tel" placeholder="11 1234-5678" style={{ background: "var(--surface-raised)" }} />
            <span className="cap muted">Va a votar con los últimos 4 dígitos de este número.</span>
          </div>
          {mensaje && (
            <p className={mensaje.ok ? "ok" : "aviso"} role="status">
              {mensaje.texto}
            </p>
          )}
          <button type="submit" className="btn btn--lg" style={{ width: "100%" }} disabled={ocupado}>
            Agregar a la lista
          </button>
        </form>
        <div className="card" style={{ padding: 20, display: "flex", gap: 12, alignItems: "flex-start" }}>
          <Candado style={{ color: "var(--accent-ink)", marginTop: 2 }} />
          <p className="small muted">Los números completos solo los ven los organizadores y quedan ocultos hasta que tocás “Mostrar números”. La lista se borra 7 días después de la ceremonia.</p>
        </div>
        <form
          className="card"
          style={{ padding: 20, display: "flex", flexDirection: "column", gap: 12 }}
          onSubmit={(e) => {
            e.preventDefault();
            if (!confirm("Esto borra para siempre la lista, los votos y los resultados. ¿Seguro?")) return;
            iniciar(async () => setBorrado(await borrarLista(confirmar)));
          }}
        >
          <span className="t-3">Borrar la lista</span>
          <p className="small muted">Desde el {fechaBorrado}. Borra integrantes, números, votos y resultados. No se puede deshacer.</p>
          <div className="campo">
            <label htmlFor="confirmar">Escribí BORRAR para confirmar</label>
            <input id="confirmar" className="input" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} autoComplete="off" style={{ background: "var(--surface-raised)" }} />
          </div>
          {borrado && <p className={borrado.ok ? "ok" : "aviso"}>{borrado.mensaje}</p>}
          <button className="btn btn--peligro" disabled={ocupado || confirmar.trim().toUpperCase() !== "BORRAR"}>
            Borrar todo
          </button>
        </form>
      </aside>
    </div>
  );
}

/* ---------------- Resultados ---------------- */

/** Ventana con la lista de quienes votaron a un nominado (decisión de Mauro, 27/12, con la votación cerrada). */
function QuienVoto({ categoria, nominado, cerrar }: { categoria: string; nominado: ResultadoCategoria["nominados"][number]; cerrar: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [cerrar]);
  const jueces = nominado.votantes.filter((v) => v.juez).length;
  return (
    <div
      role="presentation"
      onClick={cerrar}
      style={{ position: "fixed", inset: 0, zIndex: 50, display: "grid", placeItems: "center", padding: 16, background: "rgba(5,6,26,0.75)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Quién votó a ${nominado.nombre}`}
        className="card"
        onClick={(e) => e.stopPropagation()}
        style={{ width: "min(440px, 100%)", maxHeight: "80vh", padding: 20, display: "flex", flexDirection: "column", gap: 14, background: "var(--jcv-azul-noche)", boxShadow: "var(--shadow-float)" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <span className="cap muted">{categoria}</span>
            <span className="t-3">{nominado.nombre}</span>
            <span className="small muted">
              {nominado.votantes.length} {nominado.votantes.length === 1 ? "persona lo votó" : "personas lo votaron"}
              {jueces > 0 && ` (${jueces} ${jueces === 1 ? "juez" : "jueces"})`} · {nominado.votos} {nominado.votos === 1 ? "punto" : "puntos"}
            </span>
          </div>
          <button type="button" className="btn btn--ghost" onClick={cerrar} autoFocus style={{ color: "var(--ink)" }}>
            Cerrar
          </button>
        </div>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 2 }}>
          {nominado.votantes.map((v, i) => (
            <li key={i} style={{ display: "flex", justifyContent: "space-between", padding: "8px 2px", borderTop: i ? "1px solid var(--line, rgba(0,0,0,0.08))" : 0, fontSize: 15 }}>
              <span>{v.nombre}</span>
              {v.juez && <span className="cap" style={{ color: "var(--accent)" }}>Juez</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Cierre y ceremonia: se cambian acá sin publicar de nuevo (por ejemplo, si se alarga la votación). */
function FechasQueVen({ cierre, ceremonia }: { cierre: string; ceremonia: string }) {
  const [c, setC] = useState(cierre);
  const [e, setE] = useState(ceremonia);
  const [msj, setMsj] = useState<{ ok: boolean; texto: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  const guardar = (cual: "cierre" | "ceremonia", texto: string) =>
    iniciar(async () => {
      const r = await cambiarTexto(cual, texto);
      setMsj({ ok: r.ok, texto: r.mensaje });
    });
  return (
    <div className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span className="t-3">Fechas que ven todos</span>
        <span className="small muted">La votación no se cierra sola: alguien toca &quot;Cerrar votación&quot; arriba. Esto es solo el texto.</span>
      </div>
      <div className="campo">
        <label htmlFor="txt-cierre">La votación cierra el…</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input id="txt-cierre" className="input" value={c} onChange={(ev) => setC(ev.target.value)} placeholder="sábado 26/12 a las 22 h" style={{ background: "var(--surface-raised)", flex: 1, minWidth: 0 }} />
          <button type="button" className="btn btn--ghost" disabled={ocupado || c.trim() === cierre} onClick={() => guardar("cierre", c)}>
            Guardar
          </button>
        </div>
        <span className="cap muted">Se ve en la entrada (&quot;Cierra el …&quot;) y arriba del panel.</span>
      </div>
      <div className="campo">
        <label htmlFor="txt-ceremonia">Ceremonia</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input id="txt-ceremonia" className="input" value={e} onChange={(ev) => setE(ev.target.value)} placeholder="Sábado 26/12" style={{ background: "var(--surface-raised)", flex: 1, minWidth: 0 }} />
          <button type="button" className="btn btn--ghost" disabled={ocupado || e.trim() === ceremonia} onClick={() => guardar("ceremonia", e)}>
            Guardar
          </button>
        </div>
        <span className="cap muted">Se ve en &quot;¡Votaste!&quot;, al terminar.</span>
      </div>
      {msj && (
        <p className={msj.ok ? "ok" : "aviso"} role="status">
          {msj.texto}
        </p>
      )}
    </div>
  );
}

const ESTADO_VINCULO: Record<Vinculo["estado"], { texto: string; pendiente: boolean }> = {
  auto: { texto: "Por nombre", pendiente: false },
  manual: { texto: "Elegido a mano", pendiente: false },
  ninguno: { texto: "No está en la lista", pendiente: false },
  dudoso: { texto: "Dudoso", pendiente: true },
  sin: { texto: "Sin vincular", pendiente: true },
};

/** Quién de la lista es cada nominado. Así la opción propia se ve pero no se puede votar. */
function Nominados({ vinculos, personas }: { vinculos: Vinculo[]; personas: { id: string; nombre: string }[] }) {
  const [ocupado, iniciar] = useTransition();
  const nombre = new Map(personas.map((p) => [p.id, p.nombre]));
  const filas = [...vinculos].sort((a, b) => Number(ESTADO_VINCULO[b.estado].pendiente) - Number(ESTADO_VINCULO[a.estado].pendiente) || a.nombre.localeCompare(b.nombre, "es"));
  return (
    <section className="card" style={{ padding: "8px 0 0" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 2, padding: "12px 16px" }}>
        <span className="t-3">Nominados y quién es cada uno en la lista</span>
        <span className="cap muted">
          Así nadie se puede votar a sí mismo: ve su opción, pero no la puede elegir. Se vinculan solos por nombre; completá los dudosos y los que falten antes de abrir la votación. &quot;Moira y Demián&quot; usa lo que elijas para cada uno.
        </span>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="tabla">
          <thead>
            <tr>
              <th>Nominado</th>
              <th>Estado</th>
              <th>Es…</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((v) => {
              const e = ESTADO_VINCULO[v.estado];
              const valor = v.estado === "manual" ? (v.integranteId ?? "") : v.estado === "ninguno" ? NINGUNO : "";
              const auto =
                v.estado === "auto" && v.integranteId
                  ? `Automático: ${nombre.get(v.integranteId) ?? "?"}`
                  : v.estado === "dudoso"
                    ? `Elegí quién es (hay ${v.candidatos.length} posibles)`
                    : "Elegí quién es (no hay nadie con ese nombre)";
              return (
                <tr key={v.clave}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{v.nombre}</div>
                    <div className="cap muted">{v.categorias.join(" · ")}</div>
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <span className="chip" style={{ minHeight: 26, fontSize: 12, padding: "0 10px", ...(e.pendiente ? { background: "var(--nota-fondo)", color: "var(--nota-tinta)" } : {}) }}>
                      {e.texto}
                      {v.estado === "dudoso" ? ` · ${v.candidatos.length} posibles` : ""}
                    </span>
                  </td>
                  <td>
                    <select
                      className="input"
                      aria-label={`Quién es ${v.nombre} en la lista`}
                      value={valor}
                      disabled={ocupado}
                      onChange={(ev) => {
                        const nuevo = ev.target.value;
                        iniciar(() => vincularNominado(v.clave, nuevo));
                      }}
                      style={{ minHeight: 40, fontSize: 15, background: "var(--surface-raised)", maxWidth: 320 }}
                    >
                      <option value="">{auto}</option>
                      {v.candidatos.length > 0 && (
                        <optgroup label="Posibles">
                          {v.candidatos.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nombre}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Toda la lista">
                        {personas.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre}
                          </option>
                        ))}
                      </optgroup>
                      <option value={NINGUNO}>No está en la lista (no vota)</option>
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Resultados({ mostrarPorcentaje, resultadosVistos }: Props) {
  const [resultados, setResultados] = useState<ResultadoCategoria[] | null>(null);
  const [ocupado, iniciar] = useTransition();
  const [quien, setQuien] = useState<{ categoria: string; nominado: ResultadoCategoria["nominados"][number] } | null>(null);

  return (
    <>
      {!resultados ? (
        <section className="noche" style={{ borderRadius: 24, padding: "64px 24px", display: "flex", flexDirection: "column", alignItems: "center", gap: 18, textAlign: "center" }}>
          <Candado style={{ width: 40, height: 40, color: "var(--accent)" }} />
          <h2 className="t-2" style={{ fontSize: "clamp(30px, 5vw, 40px)" }}>
            Los resultados están guardados
          </h2>
          <p className="lead muted" style={{ maxWidth: 560 }}>
            Se ven categoría por categoría en la pantalla de revelación, durante la ceremonia. Así nadie se entera antes.
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
            <a className="btn btn--glow btn--lg" href="/jcv-awards/revelacion" target="_blank" rel="noreferrer">
              Abrir revelación
            </a>
            <button
              className="btn btn--ghost btn--lg"
              style={{ color: "var(--ink)", boxShadow: "inset 0 0 0 1.5px var(--ink-muted)" }}
              disabled={ocupado}
              onClick={() => {
                if (confirm("¿Ver los resultados antes de la ceremonia? Queda registrado que los abriste.")) iniciar(async () => setResultados(await verResultados()));
              }}
            >
              Ver resultados igual
            </button>
          </div>
          <p className="cap muted">
            {resultadosVistos ? `Ya se abrieron ${resultadosVistos.veces} ${resultadosVistos.veces === 1 ? "vez" : "veces"} (la última ${resultadosVistos.ultima}).` : "Si los abrís antes, queda registrado."}
          </p>
        </section>
      ) : (
        <>
        <p className="small muted">En Joven del Año son puntos: el voto de un juez vale {PUNTOS_JUEZ} y el de los demás, 1. Joven Servicial y Joven Adorador las votan solo los jueces.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
          {resultados.map((t, i) => (
            <section key={t.id} className="card" style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <span className="cap muted">
                  Categoría {i + 1} · {t.total} {t.total === 1 ? "punto" : "puntos"}
                </span>
                <span className="t-3">{t.nombre}</span>
              </div>
              {t.nominados.map((n, k) => (
                <div key={n.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, fontSize: 15 }}>
                    <span style={{ fontWeight: k === 0 && n.votos > 0 ? 700 : 500 }}>{n.nombre}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span className="muted tabular">
                        {n.votos} · {t.total ? Math.round((n.votos / t.total) * 100) : 0}%
                      </span>
                      {n.votantes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setQuien({ categoria: t.nombre, nominado: n })}
                          aria-label={`Ver quién votó a ${n.nombre}`}
                          style={{ border: 0, borderRadius: 999, padding: "4px 10px", background: "var(--surface-raised)", color: "var(--accent)", font: "600 13px var(--text)", cursor: "pointer" }}
                        >
                          Quién
                        </button>
                      )}
                    </span>
                  </div>
                  <div className="barra">
                    <span style={{ width: `${t.total ? (n.votos / t.total) * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
            </section>
          ))}
        </div>
        </>
      )}
      {quien && <QuienVoto categoria={quien.categoria} nominado={quien.nominado} cerrar={() => setQuien(null)} />}
      <PorcentajeRevelacion mostrar={mostrarPorcentaje} />
    </>
  );
}

function PorcentajeRevelacion({ mostrar }: { mostrar: boolean }) {
  const [ocupado, iniciar] = useTransition();
  return (
    <label className="card" style={{ padding: 20, display: "flex", alignItems: "center", gap: 12, cursor: "pointer" }}>
      <input type="checkbox" checked={mostrar} disabled={ocupado} onChange={(e) => iniciar(() => cambiarPorcentaje(e.target.checked))} style={{ width: 20, height: 20, accentColor: "var(--action)" }} />
      <span className="small">Mostrar el porcentaje de votos del ganador en la pantalla de revelación</span>
    </label>
  );
}
