// JCV Awards · datos de PRUEBA guardados en un archivo de la compu (.jcv-datos/prueba.json, fuera de git).
// Solo para `npm run dev`. En la web publicada se usa la base Postgres (postgres.ts).
import { promises as fs } from "node:fs";
import { JOVEN_DEL_ANO } from "../categorias";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { PUNTOS_JUEZ, type Datos, type Estado, type Evento, type Integrante, type Resultados, type Voto } from "./tipos";

type Intento = { fallos: number; desde: string; bloqueadoHasta: string | null };
type Archivo = {
  estado: Estado;
  integrantes: Integrante[];
  votos: (Voto & { elecciones: Record<string, string> })[];
  eventos: Evento[];
  intentos?: Record<string, Intento>;
};

const RUTA = path.join(process.cwd(), ".jcv-datos", "prueba.json");

function semilla(): Archivo {
  const ahora = new Date().toISOString();
  // Integrantes inventados: "Integrante 01" … "Integrante 30", celulares 11 0000-0101, -0102, …
  const integrantes: Integrante[] = Array.from({ length: 30 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return { id: randomUUID(), nombre: `Integrante ${n}`, celular: `11000001${n}`, origen: "grupo", fallos: 0, bloqueadoHasta: null, creado: ahora, juez: false, enJovenDelAno: true };
  });
  return { estado: { votacionAbierta: true, mostrarPorcentaje: true, vinculos: {} }, integrantes, votos: [], eventos: [] };
}

// Una sola cola para que dos pedidos al mismo tiempo no pisen el archivo.
let cola: Promise<unknown> = Promise.resolve();
function enCola<T>(fn: () => Promise<T>): Promise<T> {
  const p = cola.then(fn, fn);
  cola = p.catch(() => {});
  return p;
}

async function leer(): Promise<Archivo> {
  try {
    const a = JSON.parse(await fs.readFile(RUTA, "utf8")) as Archivo;
    // Archivos de prueba viejos no tienen las marcas: por defecto, no es juez y sí aparece en Joven del Año.
    a.integrantes = a.integrantes.map((i) => ({ ...i, juez: i.juez === true, enJovenDelAno: i.enJovenDelAno !== false }));
    return a;
  } catch {
    const s = semilla();
    await escribir(s);
    return s;
  }
}
async function escribir(a: Archivo) {
  await fs.mkdir(path.dirname(RUTA), { recursive: true });
  await fs.writeFile(RUTA, JSON.stringify(a, null, 2));
}
function cambiar<T>(fn: (a: Archivo) => T): Promise<T> {
  return enCola(async () => {
    const a = await leer();
    const r = fn(a);
    await escribir(a);
    return r;
  });
}
const sinElecciones = ({ elecciones: _e, ...v }: Archivo["votos"][number]): Voto => v; // eslint-disable-line @typescript-eslint/no-unused-vars

