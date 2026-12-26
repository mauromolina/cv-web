// JCV Awards · lo que ve todo el que abre la votación (nombres, categorías, fechas), guardado en la caché de Vercel.
// Con ~50 personas entrando a la vez, la base se consulta una vez cada 30 s en lugar de una vez por visita.
// Cada cambio del panel lo renueva al instante (renovarPublico). Acá NO van números de celular ni votos.
import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";
import { datos } from "./datos";
import { habilitado } from "./nombres";
import { categoriasDeVotacion } from "./votacion";

const ETIQUETA = "jcv-publico";

export const datosPublicos = unstable_cache(
  async () => {
    const d = datos();
    const [estado, integrantes] = await Promise.all([d.estado(), d.integrantes()]);
    return {
      abierta: estado.votacionAbierta,
      cierre: estado.cierre,
      ceremonia: estado.ceremonia,
      nombres: integrantes
        .filter(habilitado)
        .map((i) => ({ id: i.id, nombre: i.nombre }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
      categorias: categoriasDeVotacion(integrantes, estado.vinculos),
    };
  },
  [ETIQUETA],
  { tags: [ETIQUETA], revalidate: 30 },
);

/** Después de cualquier cambio en el panel: la próxima visita ya lee la base de nuevo. */
export const renovarPublico = () => revalidateTag(ETIQUETA, { expire: 0 });
