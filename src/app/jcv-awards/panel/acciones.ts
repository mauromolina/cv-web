"use server";
// JCV Awards · acciones del panel. Cada una revisa primero que tengas la sesión del panel.
import { refresh } from "next/cache";
import { renovarPublico } from "@/lib/jcv/publico";
import { datos } from "@/lib/jcv/datos";
import { claveCorrecta, enPanel, iniciarPanel, salirDelPanel } from "@/lib/jcv/sesion";
import { formatear, leerLista, normalizar, paraWhatsApp, soloDigitos } from "@/lib/jcv/telefono";
import { linkWhatsApp, LINK_VOTACION } from "@/lib/jcv/config";
import { categoriasDeVotacion } from "@/lib/jcv/votacion";
import { vinculos } from "@/lib/jcv/vinculos";
import { NINGUNO } from "@/lib/jcv/datos/tipos";
import { claveNombre, esSinNombre, limpiarNombre } from "@/lib/jcv/nombres";

/** Si ya hay otra persona con ese nombre, devuelve el aviso para mostrar. */
async function avisoRepetido(nombre: string, menosId?: string) {
  if (esSinNombre(nombre)) return "";
  const otros = (await datos().integrantes()).filter((i) => i.id !== menosId && claveNombre(i.nombre) === claveNombre(nombre));
  return otros.length ? ` Ojo: ya hay otra persona llamada ${nombre}. Cambiale el nombre a una de las dos para que cada uno sepa cuál es el suyo.` : "";
}

async function exigirPanel() {
  if (!(await enPanel())) throw new Error("Tu sesión del panel se cerró. Recargá la página y volvé a poner la contraseña.");
}


// Cada cambio del panel: renueva lo que ven los que votan (caché) y la pantalla del panel.
const cambio = () => {
  renovarPublico();
  refresh();
};

export async function ingresar(_: unknown, form: FormData): Promise<{ error: string } | null> {
  const clave = String(form.get("clave") ?? "");
  if (!claveCorrecta(clave)) {
    await new Promise((r) => setTimeout(r, 800)); // frena a quien prueba contraseñas al azar
    return { error: "Esa contraseña no es." };
  }
  await iniciarPanel();
  cambio();
  return null;
}

export async function salirPanel() {
  await salirDelPanel();
  cambio();
}

export async function anularVoto(integranteId: string) {
  await exigirPanel();
  const d = datos();
  const p = await d.integrante(integranteId);
  if (await d.anular(integranteId)) await d.registrarEvento("voto-anulado", p?.nombre ?? integranteId);
  cambio();
}

export async function desbloquear(integranteId: string) {
  await exigirPanel();
  await datos().limpiarFallos(integranteId);
  cambio();
}

export async function agregarPersona(nombre: string, celular: string): Promise<{ ok: boolean; mensaje: string }> {
  await exigirPanel();
  const n = limpiarNombre(nombre);
  const c = normalizar(celular);
  if (!n) return { ok: false, mensaje: "Poné el nombre y apellido." };
  if (soloDigitos(c).length < 8) return { ok: false, mensaje: "Revisá el celular: tiene que tener código de área y número." };
  // Si en el nombre pusieron un número, se guarda igual pero deshabilitada hasta que tenga nombre.
  const sinNombre = esSinNombre(n);
  if (!sinNombre && n.length < 2) return { ok: false, mensaje: "Poné el nombre y apellido." };
  const aviso = await avisoRepetido(n);
  const agregados = await datos().agregar([{ nombre: sinNombre ? "" : n, celular: c, origen: "agregado" }]);
  cambio();
  if (!agregados) return { ok: false, mensaje: "Ese celular ya está en la lista." };
  return sinNombre
    ? { ok: false, mensaje: `Se agregó, pero sin nombre: queda deshabilitada (no puede votar) hasta que le pongas un nombre con letras en la lista.` }
    : { ok: true, mensaje: `Listo, ${n} ya puede votar con los dígitos ${c.slice(-4)}.${aviso}` };
}

