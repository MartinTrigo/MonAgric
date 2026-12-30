// js/plan-fertilidad.js — AMA Producción
//
// Plan → Fertilidad (30/12, pedido de Martín): qué abono y cuánto por metro de
// bancal lleva cada cultivo, y cuánto hay que tener listo antes de que cada
// generación entre al bancal.
//
// La cuenta, por m² de bancal:
//   lo que se lleva la cosecha = rinde (kg/m²) × extracción (g por kg)
//   N que hace falta           = lo que se lleva × (1 + margen) − aporte del suelo
//   N que da un producto       = dosis × % N × % que se libera en el ciclo
// De P y K se compara el TOTAL aplicado con lo que se lleva la cosecha: es un
// balance (si sobra año tras año, se acumula), no una dosis.
//
// Los productos los carga cada chacra, con su etiqueta. P y K se guardan como
// los dice la etiqueta (`oxido`) y se pasan a óxido para comparar.
//
// Por ahora se guarda SOLO EN ESTE DISPOSITIVO (LS.fertilidad, por chacra):
// falta la parte de Code.gs. La pantalla lo dice.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos.

/* Extracción de referencia: g de N, P2O5 y K2O por kg cosechado (lo mismo que
   kg por tonelada). Solo valores con fuente; lo que no está, lo carga la
   persona. Cada número se puede cambiar en la pantalla.
   - MSU: Warncke y otros, Michigan State University, boletín E-2934 (en
     lb/tonelada corta; dividido 2). Es lo que sale en lo cosechado.
   - MAPA: guía española de fertilización, punto medio del rango. Es la planta
     entera sin raíces: en frutos y brócoli da más que lo cosechado.
   - CG: Ciampitti y García 2007, IPNI.
   Leídos en extractos, no en el documento entero (30/12): VERIFICAR. */
const FUENTES_EXTRACCION = {
  MSU: "Michigan State University, boletín E-2934: lo que sale en la cosecha",
  MAPA: "guía de fertilización del MAPA (España), punto medio: planta entera sin raíces",
  CG: "Ciampitti y García 2007 (IPNI)",
};
const EXTRACCION = {
  "Lechuga": [2.4, 1, 4.5, "MSU"], "Brocoli": [2, 0.55, 5.5, "MSU"],
  "Coliflor": [3.3, 1.3, 3.3, "MSU"], "Repollo bco": [3.5, 0.8, 3.4, "MSU"],
  "Repollo col": [3.5, 0.8, 3.4, "MSU"], "Pak choi": [3.5, 0.8, 3.4, "MSU"],
  "Zanahoria": [1.7, 0.9, 3.4, "MSU"], "Remolacha": [1.75, 1.1, 3.9, "MSU"],
  "Apio": [2.5, 1, 5.8, "MSU"], "Perejil": [2.4, 0.9, 6.45, "MSU"],
  "Cebolla": [2.5, 1.3, 2.4, "MSU"], "Cebolla de verdeo": [2.5, 1.3, 2.4, "MSU"],
  "Pepino": [1, 0.6, 1.8, "MSU"], "Pepinillo": [1, 0.6, 1.8, "MSU"],
  "Morron": [2, 0.7, 2.8, "MSU"], "Ají": [2, 0.7, 2.8, "MSU"],
  "Zapallo": [2, 0.6, 3.4, "MSU"], "Choclos": [4.2, 1.4, 2.8, "MSU"],
  "Tomate": [2.8, 0.9, 5.4, "CG"], "Cherry": [2.8, 0.9, 5.4, "CG"],
  "Berenjena": [4.35, 1.75, 6.05, "MAPA"], "Zapallito": [3.5, 1.45, 5.45, "MAPA"],
  "Zucchini": [3.5, 1.45, 5.45, "MAPA"], "Espinaca": [4.85, 1.65, 8, "MAPA"],
  "Puerro": [4.15, 1.75, 5.55, "MAPA"],
};
// Sin tabla propia: se propone la de un pariente o de uno parecido, y se dice.
const EXTRACCION_COMO = {
  "Hakusai": "Pak choi", "Mizuna": "Pak choi", "Kale": "Pak choi", "Khol Rabi": "Pak choi",
  "Rucula": "Pak choi", "Mix de hojas": "Lechuga", "Acelga": "Espinaca",
  "Nabo Hakurei": "Zanahoria", "Rabanito": "Zanahoria", "Cilantro": "Perejil",
  "Ajo de verdeo": "Puerro",
};

