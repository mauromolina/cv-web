"use server";
// JCV Awards · lo que pasa en el servidor cuando alguien vota. Todo se valida acá, nunca en el celular.
import { datos } from "@/lib/jcv/datos";
import {
  BLOQUEO_CELULAR_MINUTOS,
  BLOQUEO_MINUTOS,
  BLOQUEO_RED_MINUTOS,
  MAX_INTENTOS,
  MAX_INTENTOS_CELULAR,
  MAX_INTENTOS_RED,
  VENTANA_INTENTOS_MINUTOS,
} from "@/lib/jcv/config";
import { esElMismo } from "@/lib/jcv/votacion";
import { datosPublicos } from "@/lib/jcv/publico";
import { categoriasPara, type Categoria } from "@/lib/jcv/categorias";
import { ultimos4 } from "@/lib/jcv/telefono";
import { habilitado } from "@/lib/jcv/nombres";
import { cuando } from "@/lib/jcv/fechas";
import { cerrarVotante, dispositivo, iniciarVotante, red, votanteActual } from "@/lib/jcv/sesion";

export type ResultadoEntrar =
  /** categorias: todas las que le tocan a esta persona (un juez recibe también las de solo jueces). */
  | { tipo: "ok"; nombre: string; categorias: Categoria[] }
  | { tipo: "ya-voto"; nombre: string; cuando: string }
  | { tipo: "error"; mensaje: string };

const minutosHasta = (iso: string) => Math.max(1, Math.ceil((Date.parse(iso) - Date.now()) / 60_000));
const enMinutos = (m: number) => {
  if (m < 60) return m === 1 ? "1 minuto" : `${m} minutos`;
  const h = Math.round(m / 60);
  return h === 1 ? "1 hora" : `${h} horas`;
};
const BLOQUEO_CELULAR = (iso: string) =>
  `Hubo demasiados intentos fallidos desde este celular. Probá de nuevo en ${enMinutos(minutosHasta(iso))} o escribile a Fede o Cami.`;

const SIN_BASE = "No pudimos conectarnos. Esperá un minuto y probá de nuevo.";

/** Si la base falla o no contesta, la persona ve un aviso en vez de quedar en "Entrando…" para siempre. */
export async function entrar(integranteId: string, digitos: string): Promise<ResultadoEntrar> {
  try {
    return await entrarYa(integranteId, digitos);
  } catch (e) {
    console.error("JCV entrar:", e);
    return { tipo: "error", mensaje: SIN_BASE };
  }
}

