// JCV Awards · para comparar nombres sin que importen tildes, mayúsculas ni espacios de más.
export const claveNombre = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Deja el nombre prolijo: sin espacios de más ni al principio o al final. */
export const limpiarNombre = (s: string) => s.trim().replace(/\s+/g, " ");

/**
 * ¿El "nombre" es en realidad un número? Pasa con los contactos que no estaban agendados:
 * WhatsApp exporta el teléfono en la columna del nombre. Esa persona entra deshabilitada
 * (no puede votar ni aparece en Joven del Año) hasta que le pongan un nombre en el panel.
 */
export function esSinNombre(nombre: string) {
  const letras = (nombre.match(/\p{L}/gu) ?? []).length;
  const digitos = (nombre.match(/\d/g) ?? []).length;
  return letras === 0 || (digitos >= 6 && digitos > letras);
}

/** Puede votar y aparecer como opción: tiene un nombre de verdad. */
export const habilitado = (i: { nombre: string }) => !esSinNombre(i.nombre);
