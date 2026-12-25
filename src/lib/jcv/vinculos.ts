// JCV Awards · qué integrante de la lista es cada nominado de las categorías fijas.
// Sirve para que nadie se vote a sí mismo: la opción propia se ve, pero no se puede elegir.
//
// Cómo se decide, en este orden:
//   1. Si en el panel se eligió a mano (Estado.vinculos), eso manda. NINGUNO = "no está en la lista".
//   2. Si no, por nombre: el mismo nombre completo (sin tildes ni mayúsculas) que alguien de la lista.
//   3. Si el nominado tiene solo el nombre de pila ("Moira"), alguien de la lista cuyo primer nombre sea ese,
//      pero solo si hay UNO. Con dos o más ("Matías") queda dudoso y hay que elegirlo en el panel.
//   Los nombres dobles ("Moira y Demián") no se vinculan solos: son la suma de "Moira" y "Demián".
import { CATEGORIAS_VOTADAS, slug } from "./categorias";
import { NINGUNO, type Integrante } from "./datos/tipos";
import { claveNombre, habilitado } from "./nombres";

export type EstadoVinculo = "manual" | "auto" | "ninguno" | "dudoso" | "sin";

export type Vinculo = {
  clave: string;
  nombre: string;
  /** Las categorías votadas donde aparece. */
  categorias: string[];
  estado: EstadoVinculo;
  /** Integrante vinculado (si hay uno). */
  integranteId: string | null;
  /** Para los dudosos: con quiénes podría ser. */
  candidatos: { id: string; nombre: string }[];
};

/** "Moira y Demián" → ["Moira", "Demián"]; "Ana" → ["Ana"]. */
const partes = (nombre: string) => nombre.split(/\s+y\s+/i).map((p) => p.trim()).filter(Boolean);

function porNombre(nombre: string, lista: Integrante[]) {
  const clave = claveNombre(nombre);
  const exactos = lista.filter((i) => claveNombre(i.nombre) === clave);
  if (exactos.length) return exactos;
  if (clave.includes(" ")) return [];
  return lista.filter((i) => claveNombre(i.nombre).split(" ")[0] === clave);
}

/** Todos los nominados simples (cada persona una sola vez, aunque esté en varias categorías). */
export function vinculos(integrantes: Integrante[], manuales: Record<string, string> = {}): Vinculo[] {
  const lista = integrantes.filter(habilitado);
  const porId = new Map(lista.map((i) => [i.id, i]));
  const nominados = new Map<string, { nombre: string; categorias: string[] }>();
  for (const c of CATEGORIAS_VOTADAS)
    for (const n of c.nominados)
      for (const p of partes(n.nombre)) {
        const k = slug(p);
        const v = nominados.get(k) ?? { nombre: p, categorias: [] };
        if (!v.categorias.includes(c.nombre)) v.categorias.push(c.nombre);
        nominados.set(k, v);
      }

  return [...nominados].map(([clave, { nombre, categorias }]) => {
    const base = { clave, nombre, categorias, candidatos: [] as { id: string; nombre: string }[] };
    const manual = manuales[clave];
    if (manual === NINGUNO) return { ...base, estado: "ninguno" as const, integranteId: null };
    if (manual && porId.has(manual)) return { ...base, estado: "manual" as const, integranteId: manual };
    const encontrados = porNombre(nombre, lista);
    if (encontrados.length === 1) return { ...base, estado: "auto" as const, integranteId: encontrados[0].id };
    if (encontrados.length > 1)
      return { ...base, estado: "dudoso" as const, integranteId: null, candidatos: encontrados.map((i) => ({ id: i.id, nombre: i.nombre })) };
    return { ...base, estado: "sin" as const, integranteId: null };
  });
}

/** Nombre del nominado (puede ser doble) → ids de los integrantes que lo son. */
export function personasDe(nombre: string, lista: Vinculo[]): string[] {
  const porClave = new Map(lista.map((v) => [v.clave, v.integranteId]));
  return partes(nombre)
    .map((p) => porClave.get(slug(p)))
    .filter((id): id is string => !!id);
}
