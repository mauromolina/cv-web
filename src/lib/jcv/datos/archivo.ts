// JCV Awards · datos de PRUEBA guardados en un archivo de la compu (.jcv-datos/prueba.json, fuera de git).
// Solo para `npm run dev`. En la web publicada se usa la base Postgres (postgres.ts).
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { Datos, Estado, Evento, Integrante, Resultados, Voto } from "./tipos";

type Archivo = { estado: Estado; integrantes: Integrante[]; votos: (Voto & { elecciones: Record<string, string> })[]; eventos: Evento[] };

const RUTA = path.join(process.cwd(), ".jcv-datos", "prueba.json");

function semilla(): Archivo {
  const ahora = new Date().toISOString();
  // Integrantes inventados: "Integrante 01" … "Integrante 30", celulares 11 0000-0101, -0102, …
  const integrantes: Integrante[] = Array.from({ length: 30 }, (_, i) => {
    const n = String(i + 1).padStart(2, "0");
    return { id: randomUUID(), nombre: `Integrante ${n}`, celular: `11000001${n}`, origen: "grupo", fallos: 0, bloqueadoHasta: null, creado: ahora };
  });
  return { estado: { votacionAbierta: true, mostrarPorcentaje: true }, integrantes, votos: [], eventos: [] };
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
    return JSON.parse(await fs.readFile(RUTA, "utf8")) as Archivo;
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
  estado: () => enCola(async () => (await leer()).estado),
  cambiarEstado: (c) => cambiar((a) => void (a.estado = { ...a.estado, ...c })),

  integrantes: () => enCola(async () => (await leer()).integrantes),
  integrante: (id) => enCola(async () => (await leer()).integrantes.find((i) => i.id === id) ?? null),
  agregar: (lista) =>
    cambiar((a) => {
      let n = 0;
      for (const p of lista) {
        if (a.integrantes.some((i) => i.celular === p.celular)) continue;
        a.integrantes.push({ id: randomUUID(), ...p, fallos: 0, bloqueadoHasta: null, creado: new Date().toISOString() });
        n++;
      }
      return n;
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
  resultados: () =>
    enCola(async () => {
      const r: Resultados = {};
      for (const v of (await leer()).votos) {
        if (v.anulado) continue;
        for (const [t, n] of Object.entries(v.elecciones)) {
          r[t] ??= {};
          r[t][n] = (r[t][n] ?? 0) + 1;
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
    }),
};
