// JCV Awards · datos en una base Postgres (Neon, Supabase o cualquier otra).
// Las tablas se crean solas la primera vez (todas empiezan con jcv_, no se mezclan con nada más).
import { randomUUID } from "node:crypto";
import { JOVEN_DEL_ANO } from "../categorias";
import { PUNTOS_JUEZ, type Datos, type Estado, type Integrante, type Resultados, type Voto } from "./tipos";

type Fila = Record<string, unknown>;
export type Consulta = (texto: string, params?: unknown[]) => Promise<Fila[]>;
export type Ejecutor = { q: Consulta; transaccion<T>(fn: (q: Consulta) => Promise<T>): Promise<T> };

/** Subilo cuando cambie ESQUEMA: así la web vuelve a correr la preparación una vez. */
const VERSION_ESQUEMA = 2;

export const ESQUEMA = `
create table if not exists jcv_config (clave text primary key, valor jsonb not null);
create table if not exists jcv_integrantes (
  id text primary key,
  nombre text not null,
  celular text not null unique,
  origen text not null default 'grupo',
  fallos int not null default 0,
  bloqueado_hasta timestamptz,
  creado timestamptz not null default now()
);
alter table jcv_integrantes add column if not exists juez boolean not null default false;
alter table jcv_integrantes add column if not exists en_joven boolean not null default true;
create table if not exists jcv_votos (
  id text primary key,
  integrante_id text not null references jcv_integrantes(id) on delete cascade,
  dispositivo text not null,
  hora timestamptz not null default now(),
  anulado boolean not null default false
);
create unique index if not exists jcv_votos_uno_vigente on jcv_votos (integrante_id) where not anulado;
create table if not exists jcv_elecciones (
  voto_id text not null references jcv_votos(id) on delete cascade,
  terna_id text not null,
  nominado_id text not null,
  primary key (voto_id, terna_id)
);
create table if not exists jcv_intentos (
  clave text primary key,
  fallos int not null default 0,
  desde timestamptz not null default now(),
  bloqueado_hasta timestamptz
);
create table if not exists jcv_eventos (
  id bigserial primary key,
  tipo text not null,
  detalle text not null default '',
  hora timestamptz not null default now()
);
alter table jcv_config enable row level security;
alter table jcv_integrantes enable row level security;
alter table jcv_votos enable row level security;
alter table jcv_elecciones enable row level security;
alter table jcv_intentos enable row level security;
alter table jcv_eventos enable row level security;
`;

/** Las tablas de la votación. Con RLS prendido y SIN políticas, la API pública de Supabase
 *  (clave anon / authenticated) no puede leer ni escribir nada. La web entra con JCV_DATABASE_URL,
 *  que es el usuario dueño de las tablas: ese usuario se saltea RLS (no usamos "force"). */
export const TABLAS = ["jcv_config", "jcv_integrantes", "jcv_votos", "jcv_elecciones", "jcv_intentos", "jcv_eventos"];

/** En Supabase, además, les sacamos todos los permisos a los roles de la API pública.
 *  Va aparte porque tiene ";" adentro, y solo corre si esos roles existen (en Neon o local no). */
const SIN_ACCESO_PUBLICO = `
do $$
declare r text; t text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      foreach t in array array[${TABLAS.map((t) => `'${t}'`).join(", ")}] loop
        execute format('revoke all on table %I from %I', t, r);
      end loop;
      execute format('revoke all on sequence jcv_eventos_id_seq from %I', r);
    end if;
  end loop;
end $$`;

