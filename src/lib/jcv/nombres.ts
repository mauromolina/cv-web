// JCV Awards · para comparar nombres sin que importen tildes, mayúsculas ni espacios de más.
export const claveNombre = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Deja el nombre prolijo: sin espacios de más ni al principio o al final. */
export const limpiarNombre = (s: string) => s.trim().replace(/\s+/g, " ");
