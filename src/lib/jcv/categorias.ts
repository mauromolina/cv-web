// JCV Awards · categorías y nominados (fuente: nota "Ternas — JCV Awards" del vault, 2026-12-24).
// - Son 6 categorías con entre 5 y 8 nominados. Se votan 4 (la 3 y la 5 no). Un nominado puede estar en varias categorías.
// - Al final se vota "Joven del Año" entre todos los integrantes marcados para eso (ver categoriaJovenDelAno).
// - Los `id` se arman solos a partir del nombre. Una vez que empezó la votación NO cambies los nombres
//   (ni el de la categoría ni el del nominado): los votos guardados apuntan a esos ids.
//   Si hay que corregir cómo se ve un nombre ya votado, cambiá solo `nombre` y dejá el `id` escrito a mano.
// - Foto: /public/jcv-awards/nominados/<id-del-nombre>.jpg (ej. "moira-y-demian.jpg", "ludmila-diakovsky.jpg").
//   La misma foto sirve para todas las categorías donde aparece esa persona. Si no está, se ven las iniciales.
// - PENDIENTE (ver "Para confirmar" en la nota): Valentín / Valentina Marrero, y nombres sin apellido.

export type Nominado = {
  id: string;
  nombre: string;
  foto?: string;
  /** Ids de los integrantes que son este nominado ("Moira y Demián" → dos). No se pueden votar a sí mismos. */
  personas?: string[];
};
/** `seVota: false` → la categoría existe en la ceremonia pero no entra en la votación web. */
export type Categoria = {
  id: string;
  nombre: string;
  seVota: boolean;
  nominados: Nominado[];
  /** "Joven del Año": los nominados son los integrantes (no una lista fija); hay buscador. */
  todos?: boolean;
};

/** "Moira y Demián" → "moira-y-demian" */
export const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

import { fotoGrande } from "./fotos";

/** Foto del nominado si existe (ver fotos.ts); si no, undefined y se ven las iniciales. */
export const fotoDe = (nombre: string) => fotoGrande(slug(nombre));

function categoria(id: string, nombre: string, nominados: string[], seVota = true): Categoria {
  return { id, nombre, seVota, nominados: nominados.map((n) => ({ id: `${id}-${slug(n)}`, nombre: n, foto: fotoDe(n) })) };
}

export const CATEGORIAS: Categoria[] = [
  categoria("mentor", "Mentor del Año", ["Demián", "Alicia", "Gabriela", "Moira", "Diego"]),
  categoria("colaborador", "Colaborador del Año", ["Ezequiel", "Moira", "Cecilia", "Ana", "Demián", "Alicia", "Diego", "Gabriela"]),
  categoria("servicial", "Joven Servicial del Año", ["Alexis Villalva", "Morena López", "Matías Vilalta", "Paloma Fontanet", "Valentín Marrero"], false),
  categoria("nuevo-miembro", "Nuevo Miembro Joven del Año", [
    "Abril Fernández",
    "Ludmila Diakovsky",
    "Milagros Fernández",
    "Antonella Fernández",
    "Valentina Mesaric",
    "Matías Segovia",
    "Daniela Acosta",
    "Morena Sarmiento",
  ]),
  categoria("adorador", "Joven Adorador del Año", ["Valentina Marrero", "Ludmila Diakovsky", "Mateo Marrero", "Sofía Almirón", "Valentín Marrero"], false),
  categoria("testimonio", "Testimonio del Año", ["Cecilia", "Ana", "Ezequiel", "Alicia", "Moira y Demián", "Fernando", "Matías Rodríguez", "Diego"]),
];

/** Las que se votan en la web (decidido 2026-12-24: la 1, 2, 4 y 6; la 3 y la 5 no se votan).
 *  Votar, revisar, el servidor, los resultados del panel y la revelación usan solo estas. */
export const CATEGORIAS_VOTADAS = CATEGORIAS.filter((c) => c.seVota);

/** La última categoría. Sus nominados salen de la lista de integrantes marcados "Aparece en Joven del Año"
 *  (en el panel → Integrantes). El id de cada nominado es el id del integrante. */
export const JOVEN_DEL_ANO = "joven-del-ano";
export function categoriaJovenDelAno(integrantes: { id: string; nombre: string }[]): Categoria {
  return {
    id: JOVEN_DEL_ANO,
    nombre: "Joven del Año",
    seVota: true,
    todos: true,
    nominados: integrantes
      .map((i) => ({ id: i.id, nombre: i.nombre, foto: fotoDe(i.nombre), personas: [i.id] }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
  };
}

/** Iniciales para cuando no hay foto. "Moira y Demián" → "MD" (saltea "y", "de", "del", "la"). */
export function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter((p) => p && !["y", "e", "de", "del", "la", "las", "los"].includes(p.toLowerCase()))
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
