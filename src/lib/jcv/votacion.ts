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
  return [...fijas, categoriaJovenDelAno(integrantes.filter((i) => i.enJovenDelAno && habilitado(i)))];
}

/** ¿Esta persona es (o es parte de) este nominado? */
export const esElMismo = (n: { personas?: string[] }, integranteId: string) => !!n.personas?.includes(integranteId);
