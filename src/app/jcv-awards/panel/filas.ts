// Arma la tabla de participación: quién votó, quién falta y a quién revisar (qué votó cada uno se ve en Resultados → "Quién").
import type { Integrante, Voto } from "@/lib/jcv/datos";
import { ultimos4 } from "@/lib/jcv/telefono";
import { hora } from "@/lib/jcv/fechas";
import { claveNombre, esSinNombre } from "@/lib/jcv/nombres";
import type { Fila } from "./Panel";

export function armarFilas(integrantes: Integrante[], votos: Voto[]): Fila[] {
  const ahora = Date.now();

  const vigente = new Map(votos.filter((v) => !v.anulado).map((v) => [v.integranteId, v]));
  const anulado = new Set(votos.filter((v) => v.anulado).map((v) => v.integranteId));
  const nombre = new Map(integrantes.map((i) => [i.id, i.nombre]));

  // Para revisar: un mismo navegador/celular votó por más de un nombre.
  const porDispositivo = new Map<string, string[]>();
  for (const v of vigente.values()) porDispositivo.set(v.dispositivo, [...(porDispositivo.get(v.dispositivo) ?? []), v.integranteId]);

  // Nombres repetidos: en la pantalla de votar se ven iguales y alguien puede elegir el que no es.
  const cuantos = new Map<string, number>();
  for (const i of integrantes.filter((i) => !esSinNombre(i.nombre))) cuantos.set(claveNombre(i.nombre), (cuantos.get(claveNombre(i.nombre)) ?? 0) + 1);

  return integrantes.map((i) => {
    const v = vigente.get(i.id);
    const otros = v ? (porDispositivo.get(v.dispositivo) ?? []).filter((x) => x !== i.id).map((x) => nombre.get(x) ?? "?") : [];
    const bloqueado = !!i.bloqueadoHasta && Date.parse(i.bloqueadoHasta) > ahora;
    return {
      id: i.id,
      nombre: i.nombre,
      digitos: ultimos4(i.celular),
      origen: i.origen,
      estado: v ? "voto" : anulado.has(i.id) ? "anulado" : "falta",
      hora: v ? hora(v.hora) : null,
      sinNombre: esSinNombre(i.nombre),
      repetido: !esSinNombre(i.nombre) && (cuantos.get(claveNombre(i.nombre)) ?? 0) > 1,
      juez: i.juez,
      enJovenDelAno: i.enJovenDelAno,
      revisar: otros.length ? `Mismo dispositivo que ${otros.join(", ")}` : null,
      bloqueado: bloqueado ? Math.ceil((Date.parse(i.bloqueadoHasta!) - ahora) / 60_000) : null,
    };
  });
}

/** ¿Ya llegó esta fecha (AAAA-MM-DD)? */
export const pasoLaFecha = (fecha: string) => new Date().toISOString().slice(0, 10) >= fecha;
