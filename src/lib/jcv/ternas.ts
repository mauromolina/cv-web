// JCV Awards · ternas y nominados.
// DATOS DE PRUEBA: reemplazar con las ternas reales (nota "Ternas — JCV Awards" del vault).
// - `id` de la terna y del nominado: cortos, sin espacios, y NO cambiarlos una vez que empezó la votación
//   (los votos guardados apuntan a esos ids).
// - `foto`: ruta dentro de /public, ej. "/jcv-awards/nominados/terna1-juan.jpg". Si falta, se muestran las iniciales.

export type Nominado = { id: string; nombre: string; foto?: string };
export type Terna = { id: string; nombre: string; nominados: Nominado[] };

export const TERNAS: Terna[] = [1, 2, 3, 4, 5, 6].map((n) => ({
  id: `t${n}`,
  nombre: `Terna ${n}`,
  nominados: [1, 2, 3].map((m) => ({ id: `t${n}n${m}`, nombre: `Nominado ${m}` })),
}));

export function iniciales(nombre: string) {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
