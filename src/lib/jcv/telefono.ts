// JCV Awards · números de celular (Argentina).

/** Deja solo los dígitos. */
export const soloDigitos = (s: string) => s.replace(/\D/g, "");

/** Últimos 4 dígitos, que es con lo que vota cada uno. */
export const ultimos4 = (celular: string) => soloDigitos(celular).slice(-4);

/** Número listo para wa.me: 549 + código de área + número, sin 0 ni 15. Lo mejor que se puede adivinar. */
export function paraWhatsApp(celular: string) {
  let d = soloDigitos(celular);
  if (d.startsWith("54")) {
    d = d.slice(2);
    if (d.startsWith("9")) d = d.slice(1);
  }
  if (d.startsWith("0")) d = d.slice(1);
  // 11 15 1234 5678 → 11 1234 5678 (también con códigos de área de 3 o 4 cifras: 221 15 …, 2954 15 …)
  if (d.length === 12) {
    const k = [2, 3, 4].find((k) => d.slice(k, k + 2) === "15");
    if (k) d = d.slice(0, k) + d.slice(k + 2);
  }
  return d.length === 10 ? `549${d}` : soloDigitos(celular);
}

/** "11 1234-5678" para mostrar. */
export function formatear(celular: string) {
  const d = soloDigitos(celular);
  if (d.length === 10) return `${d.slice(0, 2)} ${d.slice(2, 6)}-${d.slice(6)}`;
  return d;
}

/** "•• ••••-5678" para cuando los números están ocultos. */
export const oculto = (celular: string) => `•• ••••-${ultimos4(celular)}`;

/**
 * Lee una lista pegada (una persona por renglón, con el número en cualquier lado):
 *   "Juan Pérez +54 9 11 1234-5678"  ·  "11 1234 5678 - Ana"  ·  "Ana;1112345678"
 * Devuelve las personas que entendió y los renglones que no.
 */
export function leerLista(texto: string) {
  const personas: { nombre: string; celular: string }[] = [];
  const raros: string[] = [];
  for (const renglon of texto.split(/\r?\n/)) {
    // Las listas copiadas de WhatsApp traen caracteres invisibles de dirección del texto: afuera.
    const r = renglon.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "").trim();
    if (!r) continue;
    const m = r.match(/\+?\d[\d\s().-]{6,}\d/);
    let numero = m ? m[0] : "";
    // "Juan 2 11 1234-5678": si el nombre termina en un número corto, ese número es del nombre, no del celular.
    if (numero && !numero.startsWith("+")) {
      let partes = numero.split(/\s+/);
      while (partes.length > 1 && soloDigitos(partes[0]).length <= 2 && soloDigitos(partes.slice(1).join("")).length >= 10) partes = partes.slice(1);
      numero = partes.join(" ");
    }
    const celular = soloDigitos(numero);
    const nombre = (numero ? r.replace(numero, " ") : r).replace(/[,;:|\t–—-]+/g, " ").replace(/\s+/g, " ").trim();
    if (celular.length < 8 || !nombre) raros.push(r);
    else personas.push({ nombre, celular: normalizar(celular) });
  }
  return { personas, raros };
}

/** Guarda el número de forma pareja (10 dígitos si es argentino) para no cargar dos veces a la misma persona. */
export function normalizar(celular: string) {
  const w = paraWhatsApp(celular);
  return w.startsWith("549") && w.length === 13 ? w.slice(3) : soloDigitos(celular);
}