// Cultivos donde mucha planta no se cosecha: la extracción subestima el N que
// tienen que encontrar en el suelo (brócoli: 2 g/kg en lo cosechado, 12 a 18
// en la planta entera según MAPA).
const PLANTA_GRANDE = ["Brocoli", "Coliflor", "Repollo bco", "Repollo col", "Tomate", "Cherry", "Morron", "Ají",
  "Pepino", "Pepinillo", "Zapallo", "Choclos"];
const plantaGrande = (c) => PLANTA_GRANDE.some((x) => claveArea(x) === claveArea(c));

// De elemento a óxido (pesos moleculares).
const P_A_P2O5 = 2.291, K_A_K2O = 1.205;

/* Qué parte del N total se libera mientras el cultivo está. El valor propuesto
   sale del calculador de Oregon State (EM 9235), 10 semanas en suelo tibio y
   húmedo: compost terminado, menos del 10 %; abonos orgánicos comerciales,
   −15 + 15 × %N, con tope de 75 %. En suelo frío es menos. */
const TIPOS_ABONO = { compost: "Compost", organico: "Abono orgánico (granulado, harina, líquido)",
                      mineral: "Mineral soluble" };
function liberaPropuesto(tipo, n) {
  if (tipo === "compost") return 10;
  if (tipo === "mineral") return 100;
  return Math.round(Math.max(0, Math.min(75, -15 + 15 * (Number(n) || 0))));
}

// Para empezar: se cambian o se borran como cualquiera.
const ABONOS_DE_EJEMPLO = [
  { id: "compost", nombre: "Compost (valores supuestos)", tipo: "compost", n: 1, p: 0.8, k: 1, oxido: true, libera: 10 },
  { id: "org957", nombre: "Orgánico granulado 9-5-7", tipo: "organico", n: 9, p: 5, k: 7, oxido: true, libera: 75 },
];
const MARGEN_N = 20;                    // %: un supuesto, no una medida
const FERT_VACIA = { productos: ABONOS_DE_EJEMPLO, cultivos: {}, margen: MARGEN_N };

let cultivoFertil = "";                 // el que se está mirando
let productoFertil = "";                // el abono que se está editando ("nuevo" = uno nuevo)
let abonoACalcular = "";                // con cuál se completa el N que falta

const fertilidad = () => Object.assign({}, FERT_VACIA, (leer(LS.fertilidad, {}) || {})[chacraCodigo()] || {});
function guardarFertilidad(cambios) {
  const todas = Object.assign({}, leer(LS.fertilidad, {}) || {});
  todas[chacraCodigo()] = Object.assign(fertilidad(), cambios);
  escribir(LS.fertilidad, todas);
}
const deCultivoFertil = (f, cultivo) => f.cultivos[claveArea(cultivo)] || {};
function guardarDeCultivo(cultivo, cambios) {
  const f = fertilidad();
  guardarFertilidad({ cultivos: Object.assign({}, f.cultivos,
    { [claveArea(cultivo)]: Object.assign({}, deCultivoFertil(f, cultivo), cambios) }) });
}

// La extracción de tabla de un cultivo: { n, p, k, fuente, como } o null.
function extraccionDeTabla(cultivo) {
  const buscar = (c) => Object.keys(EXTRACCION).find((x) => claveArea(x) === claveArea(c));
  const como = Object.keys(EXTRACCION_COMO).find((x) => claveArea(x) === claveArea(cultivo));
  const propia = buscar(cultivo), de = propia || (como && buscar(EXTRACCION_COMO[como]));
  if (!de) return null;
  const [n, p, k, fuente] = EXTRACCION[de];
  return { n, p, k, fuente, como: propia ? "" : de };
}

// Vacío es «no lo sé»: usa el de tabla. Cero es cero.
const oDeTabla = (v, tabla) => (v === "" || v === undefined || v === null ? tabla : Number(v));

/* Los datos con que se hace la cuenta de un cultivo: lo que cargó la persona
   y, donde no cargó nada, el plan, el catálogo y la tabla. */
