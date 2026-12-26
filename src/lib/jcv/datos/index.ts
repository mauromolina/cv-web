// JCV Awards · elige dónde se guardan los datos.
// - Con JCV_DATABASE_URL (o POSTGRES_URL / DATABASE_URL, que crean Neon y Supabase en Vercel): base Postgres.
// - Sin base, en `npm run dev` (o con JCV_DATOS_PRUEBA=1): archivo de prueba .jcv-datos/prueba.json.
import "server-only";
import postgres from "postgres";
import type { Datos } from "./tipos";
import { crearDatosSql } from "./sql";
import { datosArchivo } from "./archivo";

export type * from "./tipos";

const URL_BASE = process.env.JCV_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;

const global = globalThis as unknown as { __jcvDatos?: Datos };

/** Si la base no contesta en este tiempo, la consulta falla (y la persona ve un aviso) en vez de quedar colgada. */
const ESPERA_MS = 8000;
/** El primer intento de una consulta simple espera menos: si no contesta, casi siempre es una conexión muerta. */
const PRIMERA_MS = 4000;
/** Una conexión quieta más que esto puede haber muerto mientras la función estaba congelada: se usa una nueva. */
const QUIETA_MS = 3000;

export class BaseSinRespuesta extends Error {
  constructor() {
    super("La base de datos no respondió a tiempo.");
  }
}

function crear(): Datos {
  if (URL_BASE) {
    const url = URL_BASE;
    const local = /localhost|127\.0\.0\.1/.test(url);
    // En Vercel la función se "congela" entre visitas. Una conexión que quedó abierta puede morir mientras
    // tanto sin avisar, y la consulta que cae ahí espera para siempre (y el panel muestra el error).
    // Por eso: si la conexión estuvo quieta más de QUIETA_MS, se descarta y se abre una nueva antes de usarla;
    // una consulta que no contesta se corta, y las de una sola línea se reintentan una vez con conexión nueva.
    // prepare: false para que funcione también con el "pooler" de Supabase.
    let sql: postgres.Sql | null = null;
    let enCurso = 0;
    let ultimoUso = 0;
    const descartar = (c: postgres.Sql) => {
      if (sql === c) sql = null;
      c.end({ timeout: 5 }).catch(() => {}); // con calma: lo que iba por ahí tiene unos segundos para terminar
    };
    const cliente = () => {
      if (sql && enCurso === 0 && Date.now() - ultimoUso > QUIETA_MS) descartar(sql);
      return (sql ??= postgres(url, { ssl: local ? false : "require", max: 3, prepare: false, idle_timeout: 5, max_lifetime: 60, connect_timeout: 8 }));
    };
    const conLimite = async <T>(hacer: (c: postgres.Sql) => Promise<T>, espera: number, que: string): Promise<T> => {
      const c = cliente();
      enCurso++;
      ultimoUso = Date.now();
      const trabajo = hacer(c);
      trabajo.catch(() => {}); // si falla después de rendirnos, que no tire abajo la función entera
      let reloj: ReturnType<typeof setTimeout> | undefined;
      const limite = new Promise<never>((_, no) => {
        reloj = setTimeout(() => {
          console.error(`JCV base: sin respuesta en ${espera} ms → ${que}`);
          descartar(c);
          no(new BaseSinRespuesta());
        }, espera);
      });
      try {
        return await Promise.race([trabajo, limite]);
      } finally {
        clearTimeout(reloj);
        enCurso--;
        ultimoUso = Date.now();
      }
    };
    // Solo el comienzo de la consulta, sin los datos: sirve para saber cuál tardó, sin mostrar celulares.
    const nombre = (t: string) => t.replace(/\s+/g, " ").trim().slice(0, 60);
    return crearDatosSql({
      q: async (t, p) => {
        const una = () => conLimite((c) => c.unsafe(t, (p ?? []) as never[]) as Promise<never>, PRIMERA_MS, nombre(t));
        try {
          return await una();
        } catch (e) {
          if (!(e instanceof BaseSinRespuesta)) throw e;
          return conLimite((c) => c.unsafe(t, (p ?? []) as never[]) as Promise<never>, ESPERA_MS, `reintento: ${nombre(t)}`);
        }
      },
      // Las transacciones (votar, intentos) no se reintentan: no sabemos si la primera llegó a guardarse.
      transaccion: (fn) =>
        conLimite((c) => c.begin((tx) => fn((t, p) => tx.unsafe(t, (p ?? []) as never[]))) as never, ESPERA_MS, "transacción"),
    });
  }
  if (process.env.NODE_ENV !== "production" || process.env.JCV_DATOS_PRUEBA === "1") return datosArchivo;
  throw new Error("JCV Awards: falta configurar la base de datos (JCV_DATABASE_URL).");
}

export function datos(): Datos {
  return (global.__jcvDatos ??= crear());
}

export const usaDatosDePrueba = !URL_BASE;

/** false en la web publicada si todavía no se conectó la base: las páginas muestran "Estamos preparando la votación". */
export const datosListos = Boolean(URL_BASE) || process.env.NODE_ENV !== "production" || process.env.JCV_DATOS_PRUEBA === "1";
