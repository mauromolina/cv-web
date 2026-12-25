// JCV Awards · fotos de nominados que existen en public/jcv-awards/nominados (800×800) y en .../chico (240×240).
// Si agregás una foto, sumá acá su nombre (el "slug" del nominado, ej. "moira" o "matias-vilalta").
// Las que no están se ven con las iniciales, sin pedir nada a internet.
// Se generan con el script de recorte (ver LEEME, "Fotos de los nominados").
export const FOTOS = new Set([
  "abril-fernandez",
  "alexis-villalva",
  "alicia",
  "ana",
  "antonella-fernandez",
  "cecilia",
  "daniela-acosta",
  "demian",
  "diego",
  "ezequiel",
  "fernando",
  "gabriela",
  "ludmila-diakovsky",
  "mateo-marrero",
  "matias-rodriguez",
  "matias-segovia",
  "matias-vilalta",
  "milagros-fernandez",
  "moira",
  "moira-y-demian",
  "morena-lopez",
  "morena-sarmiento",
  "paloma-fontanet",
  "sofia-almiron",
  "valentin-marrero",
  "valentina-marrero",
  "valentina-mesaric",
]);

/** Foto grande (revelación) del nominado con ese slug, o undefined si no hay. */
export const fotoGrande = (slug: string) => (FOTOS.has(slug) ? `/jcv-awards/nominados/${slug}.jpg` : undefined);

/** La versión chica, para la lista de la votación en el celular (carga mucho más rápido). */
export const fotoChica = (foto?: string) => foto?.replace("/jcv-awards/nominados/", "/jcv-awards/nominados/chico/");
