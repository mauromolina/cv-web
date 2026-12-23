"use server";
// JCV Awards · acciones del panel. Cada una revisa primero que tengas la sesión del panel.
import { refresh } from "next/cache";
import { datos } from "@/lib/jcv/datos";
import { claveCorrecta, enPanel, iniciarPanel, salirDelPanel } from "@/lib/jcv/sesion";
import { formatear, leerLista, normalizar, paraWhatsApp, soloDigitos } from "@/lib/jcv/telefono";
import { linkWhatsApp, LINK_VOTACION } from "@/lib/jcv/config";
import { TERNAS } from "@/lib/jcv/ternas";

async function exigirPanel() {
  if (!(await enPanel())) throw new Error("Tu sesión del panel se cerró. Recargá la página y volvé a poner la contraseña.");
}

export async function ingresar(_: unknown, form: FormData): Promise<{ error: string } | null> {
  const clave = String(form.get("clave") ?? "");
  if (!claveCorrecta(clave)) {
    await new Promise((r) => setTimeout(r, 800)); // frena a quien prueba contraseñas al azar
    return { error: "Esa contraseña no es." };
  }
  await iniciarPanel();
  refresh();
  return null;
}

export async function salirPanel() {
  await salirDelPanel();
  refresh();
}

export async function anularVoto(integranteId: string) {
  await exigirPanel();
  const d = datos();
  const p = await d.integrante(integranteId);
  if (await d.anular(integranteId)) await d.registrarEvento("voto-anulado", p?.nombre ?? integranteId);
  refresh();
}

export async function desbloquear(integranteId: string) {
  await exigirPanel();
  await datos().limpiarFallos(integranteId);
  refresh();
}

export async function agregarPersona(nombre: string, celular: string): Promise<{ ok: boolean; mensaje: string }> {
  await exigirPanel();
  const n = nombre.trim().replace(/\s+/g, " ");
  const c = normalizar(celular);
  if (n.length < 2) return { ok: false, mensaje: "Poné el nombre y apellido." };
  if (soloDigitos(c).length < 8) return { ok: false, mensaje: "Revisá el celular: tiene que tener código de área y número." };
  const agregados = await datos().agregar([{ nombre: n, celular: c, origen: "agregado" }]);
  refresh();
  return agregados ? { ok: true, mensaje: `Listo, ${n} ya puede votar con los dígitos ${c.slice(-4)}.` } : { ok: false, mensaje: "Ese celular ya está en la lista." };
}

export async function quitarPersona(integranteId: string) {
  await exigirPanel();
  const d = datos();
  const p = await d.integrante(integranteId);
  await d.quitar(integranteId);
  if (p) await d.registrarEvento("persona-quitada", p.nombre);
  refresh();
}

export async function importarLista(texto: string): Promise<{ agregados: number; repetidos: number; raros: string[] }> {
  await exigirPanel();
  const { personas, raros } = leerLista(texto);
  const agregados = await datos().agregar(personas.map((p) => ({ ...p, origen: "grupo" as const })));
  refresh();
  return { agregados, repetidos: personas.length - agregados, raros };
}

/** Los números completos solo viajan al navegador cuando tocás "Mostrar números". */
export async function numerosCompletos(): Promise<Record<string, string>> {
  await exigirPanel();
  const d = datos();
  await d.registrarEvento("numeros-vistos");
  return Object.fromEntries((await d.integrantes()).map((i) => [i.id, formatear(i.celular)]));
}

/** Link de WhatsApp para mandarle la votación a una persona. */
export async function linkParaMandar(integranteId: string): Promise<string | null> {
  await exigirPanel();
  const p = await datos().integrante(integranteId);
  if (!p) return null;
  const nombre = p.nombre.split(" ")[0];
  return linkWhatsApp(
    paraWhatsApp(p.celular),
    `¡Hola ${nombre}! Ya podés votar en los JCV Awards. Entrá a ${LINK_VOTACION}, buscá tu nombre y poné los últimos 4 números de tu celu.`,
  );
}

export async function cambiarVotacion(abierta: boolean) {
  await exigirPanel();
  const d = datos();
  await d.cambiarEstado({ votacionAbierta: abierta });
  await d.registrarEvento(abierta ? "votacion-abierta" : "votacion-cerrada");
  refresh();
}

export async function cambiarPorcentaje(mostrar: boolean) {
  await exigirPanel();
  await datos().cambiarEstado({ mostrarPorcentaje: mostrar });
  refresh();
}

export type ResultadoTerna = { id: string; nombre: string; total: number; nominados: { id: string; nombre: string; votos: number }[] };

/** Abre los resultados antes de la ceremonia. Queda registrado. */
export async function verResultados(): Promise<ResultadoTerna[]> {
  await exigirPanel();
  const d = datos();
  await d.registrarEvento("resultados-vistos");
  const r = await d.resultados();
  refresh();
  return TERNAS.map((t) => {
    const nominados = t.nominados.map((n) => ({ id: n.id, nombre: n.nombre, votos: r[t.id]?.[n.id] ?? 0 })).sort((a, b) => b.votos - a.votos);
    return { id: t.id, nombre: t.nombre, total: nominados.reduce((s, n) => s + n.votos, 0), nominados };
  });
}

export async function borrarLista(confirmacion: string): Promise<{ ok: boolean; mensaje: string }> {
  await exigirPanel();
  if (confirmacion.trim().toUpperCase() !== "BORRAR") return { ok: false, mensaje: 'Escribí BORRAR para confirmar.' };
  const d = datos();
  await d.borrarTodo();
  await d.registrarEvento("lista-borrada");
  refresh();
  return { ok: true, mensaje: "Se borraron la lista, los votos y los registros." };
}
