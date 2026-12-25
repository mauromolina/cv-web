// JCV Awards · datos del evento que se cambian a mano.
// Todo lo que está entre [corchetes] falta definir: cambialo acá y listo.

/** Opcional: WhatsApp (código de país, sin espacios ni signos, ej. "5491112345678") para el botón
 *  "Avisar por WhatsApp" de la pantalla "Este nombre ya votó". Vacío = no hay botón y dice
 *  "Avisale a Fede o Cami" en texto (los nombres de Fede y Cami en la entrada son solo texto). */
export const WHATSAPP_FEDE = "";
export const WHATSAPP_CAMI = "";
export const WHATSAPP_ORGANIZADOR = "";

/** Textos por defecto del cierre y de la ceremonia. Se cambian desde el panel (Integrantes →
 *  "Fechas que ven todos") sin volver a publicar; esto es solo lo que se ve si nunca se tocaron. */
export const CIERRE_TEXTO = "sábado 26/12 a las 22 h";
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