export const datosArchivo: Datos = {
  estado: () =>
    enCola(async () => {
      const e = (await leer()).estado;
      return { ...e, vinculos: e.vinculos ?? {} }; // archivos viejos no tienen vínculos
    }),
  cambiarEstado: (c) => cambiar((a) => void (a.estado = { ...a.estado, ...c })),

  seguridad: async () => ({ revisado: false, problemas: [] }),

  integrantes: () => enCola(async () => (await leer()).integrantes),
  integrante: (id) => enCola(async () => (await leer()).integrantes.find((i) => i.id === id) ?? null),
  agregar: (lista) =>
    cambiar((a) => {
      let n = 0;
      for (const p of lista) {
        if (a.integrantes.some((i) => i.celular === p.celular)) continue;
        a.integrantes.push({ id: randomUUID(), ...p, fallos: 0, bloqueadoHasta: null, creado: new Date().toISOString(), juez: false, enJovenDelAno: true });
        n++;
      }
      return n;
    }),
  marcar: (id, m) =>
    cambiar((a) => {
      const i = a.integrantes.find((x) => x.id === id);
      if (!i) return;
      if (m.juez !== undefined) i.juez = m.juez;
      if (m.enJovenDelAno !== undefined) i.enJovenDelAno = m.enJovenDelAno;
    }),
  renombrar: (id, nombre) =>
    cambiar((a) => {
      const i = a.integrantes.find((x) => x.id === id);
      if (i) i.nombre = nombre;
    }),
  quitar: (id) =>
    cambiar((a) => {
      a.integrantes = a.integrantes.filter((i) => i.id !== id);
      a.votos = a.votos.filter((v) => v.integranteId !== id);
    }),

  registrarFallo: (id, max, minutos) =>
    cambiar((a) => {
      const i = a.integrantes.find((x) => x.id === id);
      if (!i) return { fallos: 0, bloqueadoHasta: null };
      const ahora = Date.now();
      if (i.bloqueadoHasta && Date.parse(i.bloqueadoHasta) <= ahora) {
        i.fallos = 0;
        i.bloqueadoHasta = null;
      }
      i.fallos += 1;
      if (i.fallos >= max) i.bloqueadoHasta = new Date(ahora + minutos * 60_000).toISOString();
      return { fallos: i.fallos, bloqueadoHasta: i.bloqueadoHasta };
    }),
  limpiarFallos: (id) =>
    cambiar((a) => {
      const i = a.integrantes.find((x) => x.id === id);
      if (i) Object.assign(i, { fallos: 0, bloqueadoHasta: null });
    }),

  registrarIntento: (clave, max, minutos, ventana) =>
    cambiar((a) => {
      const ahora = Date.now();
      a.intentos ??= {};
      let i = a.intentos[clave];
      const vencido = i && ((i.bloqueadoHasta && Date.parse(i.bloqueadoHasta) <= ahora) || (!i.bloqueadoHasta && Date.parse(i.desde) + ventana * 60_000 <= ahora));
      if (!i || vencido) i = a.intentos[clave] = { fallos: 0, desde: new Date(ahora).toISOString(), bloqueadoHasta: null };
      if (i.bloqueadoHasta) return { bloqueadoHasta: i.bloqueadoHasta };
      i.fallos += 1;
      if (i.fallos >= max) i.bloqueadoHasta = new Date(ahora + minutos * 60_000).toISOString();
      return { bloqueadoHasta: i.bloqueadoHasta };
    }),
  bloqueoDe: (claves) =>
    enCola(async () => {
      const ahora = Date.now();
      const intentos = (await leer()).intentos ?? {};
      const vigentes = claves.map((c) => intentos[c]?.bloqueadoHasta).filter((h): h is string => !!h && Date.parse(h) > ahora);
      return vigentes.sort().at(-1) ?? null;
    }),
  bloqueosActivos: () =>
    enCola(async () => Object.values((await leer()).intentos ?? {}).filter((i) => i.bloqueadoHasta && Date.parse(i.bloqueadoHasta) > Date.now()).length),
  liberarIntentos: () => cambiar((a) => void (a.intentos = {})),

  votos: () => enCola(async () => (await leer()).votos.map(sinElecciones)),
  votar: (integranteId, dispositivo, elecciones) =>
    cambiar((a) => {
      if (a.votos.some((v) => v.integranteId === integranteId && !v.anulado)) return "ya-voto" as const;
      a.votos.push({ id: randomUUID(), integranteId, dispositivo, hora: new Date().toISOString(), anulado: false, elecciones });
      return "ok" as const;
    }),
  anular: (integranteId) =>
    cambiar((a) => {
      const v = a.votos.find((x) => x.integranteId === integranteId && !x.anulado);
      if (v) v.anulado = true;
      return !!v;
    }),
  quienVoto: () =>
    enCola(async () => {
      const r: Record<string, Record<string, string[]>> = {};
      for (const v of (await leer()).votos) {
        if (v.anulado) continue;
        for (const [t, n] of Object.entries(v.elecciones)) ((r[t] ??= {})[n] ??= []).push(v.integranteId);
      }
      return r;
    }),
  resultados: () =>
    enCola(async () => {
      const r: Resultados = {};
      const a = await leer();
      const jueces = new Set(a.integrantes.filter((i) => i.juez).map((i) => i.id));
      for (const v of a.votos) {
        if (v.anulado) continue;
        for (const [t, n] of Object.entries(v.elecciones)) {
          // El voto de un juez vale doble solo en Joven del Año.
          const puntos = t === JOVEN_DEL_ANO && jueces.has(v.integranteId) ? PUNTOS_JUEZ : 1;
          r[t] ??= {};
          r[t][n] = (r[t][n] ?? 0) + puntos;
        }
      }
      return r;
    }),

  registrarEvento: (tipo, detalle = "") => cambiar((a) => void a.eventos.push({ tipo, detalle, hora: new Date().toISOString() })),
  eventos: () => enCola(async () => (await leer()).eventos),

  borrarTodo: () =>
    cambiar((a) => {
      a.integrantes = [];
      a.votos = [];
      a.eventos = [];
      a.intentos = {};
    }),
};
