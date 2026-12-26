import { FondoVivo } from "@/components/jcv/FondoVivo";
import { connection } from "next/server";
import Image from "next/image";
import { datos, datosListos } from "@/lib/jcv/datos";
import { votanteActual } from "@/lib/jcv/sesion";
import { datosPublicos } from "@/lib/jcv/publico";
import { categoriasPara } from "@/lib/jcv/categorias";
import { habilitado } from "@/lib/jcv/nombres";
import { CEREMONIA_LUGAR, CEREMONIA_TEXTO, CIERRE_TEXTO, WHATSAPP_CAMI, WHATSAPP_FEDE, WHATSAPP_ORGANIZADOR } from "@/lib/jcv/config";
import { Votacion } from "./Votacion";

// Página para votar: lee la lista y el estado en cada visita (nada queda guardado en caché).
export default async function JcvAwardsPage() {
  await connection(); // se arma en cada visita, nunca al publicar

  if (!datosListos) {
    return (
      <div className="jcv noche">
      <FondoVivo />
        <main className="movil" style={{ justifyContent: "center" }}>
          <Image src="/landing/jcv-logo.png" alt="Jóvenes CV" width={56} height={56} />
          <h1 className="t-1" style={{ fontSize: 48 }}>
            Estamos preparando la votación
          </h1>
          <p className="lead muted">Volvé en un rato. Te avisamos por el grupo cuando esté abierta.</p>
        </main>
      </div>
    );
  }

  // Lo que es igual para todos sale de la caché (ver lib/jcv/publico.ts): la base casi no se toca.
  const [publico, id] = await Promise.all([datosPublicos(), votanteActual()]);

  // Si ya había entrado (y todavía no votó), sigue donde estaba. Solo en ese caso se consulta la base.
  let sigue: { id: string; nombre: string } | null = null;
  let juez = false;
  if (id) {
    const d = datos();
    // Si la base no contesta, arranca de cero (pantalla de entrar) en vez de quedar cargando.
    const [actual, votos] = await Promise.all([d.integrante(id), d.votos()]).catch((e) => {
      console.error("JCV página:", e);
      return [null, []] as const;
    });
    if (actual && habilitado(actual) && !votos.some((v) => v.integranteId === actual.id && !v.anulado)) {
      sigue = { id: actual.id, nombre: actual.nombre };
      juez = actual.juez;
    }
  }

  return (
    <div className="jcv noche">
      <FondoVivo />
      <Votacion
        abierta={publico.abierta}
        // Al celular solo le llegan los nombres, nunca los números. Los que no tienen nombre todavía no aparecen.
        nombres={publico.nombres}
        // Las categorías de solo jueces le llegan únicamente a un juez (al entrar, por la acción entrar).
        categorias={categoriasPara(publico.categorias, juez)}
        sigueComo={sigue}
        cierre={publico.cierre || CIERRE_TEXTO}
        ceremonia={publico.ceremonia || CEREMONIA_TEXTO}
        lugar={CEREMONIA_LUGAR}
        contactos={[
          { nombre: "Fede", numero: WHATSAPP_FEDE },
          { nombre: "Cami", numero: WHATSAPP_CAMI },
        ]}
        whatsappOrganizador={WHATSAPP_ORGANIZADOR || WHATSAPP_FEDE}
      />
    </div>
  );
}