function datosFertil(cultivo, f = fertilidad()) {
  const d = deCultivoFertil(f, cultivo), t = extraccionDeTabla(cultivo);
  const fila = (CFG?.plan || []).find((p) => claveArea(p.cultivo) === claveArea(cultivo)) || {};
  const rindeTabla = Number(fila.rinde_kg_m2) || Number((perfil(cultivo) || {}).rinde_ref_kg_m2) || 0;
  return { tabla: t, rindeTabla, rinde: oDeTabla(d.rinde, rindeTabla),
    n: oDeTabla(d.n, t ? t.n : null), p: oDeTabla(d.p, t ? t.p : null), k: oDeTabla(d.k, t ? t.k : null),
    suelo: Number(d.suelo) || 0, dosis: d.dosis || [], propios: d };
}

// Lo que aporta una dosis en g por metro lineal, en g/m² de bancal.
function aporteDe(producto, gPorMetro, ancho) {
  const g = ancho > 0 ? (Number(gPorMetro) || 0) / ancho : 0;
  const n = g * (Number(producto.n) || 0) / 100;
  return { n, nDisp: n * (Number(producto.libera) || 0) / 100,
    p: g * (Number(producto.p) || 0) / 100 * (producto.oxido === false ? P_A_P2O5 : 1),
    k: g * (Number(producto.k) || 0) / 100 * (producto.oxido === false ? K_A_K2O : 1) };
}

/* La cuenta entera, sin pantalla (probada en pruebas.html). Todo en g/m².
   `falta`: el N que la dosis elegida no cubre. null = no se puede calcular
   (sin rinde o sin tabla). */
function cuentaFertil({ rinde, n, p, k, suelo = 0, dosis = [] }, productos, ancho, margen = 0) {
  const da = { n: 0, nDisp: 0, p: 0, k: 0 };
  dosis.forEach((x) => {
    const prod = productos.find((q) => q.id === x.producto);
    if (!prod) return;
    const a = aporteDe(prod, x.g_m, ancho);
    Object.keys(da).forEach((c) => { da[c] += a[c]; });
  });
  const sale = (v) => (rinde > 0 && v !== null && isFinite(v) ? rinde * v : null);
  const saca = { n: sale(n), p: sale(p), k: sale(k) };
  const necesita = saca.n === null ? null : Math.max(0, saca.n * (1 + margen / 100) - suelo);
  return { saca, da, necesita, falta: necesita === null ? null : Math.max(0, necesita - da.nDisp) };
}

/* Cuántos g por metro lineal de ESE producto hacen falta para cubrir el N,
   contando lo que ya dan los otros. null = no se puede (sin N, sin datos). */
function dosisPorN(datos, productos, idProducto, ancho, margen = 0) {
  const prod = productos.find((q) => q.id === idProducto);
  const otros = Object.assign({}, datos, { dosis: (datos.dosis || []).filter((x) => x.producto !== idProducto) });
  const c = cuentaFertil(otros, productos, ancho, margen);
  const porGramo = prod ? (Number(prod.n) || 0) / 100 * (Number(prod.libera) || 0) / 100 : 0;
  if (c.falta === null || !porGramo || !(ancho > 0)) return null;
  return c.falta / porGramo * ancho;
}

/* Las generaciones que todavía no fueron al bancal, por fecha, con los metros
   de bancal y los kilos de cada producto. */
function abonadasQueVienen(gens, f, hoyISO) {
  return gens.map((g) => {
    const x = haciaAdelante(g, hoyISO);
    if (!x || !x.falta || x.t.cerrada) return null;
    const metros = (Number(g.camas) || 0) * largoDe(g.sector);
    const productos = (deCultivoFertil(f, g.cultivo).dosis || [])
      .map((d) => ({ producto: d.producto, g_m: Number(d.g_m) || 0, kg: (Number(d.g_m) || 0) * metros / 1000 }))
      .filter((d) => d.g_m > 0 && f.productos.some((p) => p.id === d.producto));
    return { cultivo: g.cultivo, generacion: Number(g.generacion) || 1, campo: x.campo, metros,
             lugar: estaUbicada(g) ? textoDeLugares(lugaresDe(g, gens)) : "", productos };
  }).filter(Boolean).sort((a, b) => a.campo.localeCompare(b.campo) || a.cultivo.localeCompare(b.cultivo, "es"));
}
function totalPorProducto(lista) {
  const m = new Map();
  lista.forEach((g) => g.productos.forEach((p) => m.set(p.producto, (m.get(p.producto) || 0) + p.kg)));
  return m;
}

