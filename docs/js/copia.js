// js/copia.js         — AMA Producción
//
// La temporada en el teléfono (17/12; el servidor lo sabe desde el 22/11).
//
// Hasta acá el teléfono recibía solo las últimas 15 filas de cada hoja
// (traerUltimos), y varias funciones las usaron como si fueran todo: hubo
// trasplantes que no se podían cargar y registros viejos que no se podían
// corregir. Ahora cada teléfono guarda la temporada entera de Siembras,
// Trasplantes, Cosechas, Cierres, Stock y Horas.
//
// - Se guarda en IndexedDB (base «monagric-copia»), no en localStorage: una
//   temporada son algunos cientos de KB y localStorage tiene poco lugar,
//   compartido con BioSalud (mismo sitio).
// - ?versiones=1 dice un número por hoja que cambia con cada escritura que
//   pasa por el servicio: se vuelve a bajar solo la hoja que cambió.
// - Lo editado a mano en la planilla no mueve ese número: por eso, además,
//   cada hoja se baja entera una vez por día.
// - LA PLANILLA SIEMPRE GANA: lo que llega reemplaza la copia entera de esa
//   hoja, nunca se mezcla. Lo cargado en este teléfono que todavía no llegó
//   sigue en la cola (`pendientes`), aparte, como siempre.
// - Una copia es de una chacra: al cambiar de chacra se carga la de la otra.
// - Si no hay copia (primer arranque, servicio viejo, navegador sin
//   IndexedDB), todo sigue con las últimas 15 filas de antes: filasDe().
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos.

const HOJAS_COPIA = ["siembras", "trasplantes", "cosechas", "cierres", "stock", "horas"];
const COPIA_DIA = 24 * 60 * 60 * 1000;

// La copia en memoria, de la chacra activa: { hoja: { filas, version, bajada } }.
let COPIA = {};
let copiaDe = "";              // de qué chacra es lo que está en COPIA

// ---- IndexedDB: una tienda, llave «chacra|hoja» ----
let baseCopia = null;
function abrirCopia() {
  if (baseCopia) return baseCopia;
  baseCopia = new Promise((ok, mal) => {
    if (!("indexedDB" in window)) return mal(new Error("sin IndexedDB"));
    const pedido = indexedDB.open("monagric-copia", 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore("hojas", { keyPath: "llave" });
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => mal(pedido.error);
  }).catch((e) => { baseCopia = null; throw e; });
  return baseCopia;
}
async function enLaCopia(modo, hacer) {
  const db = await abrirCopia();
  return new Promise((ok, mal) => {
    const tx = db.transaction("hojas", modo);
    const res = hacer(tx.objectStore("hojas"));
    tx.oncomplete = () => ok(res && "result" in res ? res.result : undefined);
    tx.onerror = () => mal(tx.error);
  });
}

// Lo guardado de una chacra, a memoria. Se llama al arrancar y al cambiar de
// chacra; mientras tanto filasDe() responde con las últimas 15.
async function cargarCopia(chacra = chacraCodigo()) {
  COPIA = {}; copiaDe = chacra;
  if (!chacra) return;
  try {
    const todas = await enLaCopia("readonly", (t) => t.getAll());
    if (copiaDe !== chacra) return;     // se cambió de chacra mientras tanto
    (todas || []).filter((x) => x.chacra === chacra).forEach((x) => {
      COPIA[x.hoja] = { filas: x.filas, version: x.version, bajada: x.bajada };
    });
  } catch { /* sin IndexedDB: queda con las últimas 15 filas */ }
}

async function guardarHojaCopia(chacra, hoja, datos) {
  try {
    await enLaCopia("readwrite", (t) => t.put({ llave: `${chacra}|${hoja}`, chacra, hoja, ...datos }));
  } catch { /* lleno o sin IndexedDB: queda en memoria hasta cerrar */ }
}

// Las filas de una hoja: la temporada entera si está la copia; si no, las
// últimas 15 que manda el servicio (como antes). Lo más nuevo primero.
function filasDe(tipo) {
  if (copiaDe === chacraCodigo() && COPIA[tipo]) return COPIA[tipo].filas;
  return (leer(LS.ultimos, {}) || {})[tipo] || [];
}
const hayCopia = (tipo) => copiaDe === chacraCodigo() && !!COPIA[tipo];

// Una corrección o un borrado de este teléfono, al instante en la copia (la
// planilla la confirma en la próxima bajada). datos = null es borrar.
function tocarCopia(tipo, id, cambiar) {
  const h = hayCopia(tipo) ? COPIA[tipo] : null;
  if (!h) return;
  h.filas = h.filas.flatMap((f) => (String(f.Id) !== String(id) ? [f] : cambiar(f)));
  guardarHojaCopia(copiaDe, tipo, h);
}

// Baja lo que cambió. forzar: todas las hojas, aunque el número no cambió.
let bajandoCopia = null;
function sincronizarCopia(forzar = false) {
  if (bajandoCopia) return bajandoCopia;
  bajandoCopia = (async () => {
    try { return await sincronizarCopia_(forzar); }
    finally { bajandoCopia = null; }
  })();
  return bajandoCopia;
}
// Al entrar a una sección: lo que cargaron los demás desde que se abrió la app.
// Como mucho una vez por minuto, así redibujar no vuelve a pedir (regla 7).
let copiaPedida = 0;
function revisarCopia() {
  if (Date.now() - copiaPedida < 60000) return;
  copiaPedida = Date.now();
  sincronizarCopia();
}
async function sincronizarCopia_(forzar) {
  const chacra = chacraCodigo();
  if (!chacra || !tieneAcceso() || !navigator.onLine || !CFG?.copia_local) return false;
  if (copiaDe !== chacra) await cargarCopia(chacra);
  let versiones;
  try {
    const d = await (await fetch(`${urlServicio()}?${conCredenciales("versiones=1")}`)).json();
    if (!d.ok || !d.versiones) return false;
    versiones = d.versiones;
  } catch { return false; }
  const ahora_ = Date.now();
  // `revisada` (solo en memoria): desde que se abrió la app, se supo que esta
  // hoja está al día. Sin eso, la búsqueda avisa de cuándo es lo que muestra.
  let primeraVez = false;
  const alDia = (h) => {
    if (!COPIA[h].revisada) primeraVez = true;
    COPIA[h].revisada = Date.now();
  };
  const toca = HOJAS_COPIA.filter((h) => {
    const c = COPIA[h];
    return forzar || !c || c.version !== versiones[h] || ahora_ - (c.bajada || 0) > COPIA_DIA;
  });
  HOJAS_COPIA.filter((h) => COPIA[h] && !toca.includes(h)).forEach(alDia);
  let cambio = false;
  for (const h of toca) {
    try {
      const d = await (await fetch(`${urlServicio()}?${
        conCredenciales("temporada=" + encodeURIComponent(h))}`)).json();
      if (!d.ok || !Array.isArray(d.filas)) continue;
      if (chacraCodigo() !== chacra) return false;      // se cambió de chacra
      const nueva = { filas: d.filas, version: d.version, bajada: Date.now() };
      if (JSON.stringify(COPIA[h]?.filas) !== JSON.stringify(nueva.filas)) cambio = true;
      COPIA[h] = nueva;
      await guardarHojaCopia(chacra, h, nueva);
      alDia(h);
    } catch { /* sin señal a mitad de camino: la próxima vez sigue */ }
  }
  if ((cambio || primeraVez) && ["siembras", "trasplantes", "cosechas", "horas", "stock", "inicio", "plan"].includes(vistaActual)) {
    redibujarConDatos(vistaActual);
  }
  return cambio;
}
