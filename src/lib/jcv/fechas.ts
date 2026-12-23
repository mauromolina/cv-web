// Horas y fechas siempre en hora de Argentina (el servidor de Vercel está en otra zona).
const ZONA = "America/Argentina/Buenos_Aires";

export function hora(iso: string) {
  return new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

/** "hoy a las 21:14" · "ayer a las 9:02" · "el 24/12 a las 18:30" */
export function cuando(iso: string, ahora = new Date()) {
  const dia = (d: Date) => new Intl.DateTimeFormat("es-AR", { timeZone: ZONA, day: "2-digit", month: "2-digit" }).format(d);
  const d = new Date(iso);
  const ayer = new Date(ahora.getTime() - 86_400_000);
  const pre = dia(d) === dia(ahora) ? "hoy" : dia(d) === dia(ayer) ? "ayer" : `el ${dia(d)}`;
  return `${pre} a las ${hora(iso)}`;
}