const iso = (v: unknown) => (v == null ? null : v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

const aIntegrante = (f: Fila): Integrante => ({
  id: String(f.id),
  nombre: String(f.nombre),
  celular: String(f.celular),
  origen: f.origen === "agregado" ? "agregado" : "grupo",
  fallos: Number(f.fallos),
  bloqueadoHasta: iso(f.bloqueado_hasta),
  creado: iso(f.creado)!,
  juez: f.juez === true,
  enJovenDelAno: f.en_joven !== false,
});

/** Antes, el estado se guardaba como texto dentro del jsonb (el "$1::jsonb" lo codificaba dos veces) y al
 *  leerlo se desparramaban sus letras como claves "0", "1", "2"…: en cada cambio crecía ~10 veces y no
 *  guardaba lo que se cambiaba. Ahora se guarda con "$1::text::jsonb" y esto repara lo viejo al leerlo. */
const comoObjeto = (v: unknown): Partial<Estado> => {
  let o = v;
  if (typeof o === "string") {
    try {
      o = JSON.parse(o);
    } catch {
      return {};
    }
  }
  if (!o || typeof o !== "object" || Array.isArray(o)) return {};
  return Object.fromEntries(Object.entries(o).filter(([k]) => !/^\d+$/.test(k))) as Partial<Estado>;
};

const ESTADO_INICIAL: Estado = { votacionAbierta: true, mostrarPorcentaje: true, vinculos: {} };

export function crearDatosSql(ej: Ejecutor): Datos {
  let listo: Promise<void> | null = null;
  const preparar = () => {
    // Si falla (ej. la base no responde), se vuelve a intentar en el próximo pedido.
    listo ??= (async () => {
      // Lo normal: las tablas ya están al día y alcanza con UNA consulta (antes eran ~17 en cada arranque).
      const alDia = (filas: Fila[]) => Number(filas[0]?.valor) === VERSION_ESQUEMA;
      const yaEsta = await ej.q(`select valor from jcv_config where clave = 'esquema'`).then(alDia, () => false);
      if (yaEsta) return;
      // Preparar las tablas toma candados fuertes. Si muchas visitas lo hacen a la vez (pasa justo después
      // de publicar), se traban entre ellas y la base deja a todos esperando. Por eso va en UNA transacción,
      // de a una por vez (candado "consultivo"), y si algo está ocupado se rinde rápido en vez de colgarse.
      await ej.transaccion(async (tx) => {
        await tx(`set local lock_timeout = '4s'`);
        await tx(`select pg_advisory_xact_lock(72027)`);
        await tx(`create table if not exists jcv_config (clave text primary key, valor jsonb not null)`);
        const otraYaLoHizo = alDia(await tx(`select valor from jcv_config where clave = 'esquema'`));
        if (otraYaLoHizo) return;
        for (const s of ESQUEMA.split(";").map((x) => x.trim()).filter(Boolean)) await tx(s);
        await tx(SIN_ACCESO_PUBLICO);
        await tx(
          `insert into jcv_config (clave, valor) values ('esquema', $1::text::jsonb) on conflict (clave) do update set valor = excluded.valor`,
          [JSON.stringify(VERSION_ESQUEMA)],
        );
      });
    })().catch((e) => {
      listo = null;
      throw e;
    });
    return listo;
  };
  const q: Consulta = async (t, p) => {
    await preparar();
    return ej.q(t, p);
  };

  return {
    async estado() {
      const [f] = await q(`select valor from jcv_config where clave = 'estado'`);
      return { ...ESTADO_INICIAL, ...comoObjeto(f?.valor) };
    },
    async cambiarEstado(c) {
      const nuevo = { ...(await this.estado()), ...c };
      await q(
        `insert into jcv_config (clave, valor) values ('estado', $1::text::jsonb)
         on conflict (clave) do update set valor = excluded.valor`,
        [JSON.stringify(nuevo)],
      );
    },

    async seguridad() {
      // Tablas de la votación con RLS apagado, o con alguna política (que abriría el acceso por la API pública).
      const filas = await q(
        `select c.relname as tabla, c.relrowsecurity as rls,
                (select count(*) from pg_policies p where p.schemaname = n.nspname and p.tablename = c.relname)::int as politicas
         from pg_class c join pg_namespace n on n.oid = c.relnamespace
         where c.relkind = 'r' and n.nspname = current_schema() and c.relname = any($1)`,
        [TABLAS],
      );
      const problemas = filas.flatMap((f) => [
        ...(f.rls ? [] : [`${f.tabla}: seguridad por filas (RLS) apagada`]),
        ...(Number(f.politicas) > 0 ? [`${f.tabla}: tiene ${f.politicas} ${Number(f.politicas) === 1 ? "política" : "políticas"} (debería no tener ninguna)`] : []),
      ]);
      return { revisado: true, problemas };
    },

    async integrantes() {
      return (await q(`select * from jcv_integrantes order by nombre`)).map(aIntegrante);
    },
    async integrante(id) {
      const [f] = await q(`select * from jcv_integrantes where id = $1`, [id]);
      return f ? aIntegrante(f) : null;
    },
    async agregar(lista) {
      let n = 0;
      for (const p of lista) {
        const r = await q(
          `insert into jcv_integrantes (id, nombre, celular, origen) values ($1, $2, $3, $4)
           on conflict (celular) do nothing returning id`,
          [randomUUID(), p.nombre, p.celular, p.origen],
        );
        n += r.length;
      }
      return n;
    },
    async marcar(id, m) {
      if (m.juez !== undefined) await q(`update jcv_integrantes set juez = $2 where id = $1`, [id, m.juez]);
      if (m.enJovenDelAno !== undefined) await q(`update jcv_integrantes set en_joven = $2 where id = $1`, [id, m.enJovenDelAno]);
    },
    async renombrar(id, nombre) {
      await q(`update jcv_integrantes set nombre = $2 where id = $1`, [id, nombre]);
    },
    async quitar(id) {
      await q(`delete from jcv_integrantes where id = $1`, [id]);
    },

    async registrarFallo(id, max, minutos) {
      const [f] = await q(
        `update jcv_integrantes set
           fallos = case when bloqueado_hasta is not null and bloqueado_hasta <= now() then 1 else fallos + 1 end,
           bloqueado_hasta = case
             when (case when bloqueado_hasta is not null and bloqueado_hasta <= now() then 1 else fallos + 1 end) >= $2
               then now() + make_interval(mins => $3::int)
             else null end
         where id = $1
         returning fallos, bloqueado_hasta`,
        [id, max, minutos],
      );
      return f ? { fallos: Number(f.fallos), bloqueadoHasta: iso(f.bloqueado_hasta) } : { fallos: 0, bloqueadoHasta: null };
    },
    async limpiarFallos(id) {
      await q(`update jcv_integrantes set fallos = 0, bloqueado_hasta = null where id = $1`, [id]);
    },

    async registrarIntento(clave, max, minutos, ventana) {
      await preparar();
      return ej.transaccion(async (tq) => {
        // Se asegura la fila y se la traba, así dos intentos al mismo tiempo no se pisan.
        await tq(`insert into jcv_intentos (clave, fallos, desde) values ($1, 0, now()) on conflict (clave) do nothing`, [clave]);
        const [f] = await tq(`select fallos, desde, bloqueado_hasta, now() as ahora from jcv_intentos where clave = $1 for update`, [clave]);
        const ahora = Date.parse(iso(f.ahora)!);
        const hasta = f.bloqueado_hasta ? Date.parse(iso(f.bloqueado_hasta)!) : null;
        if (hasta && hasta > ahora) return { bloqueadoHasta: iso(f.bloqueado_hasta) };
        const reinicia = hasta !== null || Date.parse(iso(f.desde)!) + ventana * 60_000 <= ahora;
        const fallos = (reinicia ? 0 : Number(f.fallos)) + 1;
        const [r] = await tq(
          `update jcv_intentos set
             fallos = $2::int,
             desde = case when $3::boolean then now() else desde end,
             bloqueado_hasta = case when $2::int >= $4::int then now() + make_interval(mins => $5::int) end
           where clave = $1 returning bloqueado_hasta`,
          [clave, fallos, reinicia, max, minutos],
        );
        return { bloqueadoHasta: iso(r.bloqueado_hasta) };
      });
    },
    async bloqueoDe(claves) {
      if (!claves.length) return null;
      const lugares = claves.map((_, i) => `$${i + 1}`).join(", ");
      const [f] = await q(`select max(bloqueado_hasta) as hasta from jcv_intentos where clave in (${lugares}) and bloqueado_hasta > now()`, claves);
      return iso(f?.hasta);
    },
    async bloqueosActivos() {
      const [f] = await q(`select count(*)::int as n from jcv_intentos where bloqueado_hasta > now()`);
      return Number(f?.n ?? 0);
    },
    async liberarIntentos() {
      await q(`delete from jcv_intentos`);
    },

    async votos() {
      return (await q(`select * from jcv_votos order by hora`)).map(
        (f): Voto => ({
          id: String(f.id),
          integranteId: String(f.integrante_id),
          dispositivo: String(f.dispositivo),
          hora: iso(f.hora)!,
          anulado: Boolean(f.anulado),
        }),
      );
    },
    async votar(integranteId, dispositivo, elecciones) {
      await preparar();
      return ej.transaccion(async (tq) => {
        const id = randomUUID();
        const r = await tq(
          `insert into jcv_votos (id, integrante_id, dispositivo) values ($1, $2, $3)
           on conflict (integrante_id) where not anulado do nothing returning id`,
          [id, integranteId, dispositivo],
        );
        if (r.length === 0) return "ya-voto" as const;
        // Todas las categorías en una sola consulta (antes, una por categoría).
        const filas = Object.entries(elecciones);
        if (filas.length) {
          const lugares = filas.map((_, i) => `($1, $${i * 2 + 2}, $${i * 2 + 3})`).join(", ");
          await tq(`insert into jcv_elecciones (voto_id, terna_id, nominado_id) values ${lugares}`, [id, ...filas.flat()]);
        }
        return "ok" as const;
      });
    },
    async anular(integranteId) {
      const r = await q(`update jcv_votos set anulado = true where integrante_id = $1 and not anulado returning id`, [integranteId]);
      return r.length > 0;
    },
    async resultados() {
      const filas = await q(
        `select e.terna_id, e.nominado_id, sum(case when i.juez and e.terna_id = $2 then $1 else 1 end)::int as votos
         from jcv_elecciones e join jcv_votos v on v.id = e.voto_id join jcv_integrantes i on i.id = v.integrante_id
         where not v.anulado group by e.terna_id, e.nominado_id`,
        [PUNTOS_JUEZ, JOVEN_DEL_ANO],
      );
      const r: Resultados = {};
      for (const f of filas) {
        const t = String(f.terna_id);
        r[t] ??= {};
        r[t][String(f.nominado_id)] = Number(f.votos);
      }
      return r;
    },
    async quienVoto() {
      const filas = await q(
        `select e.terna_id, e.nominado_id, v.integrante_id
         from jcv_elecciones e join jcv_votos v on v.id = e.voto_id
         where not v.anulado`,
      );
      const r: Record<string, Record<string, string[]>> = {};
      for (const f of filas) ((r[String(f.terna_id)] ??= {})[String(f.nominado_id)] ??= []).push(String(f.integrante_id));
      return r;
    },

    async registrarEvento(tipo, detalle = "") {
      await q(`insert into jcv_eventos (tipo, detalle) values ($1, $2)`, [tipo, detalle]);
    },
    async eventos() {
      return (await q(`select tipo, detalle, hora from jcv_eventos order by hora`)).map((f) => ({
        tipo: String(f.tipo),
        detalle: String(f.detalle),
        hora: iso(f.hora)!,
      }));
    },

    async borrarTodo() {
      // Borra a la gente (y por cascada sus votos y elecciones) y los registros. Las tablas quedan vacías.
      await q(`delete from jcv_integrantes`);
      await q(`delete from jcv_votos`);
      await q(`delete from jcv_eventos`);
      await q(`delete from jcv_intentos`);
    },
  };
}
