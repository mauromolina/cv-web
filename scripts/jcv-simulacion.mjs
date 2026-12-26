// JCV Awards · simula una votación real contra la web publicada, con personas de prueba.
//
// Dos formas:
//  - LISTA="ruta/Listado.xlsx": vota la gente REAL de la base, con los 4 números que salen de esa lista
//    (se leen en memoria; nunca se muestran ni se guardan). Después hay que borrar los votos (SQL del vault).
//  - Sin LISTA: personas de prueba "sim-01…" (cargadas antes con el SQL del vault).
//
//   LISTA=~/Downloads/Listado.xlsx node scripts/jcv-simulacion.mjs   → todos, llegada como el día del evento (~25 min)
//   MODO=pico node scripts/jcv-simulacion.mjs       → las 60 entran en el mismo minuto
//   ESCALA=0.3 node scripts/jcv-simulacion.mjs      → mismos pasos, tiempos ×0,3 (más rápido)
//
// Cada persona: abre la página, baja las fotos, elige su nombre, pone sus 4 números (a veces se equivoca),
// mira cada categoría un rato (algunos se quedan mucho, algunos recargan o se van y vuelven), y envía.
// Mide cuánto tarda cada paso y cuenta cualquier error. Al final imprime el resumen y los votos esperados
// por categoría, para compararlos con la pestaña Resultados del panel.
// No usa ni muestra números reales: las personas de prueba tienen celulares 99900000NN.

const BASE = process.env.BASE || "https://cristoviviente.com";
const LISTA = process.env.LISTA;
const N = Number(process.env.N || 60);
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
// Señal del celular. Buena: wifi/4G normal. Regular: 4G flojo. Mala: 3G o el fondo del salón, a veces se corta.
const SENALES = {
  buena: { latencia: [30, 120], kbps: 20000, corte: 0 },
  regular: { latencia: [250, 700], kbps: 1500, corte: 0.02 },
  mala: { latencia: [800, 2500], kbps: 250, corte: 0.1 },
};
const senalAlAzar = () => {
  const u = Math.random();
  return u < 0.6 ? "buena" : u < 0.85 ? "regular" : "mala";
};
const dormir = (ms) => new Promise((r) => setTimeout(r, ms)); // tiempo real (la red no se acelera con ESCALA)

