// JCV Awards · datos del evento que se cambian a mano.
// Todo lo que está entre [corchetes] falta definir: cambialo acá y listo.

/** A quién le escribe quien no está en el grupo para que lo sumen.
 *  Número de WhatsApp con código de país y sin espacios ni signos (ej. "5491112345678").
 *  PENDIENTE: los números entre [corchetes] son de mentira; cambiarlos antes de publicar. */
export const WHATSAPP_FEDE = "[NUMERO_FEDE]";
export const WHATSAPP_CAMI = "[NUMERO_CAMI]";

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

/** Límite por celular (navegador): fallos con cualquier nombre en la última hora antes de bloquearlo. */
export const MAX_INTENTOS_CELULAR = 8;
export const BLOQUEO_CELULAR_MINUTOS = 60;
/** Límite por red (Wi-Fi o datos): frena a quien cambia de navegador o usa incógnito para seguir probando.
 *  Más alto que el del celular porque varias personas pueden compartir la misma red. */
export const MAX_INTENTOS_RED = 15;
export const BLOQUEO_RED_MINUTOS = 180;
/** Ventana en la que se cuentan esos fallos. */
export const VENTANA_INTENTOS_MINUTOS = 60;

export function linkWhatsApp(numero: string, texto: string) {
  return `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`;
}