async function entrarYa(integranteId: string, digitos: string): Promise<ResultadoEntrar> {
  const d = datos();
  if (!(await datosPublicos()).abierta) return { tipo: "error", mensaje: "La votación está cerrada." };

  // Límite por celular y por red, sin importar el nombre: frena a quien prueba números con varios nombres.
  const celular = `cel:${await dispositivo()}`;
  const conexion = `red:${await red()}`;
  const bloqueo = await d.bloqueoDe([celular, conexion]);
  if (bloqueo) return { tipo: "error", mensaje: BLOQUEO_CELULAR(bloqueo) };

  const persona = typeof integranteId === "string" ? await d.integrante(integranteId) : null;
  // Sin nombre (entró de la lista con un número en lugar del nombre): no puede votar hasta que le pongan nombre.
  if (!persona || !habilitado(persona)) return { tipo: "error", mensaje: "Elegí tu nombre de la lista." };

  if (persona.bloqueadoHasta && Date.parse(persona.bloqueadoHasta) > Date.now()) {
    const m = minutosHasta(persona.bloqueadoHasta);
    return { tipo: "error", mensaje: `Hubo demasiados intentos con este nombre. Probá de nuevo en ${m} ${m === 1 ? "minuto" : "minutos"}.` };
  }

  if (typeof digitos !== "string" || !/^\d{4}$/.test(digitos) || digitos !== ultimos4(persona.celular)) {
    const r = await d.registrarFallo(persona.id, MAX_INTENTOS, BLOQUEO_MINUTOS);
    const [porCelular, porRed] = await Promise.all([
      d.registrarIntento(celular, MAX_INTENTOS_CELULAR, BLOQUEO_CELULAR_MINUTOS, VENTANA_INTENTOS_MINUTOS),
      d.registrarIntento(conexion, MAX_INTENTOS_RED, BLOQUEO_RED_MINUTOS, VENTANA_INTENTOS_MINUTOS),
    ]);
    const bloqueoNuevo = porCelular.bloqueadoHasta ?? porRed.bloqueadoHasta;
    if (bloqueoNuevo) return { tipo: "error", mensaje: BLOQUEO_CELULAR(bloqueoNuevo) };
    if (r.bloqueadoHasta) {
      return { tipo: "error", mensaje: `Esos números no coinciden y este nombre quedó bloqueado por ${BLOQUEO_MINUTOS} minutos.` };
    }
    const quedan = MAX_INTENTOS - r.fallos;
    return { tipo: "error", mensaje: `Esos números no coinciden con los de ${persona.nombre}. ${quedan === 1 ? "Te queda 1 intento" : `Te quedan ${quedan} intentos`}.` };
  }

  // Acertar no borra los fallos del celular ni de la red: si no, alcanzaría con entrar con el nombre propio para seguir probando.
  await d.limpiarFallos(persona.id);

  const yaVoto = (await d.votos()).find((v) => v.integranteId === persona.id && !v.anulado);
  if (yaVoto) return { tipo: "ya-voto", nombre: persona.nombre, cuando: cuando(yaVoto.hora) };

  await iniciarVotante(persona.id);
  return { tipo: "ok", nombre: persona.nombre, categorias: categoriasPara((await datosPublicos()).categorias, persona.juez) };
}

export type ResultadoEnviar =
  | { tipo: "ok"; nombre: string }
  | { tipo: "ya-voto"; nombre: string; cuando: string }
  | { tipo: "error"; mensaje: string; volver?: boolean };

export async function enviarVotos(elecciones: Record<string, string>): Promise<ResultadoEnviar> {
  try {
    return await enviarVotosYa(elecciones);
  } catch (e) {
    console.error("JCV enviar:", e);
    return { tipo: "error", mensaje: `${SIN_BASE} Lo que elegiste no se pierde.` };
  }
}

async function enviarVotosYa(elecciones: Record<string, string>): Promise<ResultadoEnviar> {
  const d = datos();
  const id = await votanteActual();
  if (!id) return { tipo: "error", mensaje: "Pasó mucho tiempo y se cerró tu sesión. Entrá de nuevo con tu nombre.", volver: true };
  const persona = await d.integrante(id);
  if (!persona || !habilitado(persona)) return { tipo: "error", mensaje: "Tu nombre ya no está en la lista. Hablá con un organizador.", volver: true };
  // Estado y categorías salen de la caché: cada cambio del panel la renueva al instante.
  const publico = await datosPublicos();
  if (!publico.abierta) return { tipo: "error", mensaje: "La votación está cerrada." };

  // Una elección válida por cada categoría, y nada más.
  const limpias: Record<string, string> = {};
  for (const t of categoriasPara(publico.categorias, persona.juez)) {
    const n = elecciones?.[t.id];
    const elegido = t.nominados.find((x) => x.id === n);
    if (!elegido) return { tipo: "error", mensaje: `Te falta elegir en ${t.nombre}.` };
    // Nadie puede votarse a sí mismo, en ninguna categoría (tampoco si es parte de un nominado doble).
    if (esElMismo(elegido, persona.id)) return { tipo: "error", mensaje: `En ${t.nombre} no podés votarte a vos mismo. Elegí a otra persona.` };
    limpias[t.id] = n;
  }

  const r = await d.votar(persona.id, await dispositivo(), limpias);
  await cerrarVotante();
  if (r === "ya-voto") {
    const v = (await d.votos()).find((x) => x.integranteId === persona.id && !x.anulado);
    return { tipo: "ya-voto", nombre: persona.nombre, cuando: v ? cuando(v.hora) : "" };
  }
  return { tipo: "ok", nombre: persona.nombre };
}

export async function salir() {
  await cerrarVotante();
}
