// JCV Awards · borra la lista de integrantes (con sus números), los votos y los registros.
// Se corre UNA vez, 7 días después de la ceremonia (también hay un botón en el panel, pestaña Integrantes).
//
//   JCV_DATABASE_URL="postgres://…" npm run jcv:borrar-lista
//
// Sin base configurada borra los datos de prueba de la compu (.jcv-datos/).
import { rm } from "node:fs/promises";
import postgres from "postgres";

const url = process.env.JCV_DATABASE_URL || process.env.POSTGRES_URL || process.env.DATABASE_URL;

if (!url) {
  await rm(new URL("../.jcv-datos", import.meta.url), { recursive: true, force: true });
  console.log("No hay base configurada: se borraron los datos de prueba (.jcv-datos/).");
  process.exit(0);
}

const local = /localhost|127\.0\.0\.1/.test(url);
const sql = postgres(url, { ssl: local ? false : "require", max: 1, prepare: false });
try {
  const [{ n }] = await sql`select count(*)::int as n from jcv_integrantes`;
  await sql.begin(async (tx) => {
    await tx`delete from jcv_integrantes`; // por cascada se van también los votos y lo que eligió cada uno
    await tx`delete from jcv_votos`;
    await tx`delete from jcv_eventos`;
    await tx`insert into jcv_eventos (tipo) values ('lista-borrada')`;
  });
  console.log(`Listo: se borraron ${n} integrantes con sus números, los votos y los registros.`);
} catch (e) {
  if (e?.code === "42P01") console.log("La base no tiene tablas de JCV Awards: no hay nada para borrar.");
  else throw e;
} finally {
  await sql.end();
}