/** Marca a alguien como Juez, o lo saca / lo vuelve a poner en Joven del Año (por ejemplo, adultos y mentores). */
export async function marcarIntegrante(integranteId: string, marcas: { juez?: boolean; enJovenDelAno?: boolean }): Promise<void> {
  await exigirPanel();
  const d = datos();
  const p = await d.integrante(integranteId);
  if (!p) return;
  const limpias = {
    ...(typeof marcas.juez === "boolean" ? { juez: marcas.juez } : {}),
    ...(typeof marcas.enJovenDelAno === "boolean" ? { enJovenDelAno: marcas.enJovenDelAno } : {}),
  };
  await d.marcar(integranteId, limpias);
  const que = [
    limpias.juez !== undefined ? (limpias.juez ? "es juez" : "ya no es juez") : "",
    limpias.enJovenDelAno !== undefined ? (limpias.enJovenDelAno ? "aparece en Joven del Año" : "no aparece en Joven del Año") : "",
  ].filter(Boolean);
  await d.registrarEvento("marcas-cambiadas", `${p.nombre || "(sin nombre)"}: ${que.join(", ")}`);
  cambio();
}

/** Dice a mano quién de la lista es un nominado. valor: id del integrante, NINGUNO ("no está en la lista") o "" (volver a automático). */
export async function vincularNominado(clave: string, valor: string): Promise<void> {
  await exigirPanel();
  const d = datos();
  const [estado, integrantes] = await Promise.all([d.estado(), d.integrantes()]);
  const v = vinculos(integrantes, estado.vinculos).find((x) => x.clave === clave);
  if (!v || typeof valor !== "string") return;
  const persona = integrantes.find((i) => i.id === valor);
  if (valor && valor !== NINGUNO && !persona) return;
  const nuevos = { ...estado.vinculos };
  if (valor) nuevos[clave] = valor;
  else delete nuevos[clave];
  await d.cambiarEstado({ vinculos: nuevos });
  await d.registrarEvento(
    "nominado-vinculado",
    `${v.nombre} → ${valor === NINGUNO ? "no está en la lista" : persona ? persona.nombre : "automático"}`,
  );
  cambio();
}

export async function cambiarNombre(integranteId: string, nombre: string): Promise<{ ok: boolean; mensaje: string }> {
  await exigirPanel();
  const d = datos();
  const p = await d.integrante(integranteId);
  if (!p) return { ok: false, mensaje: "Esa persona ya no está en la lista." };
  const n = limpiarNombre(nombre);
  if (n.length < 2) return { ok: false, mensaje: "Poné el nombre y apellido." };
  if (n.length > 60) return { ok: false, mensaje: "El nombre es muy largo." };
  // Un número no es un nombre: así nunca queda guardado un teléfono donde va el nombre.
  if (esSinNombre(n)) return { ok: false, mensaje: "Poné un nombre con letras, no un número." };
  const estabaSinNombre = esSinNombre(p.nombre);
  await d.renombrar(integranteId, n);
  // Si no tenía nombre, el anterior era vacío o un número: no lo registramos.
  await d.registrarEvento(
    estabaSinNombre ? "nombre-puesto" : "nombre-cambiado",
    estabaSinNombre ? `${n} (ya puede votar)` : `${p.nombre} → ${n}`,
  );
  const aviso = await avisoRepetido(n, integranteId);
  cambio();
  const listo = estabaSinNombre ? `Listo, ${n} ya está habilitada y puede votar.` : `Listo, ahora figura como ${n}.`;
  return { ok: !aviso, mensaje: aviso ? aviso.trim() : listo };
}

export async function liberarCelulares() {
  await exigirPanel();
  const d = datos();
  await d.liberarIntentos();
  await d.registrarEvento("celulares-liberados");
  cambio();
}

export async function quitarPersona(integranteId: string) {
  await exigirPanel();
  const d = datos();
  const p = await d.integrante(integranteId);
  await d.quitar(integranteId);
  if (p) await d.registrarEvento("persona-quitada", p.nombre || "(sin nombre)");
  cambio();
}