// ---- La pantalla ----

const dosPuntos = (v, dec = 1) => num(v, Math.abs(v) >= 100 ? 0 : dec);
const kgDeAbono = (kg) => `${num(kg, kg < 10 ? 1 : 0)} kg`;
const campoFert = (nombre, etiqueta, valor, tabla) => `<div>
    <label>${etiqueta}</label>
    <input type="text" inputmode="decimal" data-fert="${nombre}" value="${esc(String(valor ?? "").replace(".", ","))}"
           placeholder="${tabla === null || tabla === undefined || tabla === "" ? "no sé" : num(tabla, 2).replace(/,?0+$/, "")}">
  </div>`;

function cultivosFertiles(gens) {
  const m = new Map();
  gens.map((g) => g.cultivo).concat((CFG?.plan || []).map((p) => p.cultivo))
    .forEach((c) => { if (c && !m.has(claveArea(c))) m.set(claveArea(c), c); });
  return [...m.values()].sort((a, b) => a.localeCompare(b, "es"));
}

// Una barra por nutriente: lo aplicado contra lo que hace falta.
function filaNutriente(nombre, da, pide, nota, contra = "lo que se lleva") {
  if (pide === null) return "";
  const pct = pide > 0 ? da / pide * 100 : null;
  const estado = pct === null ? "" : pct < 80 ? "falta" : pct > 150 ? "sobra" : "bien";
  const dicho = pct === null ? "no hace falta" : estado === "sobra"
    ? (pct >= 200 ? `${num(pct / 100, 1)} veces ${contra}` : `sobra ${num(pct - 100)} %`)
    : estado === "falta" ? `cubre el ${num(pct)} %` : "alcanza";
  return `<div class="fert-fila ${estado}">
    <div><b>${nombre}</b> <span>${dosPuntos(da)} de ${dosPuntos(pide)} g/m²</span> <strong>${dicho}</strong></div>
    <div class="fert-barra"><i style="width:${Math.min(100, (pct || 0) / 2)}%"></i><u></u></div>
    <small>${nota}</small>
  </div>`;
}

function resultadoFertil(cultivo) {
  const f = fertilidad(), d = datosFertil(cultivo, f), ancho = Number(CFG?.bancal?.ancho_m) || 0;
  if (!ancho) return `<p class="nota">Falta el ancho del bancal en Configuración.</p>`;
  if (!(d.rinde > 0)) return `<p class="nota">Falta el rinde esperado de ${esc(cultivo)}.</p>`;
  if (d.n === null) return `<p class="nota">No tengo una tabla confiable de extracción para ${esc(cultivo)}:
    cargá sus valores arriba y sale la cuenta.</p>`;
  const c = cuentaFertil(d, f.productos, ancho, f.margen);
  const conN = f.productos.filter((p) => Number(p.n) > 0 && Number(p.libera) > 0);
  if (!conN.some((p) => p.id === abonoACalcular)) {
    abonoACalcular = (conN.find((p) => p.tipo !== "compost") || conN[0] || {}).id || "";
  }
  const g = abonoACalcular ? dosisPorN(d, f.productos, abonoACalcular, ancho, f.margen) : null;
  const redonda = g === null ? 0 : Math.ceil(g / 5) * 5;
  return `
    <p class="nota">Con ${num(d.rinde, 1)} kg/m², la cosecha se lleva por m² <b>${dosPuntos(c.saca.n)} g de N</b>${
      c.saca.p === null ? "" : `, ${dosPuntos(c.saca.p)} de P₂O₅`}${c.saca.k === null ? "" : ` y ${dosPuntos(c.saca.k)} de K₂O`}.</p>
    ${filaNutriente("N que se libera", c.da.nDisp, c.necesita,
      `Se aplican ${dosPuntos(c.da.n)} g/m² de N total. Lo que hace falta incluye ${num(f.margen)} % de margen${
        d.suelo ? ` y descuenta ${dosPuntos(d.suelo)} g/m² del suelo` : ""}.`, "lo calculado")}
    ${filaNutriente("Fósforo (P₂O₅)", c.da.p, c.saca.p, "Total aplicado contra lo que se lleva la cosecha.")}
    ${filaNutriente("Potasio (K₂O)", c.da.k, c.saca.k, "Total aplicado contra lo que se lleva la cosecha.")}
    ${conN.length ? `<div class="fert-calculo">
      <label>Dosis para cubrir el N con
        <select data-fert-calcular>${conN.map((p) => `<option value="${esc(p.id)}"${
          p.id === abonoACalcular ? " selected" : ""}>${esc(p.nombre)}</option>`).join("")}</select></label>
      <div class="calculo">${g === null ? "No se puede calcular." : redonda === 0
        ? `Con lo demás ya alcanza: <b>no hace falta</b>.`
        : `<b>${num(redonda)} g por metro de bancal</b> (${num(redonda / ancho)} g/m²)`}</div>
      ${g === null ? "" : `<button type="button" class="secundario" data-fert-usar="${redonda}">Usar esta dosis</button>`}
    </div>` : ""}
    ${d.suelo ? "" : `<p class="nota">Sin análisis de suelo, la cuenta supone que el suelo no aporta nada: por
      ese lado puede dar de más.</p>`}
    ${plantaGrande(cultivo) && (d.tabla || {}).fuente !== "MAPA" ? `<p class="nota fert-ojo"><b>Ojo con ${esc(cultivo)}:</b> esto es lo que
      sale en la cosecha. Para llegar ahí la planta entera toma bastante más N, que queda en hojas y tallos: por
      ese lado la dosis puede quedar corta. No bajes la que venís usando solo por esta cuenta.</p>` : ""}`;
}

