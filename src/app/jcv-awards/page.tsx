import { FondoVivo } from "@/components/jcv/FondoVivo";
import { connection } from "next/server";
import Image from "next/image";
import { datos, datosListos } from "@/lib/jcv/datos";
import { votanteActual } from "@/lib/jcv/sesion";
import { categoriasDeVotacion } from "@/lib/jcv/votacion";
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
            Estamos preparando la votación<span className="pt">.</span>
          </h1>
          <p className="lead muted">Volvé en un rato. Te avisamos por el grupo cuando esté abierta.</p>
        </main>
      </div>
    );
  }

  const d = datos();
  const [estado, integrantes, votos, id] = await Promise.all([d.estado(), d.integrantes(), d.votos(), votanteActual()]);

  // Si ya había entrado (y todavía no votó), sigue donde estaba.
  const actual = id ? integrantes.find((i) => i.id === id && habilitado(i)) : undefined;
  const sigue = actual && !votos.some((v) => v.integranteId === actual.id && !v.anulado) ? actual.nombre : null;

  return (
    <div className="jcv noche">
      <FondoVivo />
      <Votacion
        abierta={estado.votacionAbierta}
        // Al celular solo le llegan los nombres, nunca los números. Los que no tienen nombre todavía no aparecen.
        nombres={integrantes.filter(habilitado).map((i) => ({ id: i.id, nombre: i.nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))}
        categorias={categoriasDeVotacion(integrantes, estado.vinculos)}
        sigueComo={sigue ? { id: actual!.id, nombre: sigue } : null}
        cierre={estado.cierre || CIERRE_TEXTO}
        ceremonia={estado.ceremonia || CEREMONIA_TEXTO}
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
