// JCV Awards · simula una votación real contra la web publicada, con personas de prueba.
//
// Antes: cargar en la base las personas de prueba (SQL en el vault, nota "Simulación de la votación").
// Después: borrarlas con el SQL de limpieza (se van también sus votos).
//
//   node scripts/jcv-simulacion.mjs                 → 60 personas, llegada como el día del evento (~25 min)
//   MODO=pico node scripts/jcv-simulacion.mjs       → las 60 entran en el mismo minuto
//   ESCALA=0.3 node scripts/jcv-simulacion.mjs      → mismos pasos, tiempos ×0,3 (más rápido)
//
// Cada persona: abre la página, baja las fotos, elige su nombre, pone sus 4 números (a veces se equivoca),
// mira cada categoría un rato (algunos se quedan mucho, algunos recargan o se van y vuelven), y envía.
// Mide cuánto tarda cada paso y cuenta cualquier error. Al final imprime el resumen y los votos esperados
// por categoría, para compararlos con la pestaña Resultados del panel.
// No usa ni muestra números reales: las personas de prueba tienen celulares 99900000NN.

const BASE = process.env.BASE || "https://cristoviviente.com";
const N = Number(process.env.N || 60);
const JUECES = Number(process.env.JUECES || 6);
const MODO = process.env.MODO || "real";
const ESCALA = Number(process.env.ESCALA || 1);
const PAGINA = `${BASE}/jcv-awards`;

const espera = (ms) => new Promise((r) => setTimeout(r, ms * ESCALA));
const azar = (a, b) => a + Math.random() * (b - a);
const elegir = (xs) => xs[Math.floor(Math.random() * xs.length)];
const t0 = Date.now();
const reloj = () => `${String(Math.floor((Date.now() - t0) / 60000)).padStart(2, "0")}:${String(Math.floor(((Date.now() - t0) / 1000) % 60)).padStart(2, "0")}`;

// ---------- medición ----------
const medidas = {}; // paso -> [ms]
const errores = []; // { paso, quien, detalle }
const anotar = (paso, ms) => (medidas[paso] ??= []).push(ms);
const fallo = (paso, quien, detalle) => {
  errores.push({ paso, quien, detalle });
  console.log(`${reloj()}  ✗ ${quien} · ${paso}: ${detalle}`);
};

// ---------- un "celular" con sus cookies ----------
function celular() {
  const jar = new Map();
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const guardar = (r) => {
    for (const c of r.headers.getSetCookie?.() ?? []) {
      const [par] = c.split(";");
      const i = par.indexOf("=");
      jar.set(par.slice(0, i), par.slice(i + 1));
    }
  };
  const pedir = async (paso, url, opciones = {}, limite = 30000) => {
    const inicio = Date.now();
    try {
      const r = await fetch(url, { ...opciones, headers: { ...(opciones.headers || {}), cookie: cookie(), "user-agent": "jcv-simulacion" }, redirect: "manual", signal: AbortSignal.timeout(limite) });
      guardar(r);
      const cuerpo = opciones.binario ? await r.arrayBuffer() : await r.text();
      anotar(paso, Date.now() - inicio);
      return { r, cuerpo };
    } catch (e) {
      anotar(paso, Date.now() - inicio);
      throw new Error(`${e.name === "TimeoutError" ? "no respondió en 30 s" : e.message}`);
    }
  };
  return { pedir };
}