function celular(senal = "buena", quien = "") {
  const red = SENALES[senal];
  const jar = new Map();
  const cookie = () => [...jar].map(([k, v]) => `${k}=${v}`).join("; ");
  const guardar = (r) => {
    for (const c of r.headers.getSetCookie?.() ?? []) {
      const [par] = c.split(";");
      const i = par.indexOf("=");
      jar.set(par.slice(0, i), par.slice(i + 1));
    }
  };
  // Tope duro: si algo de la red de Node se queda colgado (pasó leyendo fotos con señal mala), igual se corta.
  const pedir = (paso, url, opciones = {}, limite = 30000) =>
    Promise.race([
      pedirUnaVez(paso, url, opciones, limite),
      dormir(limite + 5000).then(() => {
        throw Object.assign(new Error("no respondió en 35 s"), { red: true });
      }),
    ]);
  const pedirUnaVez = async (paso, url, opciones, limite) => {
    const inicio = Date.now();
    if (quien && enCurso.has(quien)) enCurso.set(quien, `esperando respuesta: ${paso} (desde ${reloj()})`);
    const control = new AbortController();
    const tiempo = setTimeout(() => control.abort(new Error("no respondió en 30 s")), limite);
    // Con mala señal, a veces la conexión se corta en el medio (después de mandar el pedido).
    const corte = Math.random() < red.corte ? setTimeout(() => control.abort(new Error("se cortó la señal")), azar(300, 4000)) : null;
    try {
      await dormir(azar(...red.latencia)); // ida
      const r = await fetch(url, { ...opciones, headers: { ...(opciones.headers || {}), cookie: cookie(), "user-agent": "jcv-simulacion" }, redirect: "manual", signal: control.signal });
      guardar(r);
      // La respuesta baja a la velocidad de la señal.
      const partes = [];
      for await (const parte of r.body ?? []) {
        partes.push(parte);
        if (red.kbps < 20000) await dormir((parte.length * 8) / red.kbps);
      }
      const bytes = Buffer.concat(partes);
      await dormir(azar(...red.latencia) / 2); // vuelta
      anotar(paso, Date.now() - inicio);
      if (senal !== "buena") anotar(`${paso} [señal ${senal}]`, Date.now() - inicio);
      return { r, cuerpo: opciones.binario ? bytes : bytes.toString("utf8") };
    } catch (e) {
      anotar(paso, Date.now() - inicio);
      const motivo = control.signal.aborted ? control.signal.reason?.message : e.message;
      const error = new Error(motivo || "falló la conexión");
      error.red = true; // falla de la señal, no de la web
      throw error;
    } finally {
      clearTimeout(tiempo);
      clearTimeout(corte);
    }
  };
  return { pedir, senal };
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
async function accionUnaVez(tel, paso, nombre, args) {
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
/** Si se corta la señal, la persona vuelve a tocar el botón (hasta 3 veces). Devuelve también si hubo cortes. */
async function accion(tel, paso, nombre, args) {
  let cortes = 0;
  for (;;) {
    try {
      const r = await accionUnaVez(tel, paso, nombre, args);
      return Object.assign(r, { cortes });
    } catch (e) {
      if (!e.red || cortes >= 3) throw e;
      cortes++;
      resumen.cortes++;
      await dormir(azar(2000, 6000));
    }
  }
}

// ---------- una persona votando ----------
/** Qué está haciendo cada persona que todavía no terminó (para saber dónde se trabó si algo no termina). */
const enCurso = new Map();
let numerosRechazados = 0;
let frenar = false;
const esperados = {}; // categoría -> nominado -> votos (con el doble del juez en Joven del Año)
const resumen = { guardadoConCorte: 0, fotosSinBajar: 0, cortes: 0, senal: { buena: 0, regular: 0, mala: 0 }, jueces: 0, votaron: 0, yaVoto: 0, seFueron: 0, tipeoMal: 0, recargas: 0, dobleEnvio: 0 };

async function abrirPagina(tel, quien) {
  let res;
  for (let i = 0; ; i++) {
    try {
      res = await tel.pedir("abrir página", PAGINA);
      break;
    } catch (e) {
      if (!e.red || i >= 3) throw e;
      resumen.cortes++;
      await dormir(azar(2000, 6000)); // recarga
    }
  }
  const { r, cuerpo } = res;
  if (r.status !== 200) return fallo("abrir página", quien, `HTTP ${r.status}`), null;
  if (/Estamos preparando|no pudimos/i.test(cuerpo)) fallo("abrir página", quien, "la página mostró un aviso de error");
  return cuerpo;
}

async function persona({ id, quien, digitos }) {
  const senal = senalAlAzar();
  resumen.senal[senal]++;
  const tel = celular(senal, quien);
  enCurso.set(quien, "abriendo la página");
  try {
    const html = await abrirPagina(tel, quien);
    if (html === null) return;
    if (!html.includes(id)) return fallo("abrir página", quien, "su nombre no está en la lista (¿se cargaron las personas de prueba?)");
    await espera(azar(4000, 20000)); // lee la entrada, busca su nombre

    // Algunos se equivocan con los números la primera vez.
    if (!frenar && Math.random() < 0.08) {
      resumen.tipeoMal++;
      const mal = await accion(tel, "entrar (números mal)", "entrar", [id, String((Number(digitos) + 7) % 10000).padStart(4, "0")]);
      if (mal.tipo !== "error" || !/no coinciden/.test(mal.mensaje)) fallo("entrar (números mal)", quien, JSON.stringify(mal).slice(0, 120));
      await espera(azar(3000, 8000));
    }
    if (frenar) return fallo("entrar", quien, "no entra: la simulación se frenó");
    let r = await accion(tel, "entrar", "entrar", [id, digitos]);
    if (r.tipo === "error" && /no coinciden|bloquead|intentos/.test(r.mensaje)) {
      // Con los números correctos no debería pasar: si se repite, la lista está mal leída y frenamos
      // para no bloquear a nadie ni a esta red.
      if (++numerosRechazados >= 2) frenar = true;
    }
    if (r.tipo !== "ok") return fallo("entrar", quien, r.mensaje || r.tipo);
    const categorias = r.categorias;
    const juez = categorias.some((c) => c.soloJueces); // solo a los jueces les llegan esas categorías
    resumen.jueces += juez ? 1 : 0;

    // El celular baja las fotos chicas de todas las categorías.
    const fotos = [...new Set(categorias.filter((c) => !c.todos).flatMap((c) => c.nominados.map((x) => x.foto).filter(Boolean)))];
    await Promise.all(fotos.map((f) => {
      const url = BASE + f.replace("/jcv-awards/nominados/", "/jcv-awards/nominados/chico/");
      // Si una foto no baja, el celular muestra las iniciales: no es error de la web si fue la señal.
      return tel.pedir("foto", url, { binario: true }).catch((e) => (e.red ? tel.pedir("foto", url, { binario: true }).catch(() => resumen.fotosSinBajar++) : fallo("foto", quien, e.message)));
    }));

    // Recorre las categorías.
    const elecciones = {};
    for (const c of categorias) {
      enCurso.set(quien, `mirando ${c.nombre ?? c.id} (desde ${reloj()})`);
      const lento = Math.random() < 0.15;
      await espera(lento ? azar(60000, 180000) : azar(5000, 35000));
      // Nadie se vota a sí mismo (la web no lo deja): se elige entre los demás.
      elecciones[c.id] = elegir(c.nominados.filter((x) => !x.personas?.includes(id))).id;
      if (Math.random() < 0.04) {
        resumen.recargas++; // recarga la página a mitad de camino (vuelve con su sesión)
        await abrirPagina(tel, quien);
      }
    }
    if (Math.random() < 0.05) {
      resumen.seFueron++; // se va (ej. le hablan) y vuelve unos minutos después
      enCurso.set(quien, `se fue un rato (desde ${reloj()})`);
      await espera(azar(120000, 300000));
      await abrirPagina(tel, quien);
    }

    await espera(azar(2000, 6000)); // revisa y toca "Enviar"
    const envios = Math.random() < 0.03 ? 2 : 1; // doble toque
    if (envios === 2) resumen.dobleEnvio++;
    const resultados = await Promise.all(Array.from({ length: envios }, () => accion(tel, "enviar votos", "enviarVotos", [elecciones])));
    // Si la señal se cortó justo después de mandar, el voto pudo guardarse igual: al reintentar dice "ya votaste".
    const guardados = resultados.filter((x) => x.tipo === "ok" || (x.tipo === "ya-voto" && (x.cortes > 0 || envios === 2))).length;
    if (resultados.some((x) => x.tipo === "ya-voto" && x.cortes > 0)) resumen.guardadoConCorte++;
    if (resultados.filter((x) => x.tipo === "ok").length > 1) fallo("enviar votos", quien, "¡se guardó dos veces!");
    if (guardados < 1 || resultados.some((x) => x.tipo === "error")) return fallo("enviar votos", quien, resultados.map((x) => x.mensaje || x.tipo).join(" / "));
    resumen.votaron++;
    for (const [cat, nom] of Object.entries(elecciones)) {
      esperados[cat] ??= {};
      esperados[cat][nom] = (esperados[cat][nom] || 0) + (juez && cat === "joven-del-ano" ? 2 : 1);
    }
    console.log(`${reloj()}  ✓ ${quien}${juez ? " (juez)" : ""} votó · señal ${senal}`);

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
  } finally {
    enCurso.delete(quien);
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
function llegada() {
  if (MODO === "pico") return azar(0, 60000);
  // Como el día del evento: la mitad entra en los primeros 3 minutos, casi todos en 12, los últimos hasta 20.
  const u = Math.random();
  return u < 0.5 ? azar(0, 180000) : u < 0.85 ? azar(180000, 720000) : azar(720000, 1200000);
}

// ---------- la gente real: nombres de la página + 4 números de la lista (solo en memoria) ----------
const nombresPorId = new Map();
const sinTildes = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
async function padronReal() {
  const { execFileSync } = await import("node:child_process");
  const leer = (parte) => execFileSync("unzip", ["-p", LISTA.replace(/^~/, process.env.HOME), parte], { maxBuffer: 1 << 26 }).toString("utf8");
  const xml = (t) => t.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'");
  const textos = [...leer("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => xml([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((x) => x[1]).join("")));
  const filas = [...leer("xl/worksheets/sheet1.xml").matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((r) =>
    [...r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)].map(([, attrs, dentro = ""]) => {
      const tipo = attrs.match(/\bt="(\w+)"/)?.[1];
      const v = dentro.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? dentro.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1] ?? "";
      if (tipo === "s") return textos[Number(v)] ?? "";
      // Excel guarda los celulares como número (ej. 5.491112345678E12): se pasa a dígitos enteros.
      if (/e/i.test(v)) return Number.isInteger(Number(v)) ? BigInt(Number(v)).toString() : "";
      return xml(v);
    }));
  const porNombre = new Map();
  for (const celdas of filas) {
    const nombre = celdas.find((c) => /[a-záéíóúñ]/i.test(c) && (c.match(/\d/g) || []).length < 6);
    const numero = celdas.map((c) => String(c).replace(/\D/g, "")).find((d) => d.length >= 8);
    if (nombre && numero) porNombre.set(sinTildes(nombre), numero.slice(-4));
  }
  // Los nombres (y sus ids) tal como están en la base: salen de la página, como los ve cualquiera.
  const html = await (await fetch(PAGINA)).text();
  const plano = html.replace(/\\"/g, '"');
  const enPagina = [...plano.matchAll(/\{"id":"([^"]+)","nombre":"([^"]+)"\}/g)].map(([, id, nombre]) => ({ id, nombre }));
  for (const p of enPagina) nombresPorId.set(p.id, p.nombre);
  const votantes = [];
  const sinNumero = [];
  for (const p of enPagina) {
    const d = porNombre.get(sinTildes(p.nombre));
    if (d) votantes.push({ id: p.id, quien: p.nombre, digitos: d });
    else sinNumero.push(p.nombre);
  }
  console.log(`Lista: ${porNombre.size} con número · página: ${enPagina.length} nombres · van a votar: ${votantes.length}`);
  // VERIFICAR="Nombre:1234" confirma que la lista se leyó bien con un caso conocido (sin mostrar números).
  if (process.env.VERIFICAR) {
    const [n, d] = process.env.VERIFICAR.split(":");
    console.log(`Control con ${n}: ${votantes.find((v) => v.quien === n)?.digitos === d ? "coincide ✓" : "NO coincide ✗"}`);
  }
  if (sinNumero.length) console.log(`No encontré su número en la lista (no votan): ${sinNumero.join(", ")}`);
  return votantes;
}

const pct = (xs, p) => xs.slice().sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor((p / 100) * xs.length))];

ACCIONES = await buscarAcciones();
const votantes = LISTA ? await padronReal() : Array.from({ length: N }, (_, i) => {
  const n = String(i + 1).padStart(2, "0");
  return { id: `sim-${n}`, quien: `Sim ${n}`, digitos: n.padStart(4, "0") };
});
if (process.env.SOLO_LISTA) process.exit(0); // SOLO_LISTA=1: solo revisa quiénes podrían votar, no vota nadie
console.log(`Simulación ${MODO} · ${votantes.length} personas · ${PAGINA} · escala de tiempo ×${ESCALA}\n`);
const v = vigia();
// Tope de tiempo: si alguien no terminó en MAX_MIN minutos, se corta igual y se informa dónde quedó.
const MAX_MIN = Number(process.env.MAX_MIN || 30);
let tope;
await Promise.race([
  Promise.all(votantes.map((p) => espera(llegada()).then(() => persona(p)))),
  new Promise((r) => (tope = setTimeout(r, MAX_MIN * 60000))),
]);
clearTimeout(tope);
corriendo = false;
await Promise.race([v, dormir(11000)]);

console.log(`\n===== Resumen (${reloj()}) =====`);
console.log(`Votaron: ${resumen.votaron} de ${votantes.length} (${resumen.jueces} jueces) · errores: ${errores.length}`);
console.log(`Señal: ${resumen.senal.buena} buena, ${resumen.senal.regular} regular, ${resumen.senal.mala} mala · ${resumen.cortes} cortes de señal (la persona volvió a tocar) · ${resumen.guardadoConCorte} votos que se guardaron aunque se cortó la respuesta · ${resumen.fotosSinBajar} fotos que no bajaron`);
console.log(`Situaciones: ${resumen.tipeoMal} se equivocaron de números, ${resumen.recargas} recargaron, ${resumen.seFueron} se fueron y volvieron, ${resumen.dobleEnvio} tocaron Enviar dos veces, ${resumen.yaVoto} volvieron a entrar y vieron "ya votaste"`);
console.log(`\nTiempos (ms)            cant   mediana   p95    máx`);
for (const [paso, xs] of Object.entries(medidas)) {
  console.log(`${paso.padEnd(24)}${String(xs.length).padStart(4)}  ${String(pct(xs, 50)).padStart(7)}  ${String(pct(xs, 95)).padStart(6)}  ${String(Math.max(...xs)).padStart(6)}`);
}
if (enCurso.size) {
  console.log(`\nNo terminaron en ${MAX_MIN} min (dónde quedaron):`);
  for (const [q, p] of enCurso) console.log(`  ${q}: ${p}`);
}
if (errores.length) {
  console.log(`\nErrores:`);
  for (const e of errores) console.log(`  ${e.quien} · ${e.paso}: ${e.detalle}`);
}
console.log(`\nVotos esperados por categoría (comparar con Resultados del panel; Joven del Año: juez = 2):`);
for (const [cat, noms] of Object.entries(esperados)) {
  console.log(`  ${cat}: ${Object.entries(noms).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${nombresPorId.get(k) ?? k} ${n}`).join(", ")}`);
}
process.exit(0);
