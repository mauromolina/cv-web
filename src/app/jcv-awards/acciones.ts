"use server";
// JCV Awards · lo que pasa en el servidor cuando alguien vota. Todo se valida acá, nunca en el celular.
import { datos } from "@/lib/jcv/datos";
import { BLOQUEO_MINUTOS, MAX_INTENTOS } from "@/lib/jcv/config";
import { TERNAS } from "@/lib/jcv/ternas";
import { ultimos4 } from "@/lib/jcv/telefono";
import { cuando } from "@/lib/jcv/fechas";
import { cerrarVotante, dispositivo, iniciarVotante, votanteActual } from "@/lib/jcv/sesion";

export type ResultadoEntrar =
  | { tipo: "ok"; nombre: string }
  | { tipo: "ya-voto"; nombre: string; cuando: string }
  | { tipo: "error"; mensaje: string };

const minutosHasta = (iso: string) => Math.max(1, Math.ceil((Date.parse(iso) - Date.now()) / 60_000));

export async function entrar(integranteId: string, digitos: string): Promise<ResultadoEntrar> {
  const d = datos();
  if (!(await d.estado()).votacionAbierta) return { tipo: "error", mensaje: "La votación está cerrada." };

  const persona = typeof integranteId === "string" ? await d.integrante(integranteId) : null;
  if (!persona) return { tipo: "error", mensaje: "Elegí tu nombre de la lista." };

  if (persona.bloqueadoHasta && Date.parse(persona.bloqueadoHasta) > Date.now()) {
    const m = minutosHasta(persona.bloqueadoHasta);
    return { tipo: "error", mensaje: `Hubo demasiados intentos con este nombre. Probá de nuevo en ${m} ${m === 1 ? "minuto" : "minutos"}.` };
  }

  if (typeof digitos !== "string" || !/^\d{4}$/.test(digitos) || digitos !== ultimos4(persona.celular)) {
    const r = await d.registrarFallo(persona.id, MAX_INTENTOS, BLOQUEO_MINUTOS);
    if (r.bloqueadoHasta) {
      return { tipo: "error", mensaje: `Esos números no coinciden y este nombre quedó bloqueado por ${BLOQUEO_MINUTOS} minutos.` };
    }
    const quedan = MAX_INTENTOS - r.fallos;
    return { tipo: "error", mensaje: `Esos números no coinciden con los de ${persona.nombre}. ${quedan === 1 ? "Te queda 1 intento" : `Te quedan ${quedan} intentos`}.` };
  }

  await d.limpiarFallos(persona.id);
  await dispositivo(); // le deja a este navegador su identificador, para el aviso de "mismo celular"

  const yaVoto = (await d.votos()).find((v) => v.integranteId === persona.id && !v.anulado);
  if (yaVoto) return { tipo: "ya-voto", nombre: persona.nombre, cuando: cuando(yaVoto.hora) };

  await iniciarVotante(persona.id);
  return { tipo: "ok", nombre: persona.nombre };
}

export type ResultadoEnviar =
  | { tipo: "ok"; nombre: string }
  | { tipo: "ya-voto"; nombre: string; cuando: string }
  | { tipo: "error"; mensaje: string; volver?: boolean };

export async function enviarVotos(elecciones: Record<string, string>): Promise<ResultadoEnviar> {
  const d = datos();
  const id = await votanteActual();
  if (!id) return { tipo: "error", mensaje: "Pasó mucho tiempo y se cerró tu sesión. Entrá de nuevo con tu nombre.", volver: true };
  const persona = await d.integrante(id);
  if (!persona) return { tipo: "error", mensaje: "Tu nombre ya no está en la lista. Hablá con un organizador.", volver: true };
  if (!(await d.estado()).votacionAbierta) return { tipo: "error", mensaje: "La votación está cerrada." };

  // Una elección válida por cada terna, y nada más.
  const limpias: Record<string, string> = {};
  for (const t of TERNAS) {
    const n = elecciones?.[t.id];
    if (!t.nominados.some((x) => x.id === n)) return { tipo: "error", mensaje: `Te falta elegir en ${t.nombre}.` };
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
