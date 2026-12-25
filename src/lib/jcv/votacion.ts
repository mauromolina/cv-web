import "server-only";
// JCV Awards · las categorías que se votan de verdad: las fijas (categorias.ts) + "Joven del Año",
// que se arma con la lista de integrantes del momento. Votar, el servidor, el panel y la revelación usan esto.
import { CATEGORIAS_VOTADAS, categoriaJovenDelAno, type Categoria } from "./categorias";
import type { Integrante } from "./datos/tipos";
import { habilitado } from "./nombres";

export function categoriasDeVotacion(integrantes: Integrante[]): Categoria[] {
  return [...CATEGORIAS_VOTADAS, categoriaJovenDelAno(integrantes.filter((i) => i.enJovenDelAno && habilitado(i)))];
}
