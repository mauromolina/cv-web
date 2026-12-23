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
};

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
};

export type Evento = { tipo: string; detalle: string; hora: string };

/** ternaId → nominadoId → cantidad de votos (solo votos no anulados). */
export type Resultados = Record<string, Record<string, number>>;

export type NuevoIntegrante = { nombre: string; celular: string; origen: Origen };

export interface Datos {
  estado(): Promise<Estado>;
  cambiarEstado(cambios: Partial<Estado>): Promise<void>;

  integrantes(): Promise<Integrante[]>;
  integrante(id: string): Promise<Integrante | null>;
  /** Agrega los que no estén (compara por número). Devuelve cuántos agregó. */
  agregar(lista: NuevoIntegrante[]): Promise<number>;
  /** Quita a la persona y sus votos. */
  quitar(id: string): Promise<void>;

  /** Suma un intento fallido; al llegar al máximo bloquea el nombre. */
  registrarFallo(id: string, max: number, minutos: number): Promise<{ fallos: number; bloqueadoHasta: string | null }>;
  limpiarFallos(id: string): Promise<void>;

  votos(): Promise<Voto[]>;
  /** Guarda el voto si la persona no tiene uno vigente. */
  votar(integranteId: string, dispositivo: string, elecciones: Record<string, string>): Promise<"ok" | "ya-voto">;
  anular(integranteId: string): Promise<boolean>;
  resultados(): Promise<Resultados>;

  registrarEvento(tipo: string, detalle?: string): Promise<void>;
  eventos(): Promise<Evento[]>;

  /** Borra integrantes, votos y registros (después del evento). */
  borrarTodo(): Promise<void>;
}
