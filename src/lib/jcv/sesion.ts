// JCV Awards · cookies firmadas (nadie puede inventarse una sin la clave del servidor).
import "server-only";
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";

const COOKIE_VOTANTE = "jcv_votante"; // quién está votando ahora (dura 1 hora)
const COOKIE_PANEL = "jcv_panel"; // organizador con la contraseña (dura 12 horas)
const COOKIE_DISPOSITIVO = "jcv_dispositivo"; // identificador al azar de este celular/navegador

const produccion = process.env.NODE_ENV === "production";

function clave(): string {
  const propia = process.env.JCV_SECRETO;
  if (propia) return propia;
  const panel = process.env.JCV_PANEL_CLAVE;
  if (panel) return createHash("sha256").update(`jcv-awards:${panel}`).digest("hex");
  if (!produccion) return "solo-para-desarrollo";
  throw new Error("JCV Awards: falta JCV_PANEL_CLAVE en las variables de entorno.");
}

function firmar(valor: string) {
  return createHmac("sha256", clave()).update(valor).digest("base64url");
}

function crearToken(datos: string, segundos: number) {
  const cuerpo = `${datos}.${Date.now() + segundos * 1000}`;
  return `${cuerpo}.${firmar(cuerpo)}`;
}

function leerToken(token: string | undefined): string | null {
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i < 0) return null;
  const cuerpo = token.slice(0, i);
  const firma = Buffer.from(token.slice(i + 1));
  const esperada = Buffer.from(firmar(cuerpo));
  if (firma.length !== esperada.length || !timingSafeEqual(firma, esperada)) return null;
  const j = cuerpo.lastIndexOf(".");
  if (Number(cuerpo.slice(j + 1)) < Date.now()) return null;
  return cuerpo.slice(0, j);
}

const opciones = (segundos: number) => ({ httpOnly: true, secure: produccion, sameSite: "lax" as const, path: "/jcv-awards", maxAge: segundos });

// ---- Votante ----
export async function iniciarVotante(integranteId: string) {
  (await cookies()).set(COOKIE_VOTANTE, crearToken(integranteId, 3600), opciones(3600));
}
export async function votanteActual(): Promise<string | null> {
  return leerToken((await cookies()).get(COOKIE_VOTANTE)?.value);
}
export async function cerrarVotante() {
  (await cookies()).set(COOKIE_VOTANTE, "", opciones(0));
}

// ---- Dispositivo ----
/** Devuelve el identificador de este navegador; si no tiene, le crea uno (dura un año). */
export async function dispositivo(): Promise<string> {
  const c = await cookies();
  const actual = leerToken(c.get(COOKIE_DISPOSITIVO)?.value);
  if (actual) return actual;
  const nuevo = randomUUID();
  const anio = 365 * 24 * 3600;
  c.set(COOKIE_DISPOSITIVO, crearToken(nuevo, anio), opciones(anio));
  return nuevo;
}

// ---- Red ----
/** Identificador de la red desde la que llega el pedido (la IP, cifrada: no se guarda la IP en sí). */
export async function red(): Promise<string> {
  const h = await headers();
  const ip = h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return createHmac("sha256", clave()).update(`red:${ip}`).digest("base64url").slice(0, 24);
}

// ---- Panel ----
export function claveDelPanelConfigurada() {
  return Boolean(process.env.JCV_PANEL_CLAVE) || !produccion;
}

/** Compara la contraseña sin dar pistas por el tiempo que tarda. En desarrollo sin variable, la clave es "prueba". */
export function claveCorrecta(intento: string) {
  const real = process.env.JCV_PANEL_CLAVE || (produccion ? null : "prueba");
  if (!real) return false;
  const a = createHash("sha256").update(intento).digest();
  const b = createHash("sha256").update(real).digest();
  return timingSafeEqual(a, b);
}
export async function iniciarPanel() {
  (await cookies()).set(COOKIE_PANEL, crearToken("panel", 12 * 3600), opciones(12 * 3600));
}
export async function enPanel(): Promise<boolean> {
  return leerToken((await cookies()).get(COOKIE_PANEL)?.value) === "panel";
}
export async function salirDelPanel() {
  (await cookies()).set(COOKIE_PANEL, "", opciones(0));
}
