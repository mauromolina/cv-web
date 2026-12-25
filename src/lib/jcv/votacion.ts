import "server-only";
// JCV Awards · las categorías que se votan de verdad: las fijas (categorias.ts) + "Joven del Año",
// que se arma con la lista de integrantes del momento. Votar, el servidor, el panel y la revelación usan esto.
// Cada nominado trae `personas`: los integrantes que son él, para que nadie se vote a sí mismo.
import { CATEGORIAS_VOTADAS, categoriaJovenDelAno, type Categoria } from "./categorias";
import type { Integrante } from "./datos/tipos";
import { habilitado } from "./nombres";
import { personasDe, vinculos } from "./vinculos";

export function categoriasDeVotacion(integrantes: Integrante[], manuales: Record<string, string> = {}): Categoria[] {
  const v = vinculos(integrantes, manuales);
  const fijas = CATEGORIAS_VOTADAS.map((c) => ({ ...c, nominados: c.nominados.map((n) => ({ ...n, personas: personasDe(n.nombre, v) })) }));
  // Foto de cada persona de la lista: la de su nominado (ej. Demián Guillén → demian.jpg).
  const fotoDePersona = new Map<string, string>();
  for (const c of fijas) for (const n of c.nominados) if (n.foto && n.personas.length === 1) fotoDePersona.set(n.personas[0], n.foto);
  // Nominados sin foto propia que son una persona con foto en otra categoría (ej. "Matías" → la de Matías Segovia).
  const conFoto = fijas.map((c) => ({
    ...c,
    nominados: c.nominados.map((n) => (n.foto || n.personas.length !== 1 ? n : { ...n, foto: fotoDePersona.get(n.personas[0]) })),
  }));
  const joven = categoriaJovenDelAno(integrantes.filter((i) => i.enJovenDelAno && habilitado(i)));
  joven.nominados = joven.nominados.map((n) => ({ ...n, foto: fotoDePersona.get(n.id) ?? n.foto }));
  return [...conFoto, joven];
}

/** ¿Esta persona es (o es parte de) este nominado? */
export const esElMismo = (n: { personas?: string[] }, integranteId: string) => !!n.personas?.includes(integranteId);
