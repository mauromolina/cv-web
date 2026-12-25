import { FondoVivo } from "@/components/jcv/FondoVivo";
import type { Metadata } from "next";
import { connection } from "next/server";
import { datos, datosListos, usaDatosDePrueba } from "@/lib/jcv/datos";
import { claveDelPanelConfigurada, enPanel } from "@/lib/jcv/sesion";
import { cuando } from "@/lib/jcv/fechas";
import { CEREMONIA_TEXTO, CIERRE_TEXTO, FECHA_BORRADO, LINK_VOTACION } from "@/lib/jcv/config";
import { Ingresar } from "./Ingresar";
import { Panel } from "./Panel";
import { armarFilas, pasoLaFecha } from "./filas";
import { vinculos } from "@/lib/jcv/vinculos";
import { habilitado } from "@/lib/jcv/nombres";

export const metadata: Metadata = { title: "JCV Awards · Panel" };

export default async function PanelPage() {
  await connection();
  if (!(await enPanel())) {
    return (
      <div className="jcv noche">
        <FondoVivo />
        <Ingresar configurada={claveDelPanelConfigurada()} />
      </div>
    );
  }

  if (!datosListos) {
    return (
      <div className="jcv noche">
        <FondoVivo />
        <main style={{ maxWidth: 560, margin: "0 auto", padding: "80px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
          <h1 className="t-1" style={{ fontSize: 40 }}>
            Falta conectar la base de datos<span className="pt">.</span>
          </h1>
          <p className="lead muted">Agregá la variable JCV_DATABASE_URL en Vercel (Settings → Environment Variables) y volvé a publicar.</p>
        </main>
      </div>
    );
  }

  const d = datos();
  const [estado, integrantes, votos, eventos, celularesBloqueados, seguridad] = await Promise.all([
    d.estado(),
    d.integrantes(),
    d.votos(),
    d.eventos(),
    d.bloqueosActivos(),
    // Si el chequeo falla (por ejemplo, permisos para leer el catálogo), no tira abajo el panel: avisa.
    d.seguridad().catch(() => ({ revisado: false, problemas: ["No se pudo revisar la seguridad de las tablas (RLS)."] })),
  ]);
  const filas = armarFilas(integrantes, votos);

  const vistos = eventos.filter((e) => e.tipo === "resultados-vistos");

  return (
    <div className="jcv noche">
        <FondoVivo />
      <Panel
        filas={filas}
        problemasSeguridad={seguridad.problemas}
        vinculos={vinculos(integrantes, estado.vinculos)}
        personas={integrantes.filter(habilitado).map((i) => ({ id: i.id, nombre: i.nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))}
        celularesBloqueados={celularesBloqueados}
        abierta={estado.votacionAbierta}
        mostrarPorcentaje={estado.mostrarPorcentaje}
        resultadosVistos={vistos.length ? { veces: vistos.length, ultima: cuando(vistos[vistos.length - 1].hora) } : null}
        cierre={estado.cierre || CIERRE_TEXTO}
        ceremonia={estado.ceremonia || CEREMONIA_TEXTO}
        link={LINK_VOTACION}
        datosDePrueba={usaDatosDePrueba}
        hayQueBorrar={pasoLaFecha(FECHA_BORRADO) && integrantes.length > 0}
        fechaBorrado={FECHA_BORRADO.split("-").reverse().join("/")}
      />
    </div>
  );
}
