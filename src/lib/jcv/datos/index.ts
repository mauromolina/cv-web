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

export class BaseSinRespuesta extends Error {
  constructor() {
    super("La base de datos no respondió a tiempo.");
  }
}

function crear(): Datos {
  if (URL_BASE) {
    const url = URL_BASE;
    const local = /localhost|127\.0\.0\.1/.test(url);
    // En Vercel la función se "duerme" entre visitas y una conexión abierta puede quedar muerta sin avisar:
    // las consultas que caen ahí esperan para siempre. Por eso: pocas conexiones, que se renuevan seguido,
    // y si una consulta tarda más de ESPERA_MS se tira la conexión entera y la próxima abre una nueva.
    // prepare: false para que funcione también con el "pooler" de Supabase.
    let sql: postgres.Sql | null = null;
    const cliente = () =>
      (sql ??= postgres(url, { ssl: local ? false : "require", max: 3, prepare: false, idle_timeout: 5, max_lifetime: 60, connect_timeout: 8 }));
    const conLimite = async <T>(hacer: (c: postgres.Sql) => Promise<T>): Promise<T> => {
      const c = cliente();
      const trabajo = hacer(c);
      trabajo.catch(() => {}); // si falla después de rendirnos, que no tire abajo la función entera
      let reloj: ReturnType<typeof setTimeout> | undefined;
      const limite = new Promise<never>((_, no) => {
        reloj = setTimeout(() => {
          // La próxima consulta arranca con conexiones nuevas. Esta se cierra con calma: las otras
          // consultas que iban por ella (ej. el resto del panel) tienen unos segundos para terminar.
          if (sql === c) {
            sql = null;
            c.end({ timeout: 5 }).catch(() => {});
          }
          no(new BaseSinRespuesta());
        }, ESPERA_MS);
      });
      try {
        return await Promise.race([trabajo, limite]);
      } finally {
        clearTimeout(reloj);
      }
    };
    return crearDatosSql({
      q: (t, p) => conLimite((c) => c.unsafe(t, (p ?? []) as never[]) as Promise<never>),
      transaccion: (fn) => conLimite((c) => c.begin((tx) => fn((t, p) => tx.unsafe(t, (p ?? []) as never[]))) as never),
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
