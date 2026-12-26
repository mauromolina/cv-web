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

function crear(): Datos {
  if (URL_BASE) {
    const local = /localhost|127\.0\.0\.1/.test(URL_BASE);
    // prepare: false para que funcione también con el "pooler" de Supabase.
    // connect_timeout: si la base no contesta, falla a los 10 s en vez de dejar la página cargando.
    const sql = postgres(URL_BASE, { ssl: local ? false : "require", max: 5, prepare: false, idle_timeout: 20, connect_timeout: 10 });
    return crearDatosSql({
      q: (t, p) => sql.unsafe(t, (p ?? []) as never[]),
      transaccion: (fn) => sql.begin((tx) => fn((t, p) => tx.unsafe(t, (p ?? []) as never[]))) as never,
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
