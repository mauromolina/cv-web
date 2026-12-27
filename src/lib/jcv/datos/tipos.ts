// JCV Awards · la forma de los datos y lo que tiene que saber hacer cualquier "lugar donde se guardan"
// (archivo de prueba en la compu o base Postgres). Las pantallas solo hablan con esta interfaz.

export type Origen = "grupo" | "agregado";

export type Integrante = {
  id: string;
  nombre: string;
  /** Número completo, solo dígitos. Nunca sale del servidor salvo en el panel. */
  celular: string;
  origen: Origen;
  fallos: number;
  bloqueadoHasta: string | null;
  creado: string;
  /** Marca de Juez: vota también las categorías de solo jueces, y en Joven del Año su voto vale PUNTOS_JUEZ (el de los demás, 1). */
  juez: boolean;
  /** Si aparece como opción en "Joven del Año". Adultos y mentores van en false. */
  enJovenDelAno: boolean;
};

export type Marcas = Partial<Pick<Integrante, "juez" | "enJovenDelAno">>;

export type Voto = {
  id: string;
  integranteId: string;
  dispositivo: string;
  hora: string;
  anulado: boolean;
};

export type Estado = {
  votacionAbierta: boolean;
  mostrarPorcentaje: boolean;
  /** Vínculos puestos a mano en el panel: nombre del nominado (slug) → id del integrante, o NINGUNO.
   *  Los que no están acá se vinculan solos por nombre (ver src/lib/jcv/vinculos.ts). */
  vinculos: Record<string, string>;
  /** Textos que se cambian desde el panel sin publicar de nuevo. Vacío = el de config.ts. */
  cierre?: string;
  ceremonia?: string;
};

/** Valor de vínculo para "este nominado no está en la lista" (no vota, nada que bloquear). */
export const NINGUNO = "-";

export type Evento = { tipo: string; detalle: string; hora: string };

/** ternaId → nominadoId → puntos (solo votos no anulados; en Joven del Año el voto de un juez vale PUNTOS_JUEZ, el resto 1). */
/** Cuánto vale el voto de alguien marcado como Juez. Se aplica al contar, con la marca de ese momento. */
export const PUNTOS_JUEZ = 2;

export type Resultados = Record<string, Record<string, number>>;

export type NuevoIntegrante = { nombre: string; celular: string; origen: Origen };

export interface Datos {
  estado(): Promise<Estado>;
  cambiarEstado(cambios: Partial<Estado>): Promise<void>;

  /** Revisa que la API pública de Supabase no pueda leer las tablas (RLS prendido y sin políticas).
   *  revisado: false con el archivo de prueba (no hay base). */
  seguridad(): Promise<{ revisado: boolean; problemas: string[] }>;

  integrantes(): Promise<Integrante[]>;
  integrante(id: string): Promise<Integrante | null>;
  /** Agrega los que no estén (compara por número). Devuelve cuántos agregó. */
  agregar(lista: NuevoIntegrante[]): Promise<number>;
  /** Quita a la persona y sus votos. */
  quitar(id: string): Promise<void>;
  /** Le cambia el nombre (por ejemplo, para distinguir dos nombres iguales). */
  renombrar(id: string, nombre: string): Promise<void>;
  /** Cambia sus marcas de Juez y de "aparece en Joven del Año". */
  marcar(id: string, marcas: Marcas): Promise<void>;

  /** Suma un intento fallido; al llegar al máximo bloquea el nombre. */
  registrarFallo(id: string, max: number, minutos: number): Promise<{ fallos: number; bloqueadoHasta: string | null }>;
  limpiarFallos(id: string): Promise<void>;

  /** Intentos fallidos de un celular o de una red, sea con el nombre que sea.
   *  Cuenta los fallos de la última `ventana` (minutos); al llegar al máximo bloquea `minutos`. */
  registrarIntento(clave: string, max: number, minutos: number, ventana: number): Promise<{ bloqueadoHasta: string | null }>;
  /** El bloqueo más largo vigente entre estas claves, o null. */
  bloqueoDe(claves: string[]): Promise<string | null>;
  /** Cuántos celulares o redes están bloqueados ahora. */
  bloqueosActivos(): Promise<number>;
  /** Libera todos los celulares y redes bloqueados. */
  liberarIntentos(): Promise<void>;

  votos(): Promise<Voto[]>;
  /** Guarda el voto si la persona no tiene uno vigente. */
  votar(integranteId: string, dispositivo: string, elecciones: Record<string, string>): Promise<"ok" | "ya-voto">;
  anular(integranteId: string): Promise<boolean>;
  resultados(): Promise<Resultados>;
  /** Quién eligió a cada nominado (categoría → nominado → ids de integrantes), solo votos vigentes. Solo para el panel. */
  quienVoto(): Promise<Record<string, Record<string, string[]>>>;

  registrarEvento(tipo: string, detalle?: string): Promise<void>;
  eventos(): Promise<Evento[]>;

  /** Borra integrantes, votos y registros (después del evento). */
  borrarTodo(): Promise<void>;
}