// ---------- acciones del servidor (las mismas que usa la página) ----------
let ACCIONES = null;
async function buscarAcciones() {
  const html = await (await fetch(PAGINA)).text();
  const chunks = [...new Set(html.match(/\/_next\/static\/chunks\/[^"]+\.js/g) || [])];
  const ids = {};
  for (const c of chunks) {
    const js = await (await fetch(BASE + c)).text();
    for (const m of js.matchAll(/createServerReference\)\("([0-9a-f]+)",[^)]*"(\w+)"\)/g)) ids[m[2]] = m[1];
  }
  if (!ids.entrar || !ids.enviarVotos) throw new Error("No encontré las acciones entrar/enviarVotos en la página publicada.");
  return ids;
}
async function accion(tel, paso, nombre, args) {
  const { r, cuerpo } = await tel.pedir(paso, PAGINA, {
    method: "POST",
    headers: { "Next-Action": ACCIONES[nombre], "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component" },
    body: JSON.stringify(args),
  });
  if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
  const linea = cuerpo.split("\n").find((l) => /^\w+:\{"tipo":/.test(l));
  if (!linea) throw new Error("respuesta sin resultado");
  return JSON.parse(linea.slice(linea.indexOf(":") + 1));
}

// ---------- una persona votando ----------
const esperados = {}; // categoría -> nominado -> votos (con el doble del juez en Joven del Año)
const resumen = { votaron: 0, yaVoto: 0, seFueron: 0, tipeoMal: 0, recargas: 0, dobleEnvio: 0 };

async function abrirPagina(tel, quien) {
  const { r, cuerpo } = await tel.pedir("abrir página", PAGINA);
  if (r.status !== 200) return fallo("abrir página", quien, `HTTP ${r.status}`), null;
  if (/Estamos preparando|no pudimos/i.test(cuerpo)) fallo("abrir página", quien, "la página mostró un aviso de error");
  return cuerpo;
}

async function persona(n) {
  const quien = `Sim ${String(n).padStart(2, "0")}`;
  const id = `sim-${String(n).padStart(2, "0")}`;
  const digitos = String(n).padStart(4, "0");
  const juez = n <= JUECES;
  const tel = celular();
  try {
    const html = await abrirPagina(tel, quien);
    if (html === null) return;
    if (!html.includes(id)) return fallo("abrir página", quien, "su nombre no está en la lista (¿se cargaron las personas de prueba?)");
    await espera(azar(4000, 20000)); // lee la entrada, busca su nombre

    // Algunos se equivocan con los números la primera vez.
    if (Math.random() < 0.08) {
      resumen.tipeoMal++;
      const mal = await accion(tel, "entrar (números mal)", "entrar", [id, String((n + 7) % 10000).padStart(4, "0")]);
      if (mal.tipo !== "error" || !/no coinciden/.test(mal.mensaje)) fallo("entrar (números mal)", quien, JSON.stringify(mal).slice(0, 120));
      await espera(azar(3000, 8000));
    }
    let r = await accion(tel, "entrar", "entrar", [id, digitos]);
    if (r.tipo !== "ok") return fallo("entrar", quien, r.mensaje || r.tipo);
    const categorias = r.categorias;
    if (juez && categorias.length < 7) fallo("entrar", quien, `es juez y recibió ${categorias.length} categorías`);
    if (!juez && categorias.some((c) => c.soloJueces)) fallo("entrar", quien, "no es juez y recibió categorías de jueces");

    // El celular baja las fotos chicas de todas las categorías.
    const fotos = [...new Set(categorias.filter((c) => !c.todos).flatMap((c) => c.nominados.map((x) => x.foto).filter(Boolean)))];
    await Promise.all(fotos.map((f) => tel.pedir("foto", BASE + f.replace("/jcv-awards/nominados/", "/jcv-awards/nominados/chico/"), { binario: true }).catch((e) => fallo("foto", quien, e.message))));

    // Recorre las categorías.
    const elecciones = {};
    for (const c of categorias) {
      const lento = Math.random() < 0.15;
      await espera(lento ? azar(60000, 180000) : azar(5000, 35000));
      elecciones[c.id] = elegir(c.nominados).id;
      if (Math.random() < 0.04) {
        resumen.recargas++; // recarga la página a mitad de camino (vuelve con su sesión)
        await abrirPagina(tel, quien);
      }
    }
    if (Math.random() < 0.05) {
      resumen.seFueron++; // se va (ej. le hablan) y vuelve unos minutos después
      await espera(azar(120000, 300000));
      await abrirPagina(tel, quien);
    }

    await espera(azar(2000, 6000)); // revisa y toca "Enviar"
    const envios = Math.random() < 0.03 ? 2 : 1; // doble toque
    if (envios === 2) resumen.dobleEnvio++;
    const resultados = await Promise.all(Array.from({ length: envios }, () => accion(tel, "enviar votos", "enviarVotos", [elecciones])));
    const ok = resultados.filter((x) => x.tipo === "ok").length;
    if (ok !== 1) return fallo("enviar votos", quien, resultados.map((x) => x.mensaje || x.tipo).join(" / "));
    resumen.votaron++;
    for (const [cat, nom] of Object.entries(elecciones)) {
      esperados[cat] ??= {};
      esperados[cat][nom] = (esperados[cat][nom] || 0) + (juez && cat === "joven-del-ano" ? 2 : 1);
    }
    console.log(`${reloj()}  ✓ ${quien}${juez ? " (juez)" : ""} votó`);

    // Algunos vuelven a entrar después de votar: tiene que decir que ya votaron.
    if (Math.random() < 0.05) {
      await espera(azar(10000, 60000));
      const otra = celular();
      await abrirPagina(otra, quien);
      const de = await accion(otra, "entrar (ya votó)", "entrar", [id, digitos]);
      if (de.tipo !== "ya-voto") fallo("entrar (ya votó)", quien, de.mensaje || de.tipo);
      else resumen.yaVoto++;
    }
  } catch (e) {
    fallo("?", quien, e.message);
  }
}

// ---------- alguien de afuera mirando la página cada 10 s (lo que ve uno que recién llega) ----------
let corriendo = true;
async function vigia() {
  while (corriendo) {
    const inicio = Date.now();
    try {
      const r = await fetch(PAGINA, { signal: AbortSignal.timeout(30000) });
      await r.text();
      anotar("vigía (página)", Date.now() - inicio);
      if (r.status !== 200) fallo("vigía", "vigía", `HTTP ${r.status}`);
    } catch (e) {
      fallo("vigía", "vigía", e.message);
    }
    await new Promise((r) => setTimeout(r, 10000));
  }
}

// ---------- llegada ----------
function llegada(i) {
  if (MODO === "pico") return azar(0, 60000);
  // Como el día del evento: la mitad entra en los primeros 3 minutos, casi todos en 12, los últimos hasta 20.
  const u = Math.random();
  return u < 0.5 ? azar(0, 180000) : u < 0.85 ? azar(180000, 720000) : azar(720000, 1200000);
}

const pct = (xs, p) => xs.slice().sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor((p / 100) * xs.length))];

ACCIONES = await buscarAcciones();
console.log(`Simulación ${MODO} · ${N} personas (${JUECES} jueces) · ${PAGINA} · escala de tiempo ×${ESCALA}\n`);
const v = vigia();
await Promise.all(Array.from({ length: N }, (_, i) => espera(llegada(i)).then(() => persona(i + 1))));
corriendo = false;
await v;

console.log(`\n===== Resumen (${reloj()}) =====`);
console.log(`Votaron: ${resumen.votaron} de ${N} · errores: ${errores.length}`);
console.log(`Situaciones: ${resumen.tipeoMal} se equivocaron de números, ${resumen.recargas} recargaron, ${resumen.seFueron} se fueron y volvieron, ${resumen.dobleEnvio} tocaron Enviar dos veces, ${resumen.yaVoto} volvieron a entrar y vieron "ya votaste"`);
console.log(`\nTiempos (ms)            cant   mediana   p95    máx`);
for (const [paso, xs] of Object.entries(medidas)) {
  console.log(`${paso.padEnd(24)}${String(xs.length).padStart(4)}  ${String(pct(xs, 50)).padStart(7)}  ${String(pct(xs, 95)).padStart(6)}  ${String(Math.max(...xs)).padStart(6)}`);
}
if (errores.length) {
  console.log(`\nErrores:`);
  for (const e of errores) console.log(`  ${e.quien} · ${e.paso}: ${e.detalle}`);
}
console.log(`\nVotos esperados por categoría (comparar con Resultados del panel; Joven del Año: juez = 2):`);
for (const [cat, noms] of Object.entries(esperados)) {
  console.log(`  ${cat}: ${Object.entries(noms).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ")}`);
}