function dosisFertil(cultivo) {
  const f = fertilidad(), dosis = datosFertil(cultivo, f).dosis;
  const libres = f.productos.filter((p) => !dosis.some((d) => d.producto === p.id));
  return `${dosis.map((d, i) => {
    const p = f.productos.find((q) => q.id === d.producto);
    return p ? `<div class="fert-dosis">
      <span>${esc(p.nombre)}</span>
      <input type="text" inputmode="decimal" data-fert-dosis="${i}" value="${esc(String(d.g_m ?? "").replace(".", ","))}"
             aria-label="Gramos por metro de ${esc(p.nombre)}"><small>g/m</small>
      <button type="button" class="enlace" data-fert-todos="${i}">en todos</button>
      <button type="button" class="quitar" data-fert-quitar="${i}" aria-label="Quitar">&times;</button>
    </div>` : ""; }).join("") || `<p class="nota">Todavía no elegiste nada para este cultivo.</p>`}
    ${libres.length ? `<select data-fert-sumar><option value="">+ Sumar un producto…</option>
      ${libres.map((p) => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join("")}</select>` : ""}`;
}

function proximasFertil() {
  const f = fertilidad(), gens = leer(LS.generaciones, []) || [];
  const lista = abonadasQueVienen(gens, f, hoy());
  if (!lista.length) return `<p class="nota">No queda ninguna generación por llevar al bancal.</p>`;
  const nombre = (id) => esc((f.productos.find((p) => p.id === id) || {}).nombre || "");
  const tope = sumarDias(hoy(), 28);
  const cerca = lista.filter((x) => x.campo <= tope);
  const total = (l) => [...totalPorProducto(l)].map(([id, kg]) => `${nombre(id)}: <b>${kgDeAbono(kg)}</b>`).join(" · ");
  const fila = (x) => `<div class="registro"><div>
      <div class="detalle">${esc(x.cultivo)} G${x.generacion} <small>${fechaCorta(x.campo)}${
        x.lugar ? ` · ${esc(x.lugar)}` : " · sin lugar en el mapa"} · ${num(x.metros)} m</small></div>
      <div class="cuando">${x.productos.length
        ? x.productos.map((p) => `${nombre(p.producto)}: ${num(p.g_m)} g/m = <b>${kgDeAbono(p.kg)}</b>`).join("<br>")
        : `<button type="button" class="enlace" data-fert-ir="${esc(x.cultivo)}">Falta elegir la dosis</button>`}</div>
    </div></div>`;
  const resto = lista.slice(cerca.length);
  const sinDosis = lista.filter((x) => !x.productos.length).length;
  return `${total(cerca) ? `<div class="calculo">En las próximas 4 semanas: ${total(cerca)}</div>` : ""}
    ${cerca.map(fila).join("") || `<p class="nota">Nada va al bancal en las próximas 4 semanas.</p>`}
    ${resto.length ? `<details data-recordar="fert-resto"${estaDesplegado("fert-resto") ? " open" : ""}>
      <summary>Más adelante (${resto.length})</summary>${resto.map(fila).join("")}</details>` : ""}
    ${total(lista) ? `<p class="nota">Para todo lo que falta de la temporada: ${total(lista)}${
      sinDosis ? ` (sin contar ${sinDosis} sin dosis)` : ""}.</p>` : ""}`;
}

function formAbono(p) {
  const v = (x) => esc(String(x ?? "").replace(".", ","));
  return `<form id="form-abono" class="alta">
    <label>Nombre</label><input type="text" name="nombre" maxlength="60" value="${v(p.nombre)}" required>
    <label>Qué es</label><select name="tipo">${Object.entries(TIPOS_ABONO).map(([k, t]) =>
      `<option value="${k}"${p.tipo === k ? " selected" : ""}>${t}</option>`).join("")}</select>
    <div class="fila">
      <div><label>N %</label><input type="text" name="n" inputmode="decimal" value="${v(p.n)}" required></div>
      <div><label>P %</label><input type="text" name="p" inputmode="decimal" value="${v(p.p)}"></div>
      <div><label>K %</label><input type="text" name="k" inputmode="decimal" value="${v(p.k)}"></div>
    </div>
    <label>La etiqueta dice P y K como</label><select name="oxido">
      <option value="si"${p.oxido === false ? "" : " selected"}>Óxidos: P₂O₅ y K₂O (lo más común)</option>
      <option value="no"${p.oxido === false ? " selected" : ""}>Elementos: P y K</option></select>
    <label>N que se libera durante el cultivo (%) <small>vacío = lo calcula la app</small></label>
    <input type="text" name="libera" inputmode="decimal" value="${v(p.libera)}">
    <p class="nota">Lo que propone la app es para suelo tibio y húmedo, en unas 10 semanas (Oregon State
    University, EM 9235). Con suelo frío se libera menos. En líquidos, cargá el % en peso y la dosis en gramos.</p>
    <button class="principal">Guardar producto</button>
    <button type="button" class="secundario" id="cancelar-abono">Cancelar</button>
  </form>`;
}

function pantallaFertilidad() {
  const gens = leer(LS.generaciones, []) || [], cultivos = cultivosFertiles(gens), f = fertilidad();
  if (!cultivos.length) return `<div class="tarjeta"><h2>Fertilidad</h2>${barraDePlan("fertilidad")}
    <p class="nota">Primero cargá algún cultivo en el plan.</p></div>`;
  if (!cultivos.some((c) => claveArea(c) === claveArea(cultivoFertil))) {
    const viene = abonadasQueVienen(gens, f, hoy())[0];
    cultivoFertil = viene ? viene.cultivo : cultivos[0];
  }
  const d = datosFertil(cultivoFertil, f), t = d.tabla, x = d.propios;
  const editando = productoFertil === "nuevo" ? { tipo: "organico" } : f.productos.find((p) => p.id === productoFertil);
  return `
  <div class="tarjeta">
    <h2>Fertilidad</h2>
    ${barraDePlan("fertilidad")}
    <p class="nota">Qué abono y cuánto lleva cada cultivo, en gramos por metro lineal de bancal.
    <b>En prueba: se guarda solo en este dispositivo</b>, los demás no lo ven.</p>
    <label>Cultivo</label>
    <select data-fert-cultivo>${cultivos.map((c) => `<option${
      claveArea(c) === claveArea(cultivoFertil) ? " selected" : ""}>${esc(c)}</option>`).join("")}</select>
    <h3 class="sub">Qué le ponés</h3>
    <div id="fert-dosis">${dosisFertil(cultivoFertil)}</div>
    <h3 class="sub">¿Alcanza?</h3>
    <div id="fert-resultado">${resultadoFertil(cultivoFertil)}</div>
    <details data-recordar="fert-datos"${estaDesplegado("fert-datos") || !t ? " open" : ""}>
      <summary>Con qué datos se calcula</summary>
      <p class="nota">Vacío usa el valor de referencia, que se ve en gris.</p>
      <div class="fila">${campoFert("rinde", "Rinde (kg/m²)", x.rinde, d.rindeTabla || null)}
        ${campoFert("suelo", "N que da el suelo (g/m²)", x.suelo, null)}</div>
      <label>Extracción, en g por kg cosechado</label>
      <div class="fila">${campoFert("n", "N", x.n, t && t.n)}${campoFert("p", "P₂O₅", x.p, t && t.p)}${campoFert("k", "K₂O", x.k, t && t.k)}</div>
      <p class="nota">${t ? `${t.como ? `No hay tabla de ${esc(cultivoFertil)}: es la de <b>${esc(t.como)}</b>, por parecido. ` : ""}Referencia: ${FUENTES_EXTRACCION[t.fuente]}.`
        : `Sin tabla para ${esc(cultivoFertil)}.`}</p>
      <div class="fila">${campoFert("margen", "Margen de N, todos los cultivos (%)", f.margen, null)}</div>
      <p class="nota">El margen cubre el N que se lava o que la planta no alcanza a tomar. Es un supuesto: ajustalo con lo que veas.</p>
    </details>
  </div>
  <div class="tarjeta"><h2>Antes de entrar al bancal</h2><div id="fert-proximas">${proximasFertil()}</div></div>
  <div class="tarjeta"><h2>Productos <small>${f.productos.length}</small></h2>
    ${f.productos.map((p) => `<div class="registro"><div>
      <div class="detalle">${esc(p.nombre)}</div>
      <div class="cuando">${num(p.n, 1)} – ${num(p.p, 1)} – ${num(p.k, 1)}${p.oxido === false ? " (elementos)" : ""} · libera ${num(p.libera)} % del N</div></div>
      <button type="button" class="enlace" data-abono-editar="${esc(p.id)}">Editar</button>
      <button type="button" class="quitar" data-abono-quitar="${esc(p.id)}" aria-label="Quitar">&times;</button></div>`).join("")}
    ${editando ? formAbono(editando) : `<button type="button" class="secundario" id="nuevo-abono">Agregar un producto</button>`}
  </div>`;
}

function prepararFertilidad() {
  if (vistaPlan !== "fertilidad" || !$("#fert-resultado")) return;
  const todos = (s, fn, donde = document) => donde.querySelectorAll(s).forEach(fn);
  const numero = (el) => {               // "" si está vacío; null si no se entiende
    if (!el.value.trim()) return "";
    const v = aNumero(el.value);
    return isFinite(v) && v >= 0 ? v : null;
  };
  const deNuevo = () => render("plan", true);
  const dosisDe = () => datosFertil(cultivoFertil).dosis.map((d) => Object.assign({}, d));
  // Escribir recalcula sin redibujar el campo: no se pierde el foco.
  const recalcular = () => {
    $("#fert-resultado").innerHTML = resultadoFertil(cultivoFertil);
    $("#fert-proximas").innerHTML = proximasFertil();
    engancharResultado();
  };
  function engancharResultado() {
    todos("[data-fert-calcular]", (s) => { s.onchange = () => { abonoACalcular = s.value; recalcular(); }; });
    todos("[data-fert-usar]", (b) => { b.onclick = () => {
      const g = Number(b.dataset.fertUsar), dosis = dosisDe().filter((d) => d.producto !== abonoACalcular);
      if (g > 0) dosis.push({ producto: abonoACalcular, g_m: g });
      guardarDeCultivo(cultivoFertil, { dosis });
      deNuevo();
    }; });
    todos("[data-fert-ir]", (b) => { b.onclick = () => { cultivoFertil = b.dataset.fertIr; render("plan"); window.scrollTo(0, 0); }; });
  }
  engancharResultado();

  todos("[data-fert-cultivo]", (s) => { s.onchange = () => { cultivoFertil = s.value; deNuevo(); }; });
  todos("[data-fert]", (i) => { i.oninput = () => {
    const v = numero(i);
    i.classList.toggle("mal", v === null);
    if (v === null) return;
    if (i.dataset.fert === "margen") guardarFertilidad({ margen: v === "" ? 0 : v });
    else guardarDeCultivo(cultivoFertil, { [i.dataset.fert]: v });
    recalcular();
  }; });
  todos("[data-fert-dosis]", (i) => { i.oninput = () => {
    const v = numero(i);
    i.classList.toggle("mal", v === null);
    if (v === null) return;
    const dosis = dosisDe();
    dosis[Number(i.dataset.fertDosis)].g_m = v;
    guardarDeCultivo(cultivoFertil, { dosis });
    recalcular();
  }; });
  todos("[data-fert-sumar]", (s) => { s.onchange = () => {
    if (!s.value) return;
    guardarDeCultivo(cultivoFertil, { dosis: dosisDe().concat({ producto: s.value, g_m: "" }) });
    deNuevo();
  }; });
  todos("[data-fert-quitar]", (b) => { b.onclick = () => {
    guardarDeCultivo(cultivoFertil, { dosis: dosisDe().filter((_, i) => i !== Number(b.dataset.fertQuitar)) });
    deNuevo();
  }; });
  todos("[data-fert-todos]", (b) => { b.onclick = () => {
    const d = dosisDe()[Number(b.dataset.fertTodos)], cultivos = cultivosFertiles(leer(LS.generaciones, []) || []);
    if (!(Number(d.g_m) > 0)) { aviso("Primero poné cuántos gramos por metro.", true); return; }
    if (!confirm(`¿Poner ${num(d.g_m)} g/m de este producto en los ${cultivos.length} cultivos del plan? Si alguno ya lo tiene con otra dosis, cambia.`)) return;
    cultivos.forEach((c) => guardarDeCultivo(c, {
      dosis: datosFertil(c).dosis.filter((x) => x.producto !== d.producto).concat({ producto: d.producto, g_m: d.g_m }) }));
    aviso("Puesto en todos los cultivos ✓");
    deNuevo();
  }; });

  todos("[data-abono-editar]", (b) => { b.onclick = () => { productoFertil = b.dataset.abonoEditar; deNuevo(); }; });
  todos("[data-abono-quitar]", (b) => { b.onclick = () => {
    const f = fertilidad(), id = b.dataset.abonoQuitar;
    const usan = Object.values(f.cultivos).filter((c) => (c.dosis || []).some((d) => d.producto === id)).length;
    if (!confirm(`¿Quitar este producto?${usan ? ` Está en la dosis de ${usan} cultivo${usan === 1 ? "" : "s"}: también sale de ahí.` : ""}`)) return;
    const cultivos = {};
    Object.entries(f.cultivos).forEach(([k, c]) => {
      cultivos[k] = Object.assign({}, c, { dosis: (c.dosis || []).filter((d) => d.producto !== id) });
    });
    guardarFertilidad({ productos: f.productos.filter((p) => p.id !== id), cultivos });
    deNuevo();
  }; });
  const nuevo = $("#nuevo-abono"), form = $("#form-abono"), cancelar = $("#cancelar-abono");
  if (nuevo) nuevo.onclick = () => { productoFertil = "nuevo"; deNuevo(); };
  if (cancelar) cancelar.onclick = () => { productoFertil = ""; deNuevo(); };
  if (form) {
    // Cambiar el tipo o el N deja que la app vuelva a proponer lo que libera.
    form.tipo.onchange = form.n.oninput = () => { form.libera.value = ""; };
    form.onsubmit = (e) => {
      e.preventDefault();
      const v = {};
      const mal = ["n", "p", "k", "libera"].some((c) => { v[c] = numero(form[c]); return v[c] === null || v[c] > 100; });
      if (mal || (v.n || 0) + (v.p || 0) + (v.k || 0) > 100) { aviso("Revisá los porcentajes: van de 0 a 100.", true); return; }
      const f = fertilidad(), id = productoFertil === "nuevo" ? uid() : productoFertil;
      const p = { id, nombre: form.nombre.value.trim(), tipo: form.tipo.value, n: v.n || 0, p: v.p || 0, k: v.k || 0,
                  oxido: form.oxido.value === "si", libera: v.libera === "" ? liberaPropuesto(form.tipo.value, v.n) : v.libera };
      guardarFertilidad({ productos: productoFertil === "nuevo" ? f.productos.concat(p) : f.productos.map((q) => (q.id === id ? p : q)) });
      productoFertil = "";
      aviso("Producto guardado ✓");
      deNuevo();
    };
  }
}
