// JCV Awards · categorías y nominados (fuente: nota "Ternas — JCV Awards" del vault, 2026-12-24).
// - Son 6 categorías con entre 5 y 8 nominados. Un nominado puede estar en varias categorías.
// - Los `id` se arman solos a partir del nombre. Una vez que empezó la votación NO cambies los nombres
//   (ni el de la categoría ni el del nominado): los votos guardados apuntan a esos ids.
//   Si hay que corregir cómo se ve un nombre ya votado, cambiá solo `nombre` y dejá el `id` escrito a mano.
// - Foto: /public/jcv-awards/nominados/<id-del-nombre>.jpg (ej. "moira-y-demian.jpg", "ludmila-diakovsky.jpg").
//   La misma foto sirve para todas las categorías donde aparece esa persona. Si no está, se ven las iniciales.
// - PENDIENTE (ver "Para confirmar" en la nota): Valentín / Valentina Marrero, y nombres sin apellido.

export type Nominado = { id: string; nombre: string; foto?: string };
export type Categoria = { id: string; nombre: string; nominados: Nominado[] };

/** "Moira y Demián" → "moira-y-demian" */
export const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const fotoDe = (nombre: string) => `/jcv-awards/nominados/${slug(nombre)}.jpg`;

function categoria(id: string, nombre: string, nominados: string[]): Categoria {
  return { id, nombre, nominados: nominados.map((n) => ({ id: `${id}-${slug(n)}`, nombre: n, foto: fotoDe(n) })) };
}

export const CATEGORIAS: Categoria[] = [
  categoria("mentor", "Mentor del Año", ["Demián", "Alicia", "Gabriela", "Moira", "Diego"]),
  categoria("colaborador", "Colaborador del Año", ["Ezequiel", "Moira", "Cecilia", "Ana", "Demián", "Alicia", "Diego", "Gabriela"]),
  categoria("servicial", "Joven Servicial del Año", ["Alexis Villalva", "Morena López", "Matías Vilalta", "Paloma Fontanet", "Valentín Marrero"]),
  categoria("nuevo-miembro", "Nuevo Miembro Joven del Año", [
    "Abril Fernández",
    "Ludmila Diakovsky",
    "Milagros Fernández",
    "Antonella Fernández",
    "Valentina Mesaric",
    "Matías Segovia",
    "Daniela Acosta",
  ]),
  categoria("adorador", "Joven Adorador del Año", ["Valentina Marrero", "Ludmila Diakovsky", "Mateo Marrero", "Sofía Almirón", "Valentín Marrero"]),
  categoria("testimonio", "Testimonio del Año", ["Cecilia", "Ana", "Ezequiel", "Alicia", "Moira y Demián", "Fernando", "Matías", "Diego"]),
];

/** Iniciales para cuando no hay foto. "Moira y Demián" → "MD" (saltea "y", "de", "del", "la"). */
export function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter((p) => p && !["y", "e", "de", "del", "la", "las", "los"].includes(p.toLowerCase()))
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
