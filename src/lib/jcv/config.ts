// JCV Awards · datos del evento que se cambian a mano.
// Todo lo que está entre [corchetes] falta definir: cambialo acá y listo.

/** Número de WhatsApp de Fede, con código de país y sin espacios ni signos (ej. "5491112345678").
 *  Mientras esté vacío, el link para pedir que te sumen al grupo no se muestra. */
export const WHATSAPP_FEDE = "";

/** A quién le avisa alguien si "Este nombre ya votó" y no fue él. Si queda vacío usa el de Fede. */
export const WHATSAPP_ORGANIZADOR = "";

/** Texto del cierre de la votación, tal como se lee en las pantallas. */
export const CIERRE_TEXTO = "[día y hora de cierre]";

/** Día y hora de la ceremonia, como se muestra en "Votaste". */
export const CEREMONIA_TEXTO = "[Día de la ceremonia] · [hora]";
export const CEREMONIA_LUGAR = "Triunvirato 2765, Quilmes Oeste";

/** Link público de la votación (el que se manda al grupo). */
export const LINK_VOTACION = "cristoviviente.com/jcv-awards";

/** Desde esta fecha el panel avisa que hay que borrar la lista (7 días después de la ceremonia). */
export const FECHA_BORRADO = "2027-01-03";

/** Contra la trampa: intentos fallidos antes de bloquear un nombre, y por cuánto tiempo. */
export const MAX_INTENTOS = 5;
export const BLOQUEO_MINUTOS = 15;

export function linkWhatsApp(numero: string, texto: string) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
