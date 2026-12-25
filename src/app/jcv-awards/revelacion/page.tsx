import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { datos, datosListos } from "@/lib/jcv/datos";
import { enPanel } from "@/lib/jcv/sesion";
import { categoriasDeVotacion } from "@/lib/jcv/votacion";
import { Revelacion, type CategoriaRevelada } from "./Revelacion";

/** En Joven del Año (son todos) la pantalla presenta solo a los más votados: hasta 5, o algunos más si empatan en el 5.º lugar (máximo 8). */
const FINALISTAS = 5;
const MAX_EN_PANTALLA = 8;

export const metadata: Metadata = { title: "JCV Awards · Revelación" };

// Pantalla para proyectar en la ceremonia. Solo con la sesión del panel.
export default async function RevelacionPage() {
  await connection();
  if (!datosListos || !(await enPanel())) redirect("/jcv-awards/panel");

  const d = datos();
  const [r, estado, integrantes] = await Promise.all([d.resultados(), d.estado(), d.integrantes()]);
  await d.registrarEvento("revelacion-abierta");

  const categorias: CategoriaRevelada[] = categoriasDeVotacion(integrantes, estado.vinculos).map((t) => {
    const votos = t.nominados.map((n) => r[t.id]?.[n.id] ?? 0);
    const total = votos.reduce((a, b) => a + b, 0);
    const max = Math.max(0, ...votos);
    const ganadores = total ? t.nominados.filter((_, i) => votos[i] === max) : [];
    let enPantalla = t.nominados;
    if (t.todos) {
      // Los finalistas, en orden alfabético (para no adelantar quién va primero).
      const conVotos = t.nominados.map((n, i) => ({ n, v: votos[i] })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
      const corte = conVotos[Math.min(FINALISTAS, conVotos.length) - 1]?.v ?? 0;
      enPantalla = conVotos.filter((x) => x.v >= corte).slice(0, MAX_EN_PANTALLA).map((x) => x.n).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    }
    return {
      id: t.id,
      nombre: t.nombre,
      nominados: enPantalla,
      finalistas: t.todos === true,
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
