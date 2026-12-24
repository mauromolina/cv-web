import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { datos, datosListos } from "@/lib/jcv/datos";
import { enPanel } from "@/lib/jcv/sesion";
import { CATEGORIAS_VOTADAS } from "@/lib/jcv/categorias";
import { Revelacion, type CategoriaRevelada } from "./Revelacion";

export const metadata: Metadata = { title: "JCV Awards · Revelación" };

// Pantalla para proyectar en la ceremonia. Solo con la sesión del panel.
export default async function RevelacionPage() {
  await connection();
  if (!datosListos || !(await enPanel())) redirect("/jcv-awards/panel");

  const d = datos();
  const [r, estado] = await Promise.all([d.resultados(), d.estado()]);
  await d.registrarEvento("revelacion-abierta");

  const categorias: CategoriaRevelada[] = CATEGORIAS_VOTADAS.map((t) => {
    const votos = t.nominados.map((n) => r[t.id]?.[n.id] ?? 0);
    const total = votos.reduce((a, b) => a + b, 0);
    const max = Math.max(...votos);
    const ganadores = total ? t.nominados.filter((_, i) => votos[i] === max) : [];
    return {
      id: t.id,
      nombre: t.nombre,
      nominados: t.nominados,
      ganadores,
      porcentaje: total ? Math.round((max / total) * 100) : 0,
    };
  });

  return (
    <div className="jcv noche">
      <Revelacion categorias={categorias} mostrarPorcentaje={estado.mostrarPorcentaje} />
    </div>
  );
}