export async function importarLista(
  texto: string,
): Promise<{ agregados: number; repetidos: number; raros: string[]; sinNombre: number }> {
  await exigirPanel();
  const d = datos();
  const { personas, raros } = leerLista(texto);
  const antes = new Set((await d.integrantes()).map((i) => i.celular));
  const agregados = await d.agregar(personas.map((p) => ({ nombre: p.nombre, celular: p.celular, origen: "grupo" as const })));
  // Cuántas de las que entraron recién quedaron sin nombre (los repetidos no cuentan).
  const sinNombre = new Set(personas.filter((p) => p.sinNombre && !antes.has(p.celular)).map((p) => p.celular)).size;
  cambio();
  return { agregados, repetidos: personas.length - agregados, raros, sinNombre };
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
  if (!p || esSinNombre(p.nombre)) return null;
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
  cambio();
}

/** Cambia el texto del cierre o de la ceremonia que ven todos. Vacío = vuelve al de config.ts. */
export async function cambiarTexto(cual: "cierre" | "ceremonia", texto: string): Promise<{ ok: boolean; mensaje: string }> {
  await exigirPanel();
  if (cual !== "cierre" && cual !== "ceremonia") return { ok: false, mensaje: "Texto desconocido." };
  const t = limpiarNombre(typeof texto === "string" ? texto : "");
  if (t.length > 80) return { ok: false, mensaje: "Es muy largo (máximo 80 letras)." };
  const d = datos();
  await d.cambiarEstado({ [cual]: t });
  await d.registrarEvento(cual === "cierre" ? "cierre-cambiado" : "ceremonia-cambiada", t || "(por defecto)");
  cambio();
  return { ok: true, mensaje: "Guardado. Ya se ve en la votación." };
}

export async function cambiarPorcentaje(mostrar: boolean) {
  await exigirPanel();
  await datos().cambiarEstado({ mostrarPorcentaje: mostrar });
  cambio();
}

export type Votante = { nombre: string; juez: boolean };
export type ResultadoCategoria = { id: string; nombre: string; total: number; nominados: { id: string; nombre: string; votos: number; votantes: Votante[] }[] };

/** Abre los resultados antes de la ceremonia. Queda registrado. */
export async function verResultados(): Promise<ResultadoCategoria[]> {
  await exigirPanel();
  const d = datos();
  await d.registrarEvento("resultados-vistos");
  // Decisión de Mauro (27/12, con la votación ya cerrada): el panel muestra también quién votó a cada nominado.
  const [r, quien, integrantes] = await Promise.all([d.resultados(), d.quienVoto(), d.integrantes()]);
  cambio();
  const porId = new Map(integrantes.map((i) => [i.id, i]));
  const votantesDe = (t: string, n: string): Votante[] =>
    (quien[t]?.[n] ?? [])
      .map((id) => ({ nombre: porId.get(id)?.nombre || "(sin nombre)", juez: Boolean(porId.get(id)?.juez) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  return categoriasDeVotacion(integrantes).map((t) => {
    const nominados = t.nominados
      .map((n) => ({ id: n.id, nombre: n.nombre, votos: r[t.id]?.[n.id] ?? 0, votantes: votantesDe(t.id, n.id) }))
      .sort((a, b) => b.votos - a.votos);
    return { id: t.id, nombre: t.nombre, total: nominados.reduce((s, n) => s + n.votos, 0), nominados };
  });
}

export async function borrarLista(confirmacion: string): Promise<{ ok: boolean; mensaje: string }> {
  await exigirPanel();
  if (confirmacion.trim().toUpperCase() !== "BORRAR") return { ok: false, mensaje: 'Escribí BORRAR para confirmar.' };
  const d = datos();
  await d.borrarTodo();
  await d.registrarEvento("lista-borrada");
  cambio();
  return { ok: true, mensaje: "Se borraron la lista, los votos y los registros." };
}
