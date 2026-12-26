// js/stock.js         — AMA Producción
//
// Stock (23/10): qué hay disponible en el campo, en la cámara, elaborado.
// Es una FOTO, no una cuenta de entradas y salidas: cada registro dice "esto
// había acá, este día", y lo vigente de un lugar es su último registro, nunca
// la suma. La app vieja de escritorio sumaba los de un rango de fechas, y lo
// relevado el lunes y el jueves contaba dos veces.
//
// Lo vigente lo calcula el servicio sobre la hoja entera (stockDe en Code.gs):
// el teléfono recibe solo las últimas filas de cada hoja. Acá se le suma
// encima lo que este teléfono cargó y la planilla todavía no devolvió.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos.

const TIPOS_STOCK = ["En campo", "Cosechado", "Elaborado", "Fruta", "Plantines", "Otro"];
const FORMATOS_STOCK = ["kg", "unidad", "atado", "frasco", "caja", "bandeja"];
const LUGARES_STOCK = ["Cámara", "Sala de lavado", "Depósito", "Biofábrica", "Plantinera", "Invernadero"];
// El apuro por venderlo (22/11): lo urgente se ofrece primero. Vacío (lo
// cargado antes de la columna) es Normal.
const APUROS_STOCK = ["Urgente", "Normal", "Sin apuro"];
const rangoApuro = (a) => (a === "Urgente" ? 0 : a === "Sin apuro" ? 2 : 1);
// Los plantines se guardan como «Plantín de Brócoli», no «Brócoli»: AMA
// Economía junta el stock por nombre sin mirar el tipo, y cien plantines de
// brócoli se sumaban a los kilos de brócoli para vender. Es además como se
// llaman en la tienda.
const PREFIJO_PLANTIN = "Plantín de ";
// Un relevamiento de más de dos semanas ya no dice mucho de lo que hay: se
// sigue mostrando, pero marcado.
const DIAS_STOCK_VIEJO = 14;
// Cuándo está listo, en cuatro grupos: es lo que mira comercialización.
const GRUPOS_STOCK = [
  { hasta: 0, nombre: "Listo" },
  { hasta: 7, nombre: "Esta semana" },
  { hasta: 30, nombre: "Próximas semanas" },
  { hasta: Infinity, nombre: "Más adelante" },
];

let stockFecha = "";      // la fecha que se mira; vacío = hoy
let stockDesde = "";      // desde cuándo bajar los registros; vacío = el mismo día
// Lo último cargado, para la recorrida: el formulario siguiente viene en el
// mismo sector y en el bancal de al lado.
let stockUltimo = null;

const fechaStock = () => stockFecha || hoy();
const desdeStock = () => (stockDesde && stockDesde <= fechaStock() ? stockDesde : fechaStock());
const textoPlano = (s) => String(s || "").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const esDeCampo = (d) => (d.tipo || "En campo") === "En campo";

// Una fila de la hoja a los nombres de la app (los de DE_LA_HOJA.stock).
function deFilaStock(f) {
  const d = datosDeFila("stock", f);
  d.id = String(f.Id || "");
  d.fecha = aFechaISO(d.fecha);
  d.disponible = aFechaISO(d.disponible) || d.fecha;
  ["cantidad", "peso_unidad", "kg", "dias"].forEach((k) => {
    d[k] = d[k] === "" || d[k] == null ? "" : Number(d[k]);
  });
  return d;
}

// El mismo lugar y el mismo cultivo: un registro nuevo reemplaza al anterior.
// Igual que claveDeStock_ en Code.gs.
// Otra marca (elaborados) u otro tamaño (plantines) es otro renglón (20/12).
const claveStock = (d) => [d.tipo || "En campo", d.sector || "", String(d.bancal || ""),
  textoPlano(d.lugar), claveArea(d.cultivo), textoPlano(d.variedad),
  textoPlano(d.marca), textoPlano(d.tamano)].join("|");
// Lo que distingue un renglón del mismo producto: variedad, tamaño y marca.
const detalleStock = (d) => [d.variedad, d.tamano, d.marca]
  .map((x) => String(x || "").trim()).filter(Boolean).join(" · ");

// Los kilos y la fecha de disponible, a partir de lo que se escribe. Al
// cargar y al corregir, con la misma cuenta.
function calcularStock(d) {
  const cantidad = Number(d.cantidad) || 0;
  const peso = Number(d.peso_unidad) || 0;
  const porKg = (d.formato || "kg") === "kg";
  const kg = porKg ? cantidad : (peso ? cantidad * peso : "");
  const dias = Math.max(0, parseInt(d.dias, 10) || 0);
  return {
    kg: kg === "" ? "" : Math.round(kg * 100) / 100,
    dias,
    disponible: sumarDias(d.fecha, dias) || d.fecha,
  };
}

/* Lo vigente a una fecha: el último registro de cada lugar hasta ese día.
   Los que quedaron en cero se relevaron como agotados y no se muestran. En
   la lista, lo de igual fecha va en el orden en que se cargó: gana lo último.
   conAgotados: también los que quedaron en cero (la vista por semanas los
   necesita para saber qué bancales ya se relevaron). */
function stockVigente(registros, fecha, conAgotados = false) {
  const ultimo = new Map();
  registros
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => r.fecha && r.fecha <= fecha)
    .sort((a, b) => (a.r.fecha < b.r.fecha ? -1 : a.r.fecha > b.r.fecha ? 1 : a.i - b.i))
    .forEach(({ r }) => ultimo.set(claveStock(r), r));
  return [...ultimo.values()].filter((r) => conAgotados || Number(r.kg) > 0 || Number(r.cantidad) > 0);
}

/* Lo que se muestra a una fecha: lo del servicio, más lo de este teléfono que
   la planilla todavía no tenía cuando se pidió. Lo enviado antes de ese pedido
   ya está adentro —vigente, o reemplazado por algo posterior—, y sumarlo de
   nuevo resucitaría lo que otro teléfono marcó agotado. */
// Lo que bajó del servicio para esa fecha (y esta chacra), o null.
function stockGuardado(fecha, desde = null) {
  const g = leer(LS.stock, null);
  return g && g.chacra === chacraCodigo() && g.fecha === fecha
    && (desde === null || g.desde === desde) ? g : null;
}

function stockAl(fecha) {
  const delServicio = stockGuardado(fecha);
  const base = (delServicio?.vigente || []).map(deFilaStock);
  // Los agotados los manda el servicio desde el 24/10; uno anterior, no.
  const agotados = (delServicio?.agotados || []).map(deFilaStock);
  const conocidos = new Set(base.concat(agotados).map((r) => r.id)
    .concat((delServicio?.registros || []).map((f) => String(f.Id))));
  const leido = delServicio?.leido || "";
  const locales = pendientes.map((r) => ({ r, porEnviar: true }))
    .concat(enviados.filter((r) => !leido || (r.enviado_en || "") > leido).map((r) => ({ r, porEnviar: false })))
    .filter(({ r }) => r.tipo === "stock" && !conocidos.has(String(r.id)))
    .sort((a, b) => String(a.r.creado_en).localeCompare(String(b.r.creado_en)))
    .map(({ r, porEnviar }) => ({ ...r.datos, id: String(r.id), porEnviar }));
  const ultimos = stockVigente(agotados.concat(base, locales), fecha, true);
  const apagado = apagadoPorCierres(fecha, [...cierresVigentes().values()], leer(LS.generaciones, []) || []);
  return { lista: fotoDelCampo(stockVigente(base.concat(locales), fecha), ultimos, apagado),
           ultimos, delServicio };
}

/* En el campo, el último día de relevamiento es la foto de TODO el campo
   (22/11): lo que no se anotó ese día no está. Antes era por cultivo (14/11),
   y lo que nadie volvía a nombrar seguía vigente para siempre: el rabanito
   del 14/11, ya cosechado entero, seguía en la oferta del 21/11, y una
   lechuga para semilla cargada el 30/10 entraba «la semana que viene». Lo que
   se cosecha se registra en Cosechas: el stock no tiene que llevar la cuenta.
   El mismo día, cada bancal sigue siendo un lugar. El día de relevamiento es
   el último con algo anotado: un «Agotado» suelto apaga su bancal y nada más
   (el 22/11, marcar dos bancales agotados borraba todo lo relevado el 21/11).
   La cámara, lo elaborado y lo demás siguen yendo por lugar. Además, lo
   relevado en los bancales de una generación terminada, hasta el día del
   cierre, ya no está (apagado). Igual que stockDe en Code.gs.
   Desde el 05/12 vale para TODOS los tipos, cada uno con su último día
   (pedido de Martín): el 03/12 relevó los plantines y ya no había de
   lechuga, pero seguía la lechuga del 21/11 porque no se volvió a nombrar.
   Plantines, elaborados, fruta, cosechado y otros: lo que no se anotó el
   último día que se relevó ese tipo, no está.
   ultimos queda en la firma por compatibilidad: los agotados no cuentan. */
function fotoDelCampo(lista, ultimos, apagado = () => false) {
  const ultimoDia = {};
  lista.filter((d) => Number(d.kg) > 0 || Number(d.cantidad) > 0).forEach((d) => {
    const t = d.tipo || "En campo";
    if (d.fecha > (ultimoDia[t] || "")) ultimoDia[t] = d.fecha;
  });
  return lista.filter((d) => d.fecha >= (ultimoDia[d.tipo || "En campo"] || "")
    && !(esDeCampo(d) && apagado(d)));
}

/* Terminar una generación apaga su stock en el campo (22/11): lo relevado de
   ese cultivo en sus bancales hasta el día del cierre. Sus bancales son lo
   plantado o, si no fue al campo, lo planificado (lugaresDe). Sin lugar
   conocido no se apaga nada: podría ser el stock de otra generación. */
function apagadoPorCierres(fecha, cierres, generaciones) {
  const reglas = cierres.filter((c) => c.fecha && c.fecha <= fecha).map((c) => {
    const k = claveArea(c.cultivo);
    const gens = generaciones.filter((g) => claveArea(g.cultivo) === k
      && (Number(g.generacion) || 1) === (Number(c.generacion) || 1));
    const lugares = new Set(gens.flatMap((g) => lugaresDe(g, generaciones))
      .map((l) => `${l.sector}|${Number(l.bancal)}`));
    return { k, hasta: c.fecha, lugares };
  }).filter((r) => r.lugares.size);
  if (!reglas.length) return () => false;
  return (d) => reglas.some((r) => r.k === claveArea(d.cultivo) && d.fecha <= r.hasta
    && r.lugares.has(`${d.sector}|${Number(d.bancal)}`));
}

// En qué grupo cae, mirado desde la fecha que se está viendo.
function grupoStock(d, fecha) {
  const faltan = diasEntre(fecha, d.disponible || d.fecha) || 0;
  return GRUPOS_STOCK.find((g) => faltan <= g.hasta);
}

// ---- Textos ----
const PLURALES = { unidad: "unidades", atado: "atados", frasco: "frascos", caja: "cajas", bandeja: "bandejas" };
const enFormato = (n, formato) => `${num(n, n % 1 ? 1 : 0)} ${n === 1 ? formato : PLURALES[formato] || formato}`;

function cantidadStock(d) {
  const porKg = (d.formato || "kg") === "kg";
  const peso = Number(d.peso_unidad) || 0;
  if (porKg) {
    const u = peso ? Math.round(Number(d.cantidad) / peso) : 0;
    return `${num(Number(d.kg) || 0, 1)} kg${u ? ` (≈ ${u} de ${num(peso, 2)} kg)` : ""}`;
  }
  return `${enFormato(Number(d.cantidad) || 0, d.formato)}${peso
    ? ` de ${num(peso, 2)} kg = ${num(Number(d.kg) || 0, 1)} kg` : ""}`;
}

const dondeStock = (d) => (esDeCampo(d)
  ? (d.sector ? `${d.sector}${d.bancal ? " · bancal " + d.bancal : ""}` : "en campo")
  : [d.tipo, d.lugar].filter(Boolean).join(" · "));

function cuandoStock(d, fecha = hoy()) {
  const faltan = diasEntre(fecha, d.disponible || d.fecha) || 0;
  return faltan <= 0 ? "listo" : `en ${faltan} día${faltan === 1 ? "" : "s"} (${fechaCorta(d.disponible)})`;
}

// «20 kg», «49,5 kg»: el decimal solo si hace falta.
const kgTexto = (n) => `${num(n, Math.round(n * 10) % 10 ? 1 : 0)} kg`;

// Kilos y unidades de varios registros juntos: "40 kg · 32 atados".
function totalStock(lista) {
  const kg = lista.reduce((a, d) => a + (Number(d.kg) || 0), 0);
  const unidades = {};
  lista.filter((d) => (d.formato || "kg") !== "kg")
    .forEach((d) => { unidades[d.formato] = (unidades[d.formato] || 0) + (Number(d.cantidad) || 0); });
  return [kg ? `${num(kg, 1)} kg` : "",
    ...Object.entries(unidades).map(([f, n]) => enFormato(n, f))].filter(Boolean).join(" · ");
}

// Los grupos (Listo, Esta semana…) y adentro, cada cultivo con sus lugares.
function stockAgrupado(lista, fecha) {
  return GRUPOS_STOCK.map((g) => {
    const delGrupo = lista.filter((d) => grupoStock(d, fecha) === g);
    const porCultivo = new Map();
    delGrupo.forEach((d) => {
      const k = claveArea(d.cultivo);
      if (!porCultivo.has(k)) porCultivo.set(k, { cultivo: d.cultivo, lugares: [] });
      porCultivo.get(k).lugares.push(d);
    });
    const cultivos = [...porCultivo.values()].sort((a, b) => a.cultivo.localeCompare(b.cultivo));
    return { ...g, cultivos, lista: delGrupo };
  }).filter((g) => g.lista.length);
}

/* ---- La foto de hoy, por categoría (22/11) ----
   Lo que se mira para armar el bolsón: qué hay, cuánto y con qué apuro,
   ordenado por categoría y no por fecha. Las verduras y la fruta van por
   cultivo y variedad (13/12: antes juntaba las variedades en un renglón),
   con el total en kg y la presentación; los plantines y los elaborados, por producto y variedad,
   contados en unidades: sus kilos no le dicen nada a nadie. */
const CATEGORIAS_STOCK = [
  // color: la franja del título (22/11), ver .stock-cat en styles.css.
  { nombre: "Verduras en el campo", tipos: ["En campo"], enKg: true, color: "verde" },
  // Lo del campo que estará listo más de DIAS_SEMANA_STOCK después del
  // relevamiento (05/12): no entra en el bolsón de la semana, pero se ve
  // qué viene. No tiene tipos propios: lo separa resumenStock.
  { nombre: "Verduras futuro", tipos: [], enKg: true, color: "gris", futuro: true },
  { nombre: "Verduras cosechadas", tipos: ["Cosechado"], enKg: true, color: "verde" },
  { nombre: "Fruta", tipos: ["Fruta"], enKg: true, color: "ambar" },
  { nombre: "Plantines", tipos: ["Plantines"], enKg: false, color: "verde" },
  { nombre: "Elaborados", tipos: ["Elaborado"], enKg: false, color: "ambar" },
  { nombre: "Otros", tipos: ["Otro"], enKg: false, color: "gris" },
];
const categoriaStock = (d) => CATEGORIAS_STOCK.find((c) => c.tipos.includes(d.tipo || "En campo"))
  || CATEGORIAS_STOCK[CATEGORIAS_STOCK.length - 1];
// En la lista de plantines, «Plantín de Tomate» es «Tomate».
const sinPrefijoPlantin = (n) => String(n || "").replace(/^plant[ií]n(es)?\s+de\s+/i, "");

/* Cuántos hay, en unidades (05/12): «20 u.». Plantines y elaborados se
   cuentan, y si alguno quedó anotado en kg o en frascos es igual una unidad
   (el polen salía «18 unidades · 15 frascos»). Las bandejas y las cajas
   llevan varias adentro: esas van aparte, «2 bandejas». */
const CONTIENEN_VARIAS = ["bandeja", "caja"];
function unidadesStock(regs) {
  let u = 0;
  const otras = new Map();
  regs.forEach((d) => {
    const f = d.formato || "kg";
    const n = Number(f === "kg" ? d.cantidad || d.kg : d.cantidad) || 0;
    if (CONTIENEN_VARIAS.includes(f)) otras.set(f, (otras.get(f) || 0) + n);
    else u += n;
  });
  return [u || !otras.size ? `${num(u, u % 1 ? 1 : 0)} u.` : "",
    ...[...otras.entries()].map(([f, n]) => enFormato(n, f))].filter(Boolean).join(" · ");
}

// Hasta cuántos días después del relevamiento algo del campo entra en la
// semana (05/12): es lo que se vende la semana que viene.
const DIAS_SEMANA_STOCK = 7;

function resumenStock(lista, fecha) {
  // El último día que se relevó algo: lo relevado antes se marca, para
  // revisarlo (puede que ya no esté).
  const ultimoDia = lista.reduce((m, d) => (d.fecha > m ? d.fecha : m), "");
  // La semana se cuenta desde el relevamiento del campo, no desde hoy.
  const diaCampo = lista.filter(esDeCampo).reduce((m, d) => (d.fecha > m ? d.fecha : m), "") || fecha;
  const limite = sumarDias(diaCampo, DIAS_SEMANA_STOCK);
  const esFuturo = (d) => esDeCampo(d) && (d.disponible || d.fecha) > limite;
  return CATEGORIAS_STOCK.map((cat) => {
    const deCat = cat.futuro ? lista.filter(esFuturo)
      : lista.filter((d) => categoriaStock(d) === cat && !esFuturo(d));
    const esPlantin = cat.tipos.includes("Plantines");
    const grupos = new Map();
    deCat.forEach((d) => {
      // Cada variedad es un producto aparte, también en las verduras
      // (13/12): seis lechugas en un renglón no entraban en la imagen.
      const k = claveArea(d.cultivo) + "|" + textoPlano(detalleStock(d));
      if (!grupos.has(k)) grupos.set(k, []);
      grupos.get(k).push(d);
    });
    const items = [...grupos.values()].map((regs) => {
      const disponible = regs.map((d) => d.disponible || d.fecha).sort()[0];
      const relevado = regs.map((d) => d.fecha).sort().pop();
      return {
        nombre: esPlantin ? sinPrefijoPlantin(regs[0].cultivo) : regs[0].cultivo,
        variedades: [...new Set(regs.map(detalleStock).filter(Boolean))],
        regs,
        kg: Math.round(regs.reduce((a, d) => a + (Number(d.kg) || 0), 0) * 100) / 100,
        cantidad: cat.enKg ? cantidadParaMensaje(regs) : unidadesStock(regs),
        faltan: Math.max(0, diasEntre(fecha, disponible) || 0),
        disponible, relevado, viejo: relevado < ultimoDia,
        obs: [...new Set(regs.map((d) => String(d.observaciones || "").trim())
          .filter((o) => o && o !== "Agotado"))],
        lugares: lugaresCortos(regs),
        porEnviar: regs.some((d) => d.porEnviar),
        // Si un bancal es urgente, el cultivo es urgente.
        apuro: APUROS_STOCK[Math.min(...regs.map((d) => rangoApuro(d.apuro)))],
      };
    // Lo listo primero, y ahí lo urgente arriba y lo que no tiene apuro abajo;
    // después lo que viene, por fecha.
    }).sort((a, b) => (a.faltan > 0) - (b.faltan > 0) || rangoApuro(a.apuro) - rangoApuro(b.apuro)
      || a.faltan - b.faltan || a.nombre.localeCompare(b.nombre)
      || a.variedades.join().localeCompare(b.variedades.join()));
    const kg = items.reduce((a, it) => a + it.kg, 0);
    return { ...cat, items, kg, total: cat.enKg ? kgTexto(kg) : unidadesStock(deCat) };
  }).filter((c) => c.items.length);
}

const cuandoItem = (it) => (it.faltan ? `listo en ${it.faltan} día${it.faltan === 1 ? "" : "s"} (${
  fechaCorta(it.disponible)})` : "listo");

function cuerpoHoy(lista, fecha) {
  const cats = resumenStock(lista, fecha);
  if (!cats.length) return `<p class="nota">No hay stock relevado ${fecha === hoy() ? "todavía" : "a esa fecha"}.</p>`;
  const ultimoDia = lista.reduce((m, d) => (d.fecha > m ? d.fecha : m), "");
  return `<p class="nota">Lo último relevado, el <b>${fechaCorta(ultimoDia)}</b>. Para ver cada bancal
      o marcar algo agotado, en «Por lugar».</p>
    ${cats.map((c) => `<h3 class="sub stock-cat ${c.color}">${esc(c.nombre)} <small>${esc(c.total)}</small></h3>
    ${c.items.map((it) => `<div class="stock-hoy">
      <div class="stock-hoy-fila">
        <b>${esc(it.nombre)}${it.variedades.length ? ` <small>${esc(it.variedades.join(", "))}</small>` : ""}${
          it.apuro === "Urgente" ? ` <span class="stock-apuro urgente">Urgente</span>`
          : it.apuro === "Sin apuro" ? ` <span class="stock-apuro">Sin apuro</span>` : ""}</b>
        <span>${esc(it.cantidad)}</span>
      </div>
      <div class="cuando">${[
        it.faltan ? `<span class="stock-falta">${esc(cuandoItem(it))}</span>` : "listo",
        it.lugares ? esc(it.lugares) : "",
        it.viejo ? `<span class="stock-viejo">relevado el ${fechaCorta(it.relevado)}</span>` : "",
        it.porEnviar ? `<span class="etiqueta espera">Por enviar</span>` : "",
      ].filter(Boolean).join(" · ")}</div>
      ${it.obs.length ? `<div class="stock-obs">${it.obs.map(esc).join(" · ")}</div>` : ""}
    </div>`).join("")}`).join("")}`;
}

// ---- Lo que el plan dice que hay en un bancal ----
// Las generaciones ubicadas en ese bancal que lo ocupan en esa fecha. Primero
// las ya sembradas: son las que de verdad están en el campo.
function cultivosEnBancal(sector, bancal, fecha) {
  if (!sector || !bancal) return [];
  const todas = leer(LS.generaciones, []) || [];
  // Lo plantado si ya fue al campo; si no, lo planificado (ver lugaresDe).
  return todas
    .filter((g) => lugaresDe(g, todas).some((l) => l.sector === sector && l.bancal === Number(bancal)))
    .filter((g) => { const o = ocupacionDe(g); return o && o.desde <= fecha && fecha <= o.hasta; })
    .sort((a, b) => Number(!!b.sembrada) - Number(!!a.sembrada));
}

// ---- Qué se ofrece en «¿Qué producto?» según el tipo (10/11) ----
// En campo y Cosechado: los cultivos, como siempre. Elaborado, Fruta y Otro:
// los productos que se venden (la hoja productos de la chacra, que manda el
// servicio sin precios). Plantines: «Plantín de» cada cultivo. En todos, lo
// que ya se registró antes con ese tipo, y se puede escribir uno nuevo.
const CATEGORIAS_DE_TIPO = {
  Elaborado: ["elaborado", "congelado"],
  Fruta: ["fruta"],
  Plantines: ["plantin", "plantines"],
};
// Qué es un producto: lo que dice la hoja «categorias» de la chacra (22/12,
// `tipo`, las categorías se llaman como cada una quiera) y, si no viene, el
// nombre de la categoría. «verdura» y «hortaliza» son lo mismo.
function queEsElProducto(p) {
  const t = textoPlano(p.tipo || p.categoria);
  return t === "verdura" ? "hortaliza" : t;
}

function productosDeLaChacra() {
  const g = leer(LS.productos, null);
  return g && g.chacra === chacraCodigo() && Array.isArray(g.lista) ? g.lista : [];
}

// "Kimchi" con presentación "360 g" es «Kimchi 360 g»: en Productos son dos
// productos distintos con el mismo nombre. Si el nombre ya la dice, no se repite.
function nombreDeProducto(p) {
  const pres = String(p.presentacion || "").trim();
  return pres && !textoPlano(p.nombre).includes(textoPlano(pres)) ? `${p.nombre} ${pres}` : p.nombre;
}

const nombrePlantin = (cultivo) => (textoPlano(cultivo).startsWith("plantin")
  ? cultivo : PREFIJO_PLANTIN + cultivo);

function opcionesProductoStock(tipo) {
  const { lista: cultivos, delPlan } = cultivosOrdenados();
  if (tipo === "En campo" || tipo === "Cosechado") return { lista: cultivos, destacadas: delPlan };
  const cats = CATEGORIAS_DE_TIPO[tipo];
  const deCategoria = (p) => !cats || cats.includes(queEsElProducto(p));
  const productos = productosDeLaChacra().filter(deCategoria).map(nombreDeProducto);
  // Lo registrado antes con este tipo, aunque no esté en Productos.
  const antes = stockAl(hoy()).ultimos.filter((d) => d.tipo === tipo).map((d) => d.cultivo);
  let destacadas = [];
  let base = [];
  if (tipo === "Plantines") {
    destacadas = delPlan.map(nombrePlantin);
    base = cultivos.map(nombrePlantin);
  } else if (tipo === "Otro") {
    base = cultivos;
  } else if (tipo === "Fruta" && !productos.length) {
    base = cultivos;           // sin lista de productos, como antes
  }
  const vistos = new Set();
  const lista = [...destacadas, ...productos, ...antes, ...base].filter((n) => {
    const k = textoPlano(n);
    if (!n || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  // Los productos de la lista y lo registrado, ordenados; los del plan, arriba.
  const arriba = new Set(destacadas);
  lista.sort((a, b) => (arriba.has(b) - arriba.has(a)) || a.localeCompare(b));
  return { lista, destacadas };
}

// El producto elegido, si está en la lista de la chacra.
function productoPorNombre(nombre) {
  const k = textoPlano(nombre);
  return productosDeLaChacra().find((p) => textoPlano(nombreDeProducto(p)) === k) || null;
}

// "360 g" → 0,36 · "1 kg" → 1 · "1,5 kg" → 1,5. Litros y lo demás, nada:
// el peso queda para que lo escriba quien releva.
function kgDePresentacion(pres) {
  const m = String(pres || "").toLowerCase().replace(",", ".").match(/(\d+(?:\.\d+)?)\s*(kg|g|gr|grs)\b/);
  if (!m) return "";
  const n = Number(m[1]);
  return m[2] === "kg" ? n : Math.round(n) / 1000;
}

/* Cómo se anotó la última vez ese producto (26/12, sugerencia de Martín): si la
   acelga se cargó en atados de 0,5 kg, la próxima viene así puesta. Sale de los
   registros de stock de la chacra, así vale en todos los teléfonos. Lo del
   campo y lo cosechado son la misma verdura y se recuerdan juntos. Si hay
   registros de esa variedad, mandan. null = nunca se anotó. */
function presentacionRecordada(cultivo, tipo, variedad = "") {
  const k = claveArea(cultivo);
  if (!k) return null;
  const grupo = (t) => (!t || t === "Cosechado" ? "En campo" : t);
  const filas = filasDe("stock");
  const enPlanilla = new Set(filas.map((f) => String(f.Id)));
  const locales = pendientes.concat(enviados)
    .filter((r) => r.tipo === "stock" && !enPlanilla.has(String(r.id)))
    .sort((a, b) => String(b.creado_en).localeCompare(String(a.creado_en)))
    .map((r) => r.datos);
  let regs = locales.concat(filas.map(deFilaStock))
    .filter((d) => claveArea(d.cultivo) === k && grupo(d.tipo) === grupo(tipo) && Number(d.cantidad) > 0
      && formatosDeTipo(tipo).includes(d.formato || "kg"))
    .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const deEsa = variedad ? regs.filter((d) => textoPlano(d.variedad) === textoPlano(variedad)) : [];
  if (deEsa.length) regs = deEsa;
  if (!regs.length) return null;
  const formato = regs[0].formato || "kg";
  // Si la última vez no se escribió el peso, el de la vez anterior.
  const peso = formato === "kg" ? ""
    : regs.map((d) => (d.formato === formato ? Number(d.peso_unidad) || 0 : 0)).find((p) => p > 0) || "";
  return { formato, peso, fecha: regs[0].fecha };
}

const rotuloProductoStock = (tipo) => (tipo === "En campo" ? "¿Qué cultivo?"
  : tipo === "Plantines" ? "¿Qué plantín?" : "¿Qué producto?");

function buscadorProductoStock(tipo, valor = "") {
  const { lista, destacadas } = opcionesProductoStock(tipo);
  return buscador("cultivo", lista, {
    placeholder: tipo === "Elaborado" && !productosDeLaChacra().length
      ? "Escribí el producto (la lista de productos no llegó)…"
      : "Elegí de la lista o escribí uno nuevo…",
    valor, destacadas, libre: true,
  });
}

// ---- Pantalla ----
// Cómo se cuenta cada tipo si nadie dice otra cosa.
const formatoDeTipo = (tipo) => (tipo === "Plantines" ? "unidad" : tipo === "Elaborado" ? "frasco" : "kg");
// En qué se cuenta cada tipo (20/12): los plantines, por unidad; lo elaborado,
// por frasco, unidad o caja. El resto, todos.
const formatosDeTipo = (tipo) => (tipo === "Plantines" ? ["unidad"]
  : tipo === "Elaborado" ? ["frasco", "unidad", "caja"] : FORMATOS_STOCK);
const TAMANOS_PLANTIN = ["Chico", "Mediano", "Grande"];
// Los plantines están en la plantinera: no se pregunta dónde.
const LUGAR_PLANTINES = "Plantinera";

/* Qué pregunta cada tipo (20/12, sugerencias de Martín). Cada caja del
   formulario dice para qué tipos va (data-tipos) y `mostrarSegunTipo` apaga
   las demás. Plantines: plantín, variedad, tamaño, cuántos, en cuántos días
   está listo; sin kilos ni peso. Elaborados: producto, marca (la más usada),
   presentación (sale de la hoja de productos), cuántos frascos; sin dónde
   está, sin días y sin peso, que se toma de la presentación. */
const TIPOS_CON_LUGAR = "Cosechado|Fruta|Otro";
const TIPOS_CON_PESO = "En campo|Cosechado|Fruta|Otro";

// La marca que más se usó en lo elaborado de esta chacra.
function marcaMasUsada() {
  const n = new Map();
  const contar = (tipo, marca) => {
    const m = String(marca || "").trim();
    if (tipo === "Elaborado" && m) n.set(m, (n.get(m) || 0) + 1);
  };
  filasDe("stock").forEach((f) => contar(f.Tipo, f.Marca));
  pendientes.concat(enviados).filter((r) => r.tipo === "stock").forEach((r) => contar(r.datos?.tipo, r.datos?.marca));
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
}
const marcasUsadas = () => [...new Set(filasDe("stock").filter((f) => f.Tipo === "Elaborado")
  .map((f) => String(f.Marca || "").trim()).filter(Boolean))];

// La explicación de la tarjeta, detrás de un botón chico (20/12): ocupaba
// lugar fijo arriba del formulario.
let infoStockAbierta = false;
function encabezadoFormStock() {
  return `<h2><span>&#128230; Registrar stock</span>
      <span class="h2-controles">
        <select class="selector-chico" data-modo-carga-stock aria-label="Cómo cargar">
          <option value="uno"${modoCargaStock === "masa" ? "" : " selected"}>De a uno</option>
          <option value="masa"${modoCargaStock === "masa" ? " selected" : ""}>En masa</option>
        </select>
        <button type="button" class="boton-info${infoStockAbierta ? " activo" : ""}" data-info-stock
                aria-label="Cómo funciona" aria-expanded="${infoStockAbierta}">i</button>
      </span></h2>
    <div class="info-caja" id="info-stock"${infoStockAbierta ? "" : " hidden"}>${modoCargaStock === "masa"
      ? `<p>Un relevamiento entero de una vez: un renglón por cultivo (y bancal, en el campo).
          Contado en kg, la cantidad ya es el total («hay 250 kg»); en unidades, atados o frascos,
          con el peso de cada uno la app saca los kg. Los renglones sin cantidad no se guardan.</p>
        <p>En el campo, el último día relevado es la foto de todo el campo: lo que ese día no se
          anote deja de figurar en Stock.</p>`
      : `<p>Lo que hay hoy en un lugar. Un registro nuevo del mismo producto en el mismo lugar
          <b>reemplaza</b> al anterior, no se suma. Con 0 queda marcado que no hay más.</p>
        <p>Los días: 0 = ya está listo · 7 = la semana que viene · 30 = falta un mes.</p>`}
      <p>Cuando un bancal se terminó, va en «Terminar una generación», más abajo.</p></div>`;
}

function tarjetaFormStock() {
  if (modoCargaStock === "masa") {
    return `<div class="tarjeta" id="tarjeta-form-stock">${encabezadoFormStock()}${tarjetaFormStockMasa()}</div>`;
  }
  const yo = leer(LS.nombre, "");
  const u = stockUltimo || {};
  const secs = sectores();
  const tipo = u.tipo || "En campo";
  const sector = secs.some((s) => s.sector === u.sector) ? u.sector : secs[0]?.sector || "";
  const nBancales = (secs.find((s) => s.sector === sector) || {}).bancales || 0;
  // La recorrida va de un bancal al siguiente.
  const bancal = u.bancal ? Math.min(Number(u.bancal) + 1, nBancales) : 1;
  // Al volver a dibujar después de guardar, el formato del tipo que sigue
  // elegido (22/11): venía siempre «kg», y en Tica quedaron 100 plantines de
  // zapallo y 35 de apio guardados como 135 kg.
  const formato = formatosDeTipo(tipo).includes(u.formato) ? u.formato : formatoDeTipo(tipo);
  const detalle = !!CFG?.stock_detalle;
  const solo = (tipos) => `data-tipos="${tipos}"${tipos.split("|").includes(tipo) ? "" : " hidden"}`;
  const marcas = marcasUsadas();
  return `<div class="tarjeta" id="tarjeta-form-stock">
    ${encabezadoFormStock()}
    <form id="form-stock">
      <div class="fila">
        <div>
          <label>Fecha</label>
          <input type="date" name="fecha" value="${esc(u.fecha || hoy())}" required>
        </div>
        <div>
          <label>¿Qué es?</label>
          <select name="tipo">${TIPOS_STOCK.map((t) =>
            `<option${t === tipo ? " selected" : ""}>${t}</option>`).join("")}</select>
        </div>
      </div>

      <!-- El hidden va en una caja sin clase: el display de .fila le gana. -->
      <div ${solo("En campo")}><div class="fila">
        <div>
          <label>Sector</label>
          <select name="sector">${secs.map((s) => `<option value="${esc(s.sector)}"${
            s.sector === sector ? " selected" : ""}>${esc(s.sector)} (${s.bancales})</option>`).join("")}</select>
        </div>
        <div>
          <label>Bancal</label>
          <select name="bancal" required>${opcionesBancal(sector, bancal)}</select>
        </div>
      </div></div>
      <div ${solo(TIPOS_CON_LUGAR)}>
        <label>¿Dónde está?</label>
        <input type="text" name="lugar" list="lugares-stock" maxlength="40" autocomplete="off"
               value="${esc(u.lugar && u.lugar !== LUGAR_PLANTINES ? u.lugar : "")}" placeholder="Ej: Cámara">
        <datalist id="lugares-stock">${LUGARES_STOCK.map((l) => `<option value="${esc(l)}">`).join("")}</datalist>
      </div>

      <label id="rotulo-cultivo-stock">${rotuloProductoStock(tipo)}</label>
      <div id="stock-producto">${buscadorProductoStock(tipo)}</div>
      <div class="nota" id="sugerencia-stock"></div>

      <div class="fila">
        <div ${solo(detalle ? "En campo|Cosechado|Fruta|Otro|Plantines" : TIPOS_STOCK.join("|"))}>
          <label>Variedad <small>(opcional)</small></label>
          <input type="text" name="variedad" maxlength="40" autocomplete="off">
        </div>
        ${detalle ? `<div ${solo("Elaborado")}>
          <label>Marca</label>
          <input type="text" name="marca" maxlength="40" autocomplete="off" list="marcas-stock"
                 value="${esc(marcaMasUsada())}" placeholder="Ej: Bioma">
          <datalist id="marcas-stock">${marcas.map((m) => `<option value="${esc(m)}">`).join("")}</datalist>
        </div>` : ""}
        <div ${solo("En campo|Cosechado|Fruta|Otro|Elaborado")}>
          <label>Se cuenta en</label>
          <select name="formato">${formatosDeTipo(tipo).map((f) => `<option${f === formato ? " selected" : ""}>${f}</option>`).join("")}</select>
        </div>
      </div>

      ${detalle ? `<div ${solo("Plantines")}>
        <label>Tamaño</label>
        <div class="opciones-apuro">${TAMANOS_PLANTIN.map((t) => `<label class="opcion-apuro">
          <input type="radio" name="tamano" value="${t}"${t === (u.tamano || "Mediano") ? " checked" : ""}> ${t}</label>`).join("")}</div>
      </div>` : ""}

      <div class="fila">
        <div>
          <label id="rotulo-cantidad-stock">Kg disponibles</label>
          <input type="text" name="cantidad" inputmode="decimal" autocomplete="off" placeholder="Ej: 40" required>
        </div>
        <div ${solo(TIPOS_CON_PESO)} id="caja-peso-stock">
          <label id="rotulo-peso-stock">Peso por unidad <small>(kg, opcional)</small></label>
          <input type="text" name="peso_unidad" inputmode="decimal" autocomplete="off" placeholder="Ej: 1,2">
        </div>
        <div ${solo("En campo|Cosechado|Fruta|Otro|Plantines")}>
          <label id="rotulo-dias-stock">Días a cosecha</label>
          <input type="text" name="dias" inputmode="numeric" autocomplete="off" value="0">
        </div>
      </div>

      ${CFG?.stock_apuro ? `<label>¿Hay apuro por venderlo?</label>
      <div class="opciones-apuro">${APUROS_STOCK.map((a) => `<label class="opcion-apuro${a === "Urgente" ? " urgente" : ""}">
        <input type="radio" name="apuro" value="${a}"${a === "Normal" ? " checked" : ""}> ${a}</label>`).join("")}</div>` : ""}

      <div class="calculo" id="calculo-stock"></div>

      <div class="fila">
        <div>
          <label>Observaciones <small>(opcional)</small></label>
          <input type="text" name="observaciones" maxlength="200" autocomplete="off" placeholder="Ej: se está espigando">
        </div>
        <div>
          <label>Relevó</label>
          <select name="operador" data-parte="op-operador" data-parte-modo="opciones">${opcionesIntegrante(u.operador || yo)}</select>
        </div>
      </div>

      <button class="principal">Guardar stock</button>
    </form>
  </div>`;
}

// ---- Por semana (24/10) ----
// Semanas de calendario, de lunes a domingo: es como se arma la oferta. Cada
// cultivo es un renglón con barras, como el plan: llenas las relevadas en el
// campo, punteadas lo que el plan dice que entra en cosecha y nadie relevó
// todavía. Las dos cosas nunca se suman.
const SEMANAS_STOCK = 8;
let modoStock = "hoy";           // "hoy", "semanas" o "lugares"

function lunesDe(iso) {
  const d = new Date(iso + "T12:00:00");
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDe(d);
}
// En qué semana cae una fecha, contando desde la de lunes0 (la 0).
const semanaDe = (iso, lunes0) => Math.floor(diasEntre(lunes0, iso) / 7);

function semanasStock(fecha, n = SEMANAS_STOCK) {
  const lunes0 = lunesDe(fecha);
  return Array.from({ length: n }, (_, i) => {
    const desde = sumarDias(lunes0, 7 * i) || lunes0;
    const hasta = sumarDias(desde, 6);
    const nombre = i === 0 ? "Esta semana" : i === 1 ? "Semana que viene" : `Semana del ${diaMes(desde)}`;
    // "Semana del 2/11" ya dice cuándo: el rango solo va en las dos primeras.
    return { i, desde, hasta, nombre, rango: i < 2 ? `${diaMes(desde)}–${diaMes(hasta)}` : "" };
  });
}

// Hasta cuándo se puede cosechar, según el catálogo. Lo que ya está en la
// cámara o elaborado sigue disponible hasta que alguien lo marque agotado.
const DIAS_COSECHA_SIN_DATO = 14;
function hastaCuandoStock(d) {
  if (!esDeCampo(d) && d.tipo !== "Fruta") return null;
  const p = perfil(d.cultivo) || {};
  const dura = Number(p.dias_en_cosecha_max || p.dias_en_cosecha) || DIAS_COSECHA_SIN_DATO;
  return sumarDias(d.disponible || d.fecha, dura);
}

// Las barras de lo relevado. Del mismo cultivo, lo que empieza y termina las
// mismas semanas va en una sola barra (los bancales juntos); lo demás, aparte.
function barrasRelevadas(lista, fecha, n = SEMANAS_STOCK) {
  const lunes0 = lunesDe(fecha);
  const grupos = new Map();
  lista.forEach((d) => {
    const desde = Math.max(0, semanaDe(d.disponible || d.fecha, lunes0));
    if (desde >= n) return;
    const fin = hastaCuandoStock(d);
    // Si ya pasó su tiempo de cosecha y nadie lo marcó agotado, sigue
    // estando: se muestra al menos esta semana.
    const hasta = fin === null ? n - 1 : Math.min(n - 1, Math.max(desde, semanaDe(fin, lunes0)));
    const k = `${claveArea(d.cultivo)}|${desde}|${hasta}`;
    if (!grupos.has(k)) grupos.set(k, { tipo: "relevado", cultivo: d.cultivo, desde, hasta, regs: [] });
    grupos.get(k).regs.push(d);
  });
  return [...grupos.values()];
}

// ¿Esa generación ya se relevó? Un registro del mismo cultivo en uno de sus
// bancales, hecho después de que fue al campo (uno anterior es de otra
// generación). Cuenta también lo marcado agotado: ya se miró y no hay.
function generacionRelevada(g, ultimos, campo) {
  const k = claveArea(g.cultivo);
  const bancales = bancalesDe(g);
  return ultimos.some((d) => claveArea(d.cultivo) === k && esDeCampo(d)
    && (!campo || d.fecha >= campo)
    && (!g.sector || !bancales.length || (d.sector === g.sector && bancales.includes(Number(d.bancal)))));
}

// Las barras punteadas: las generaciones del plan que entran en cosecha en
// estas semanas y nadie relevó. Los kg son una estimación: bancales × m² del
// bancal × rinde del plan (o el de referencia del catálogo).
function barrasDelPlan(ultimos, fecha, n = SEMANAS_STOCK) {
  const lunes0 = lunesDe(fecha);
  const finVentana = sumarDias(lunes0, 7 * n - 1);
  return (leer(LS.generaciones, []) || []).flatMap((g) => {
    const t = tramosDe(g);
    if (!t || !t.inicioCosecha || t.fin < fecha || t.inicioCosecha > finVentana) return [];
    if (generacionRelevada(g, ultimos, t.campo)) return [];
    const rinde = Number(enPlan(g.cultivo)?.rinde_kg_m2) || Number(perfil(g.cultivo)?.rinde_ref_kg_m2) || 0;
    const kg = Math.round((Number(g.camas) || 0) * bancalM2(g.sector) * rinde);
    return [{ tipo: "plan", cultivo: g.cultivo, gen: g, kg,
              desde: Math.max(0, semanaDe(t.inicioCosecha, lunes0)),
              hasta: Math.min(n - 1, semanaDe(t.fin, lunes0)) }];
  });
}

// Las barras de un cultivo en renglones que no se pisen: cada barra va en el
// primero donde entra.
function enCarriles(barras) {
  const carriles = [];
  barras.slice()
    .sort((a, b) => a.desde - b.desde || (a.tipo === "plan") - (b.tipo === "plan"))
    .forEach((b) => {
      let c = carriles.find((x) => x.every((o) => o.hasta < b.desde || o.desde > b.hasta));
      if (!c) { c = []; carriles.push(c); }
      c.push(b);
    });
  return carriles;
}

const lugaresCortos = (regs) => [...new Set(regs.map((d) => (esDeCampo(d)
  ? `${d.sector}${d.bancal ? " " + d.bancal : ""}` : d.lugar)))].filter(Boolean).join(", ");
const textoBarra = (b) => (b.tipo === "plan"
  ? `plan G${b.gen.generacion || 1}${b.kg ? " · ~" + num(b.kg) + " kg" : ""}`
  : `${totalStock(b.regs)}${lugaresCortos(b.regs) ? " · " + lugaresCortos(b.regs) : ""}`);

function graficoSemanas(barras, semanas) {
  const porCultivo = new Map();
  barras.forEach((b) => {
    const k = claveArea(b.cultivo);
    if (!porCultivo.has(k)) porCultivo.set(k, { cultivo: b.cultivo, barras: [] });
    porCultivo.get(k).barras.push(b);
  });
  // Primero lo que está antes; entre iguales, por nombre.
  const cultivos = [...porCultivo.values()].sort((a, b) =>
    Math.min(...a.barras.map((x) => x.desde)) - Math.min(...b.barras.map((x) => x.desde))
    || a.cultivo.localeCompare(b.cultivo));
  let fila = 2;
  const celdas = [];
  cultivos.forEach((c) => {
    const carriles = enCarriles(c.barras);
    celdas.push(`<div class="stock-sem-cultivo" style="grid-row:${fila} / span ${carriles.length}">${esc(c.cultivo)}</div>`);
    carriles.forEach((carril, i) => carril.forEach((b) => {
      const color = colorEtapa(b.cultivo, b.tipo === "plan" ? "campo" : "cosecha");
      celdas.push(`<div class="stock-barra${b.tipo === "plan" ? " plan" : ""}"
        style="grid-row:${fila + i};grid-column:${b.desde + 2} / ${b.hasta + 3};${
          b.tipo === "plan" ? `border-color:${color}` : `background:${color}`}"
        title="${esc(`${b.cultivo}: ${textoBarra(b)}`)}">${esc(textoBarra(b))}</div>`);
    }));
    fila += carriles.length;
  });
  return `<div class="plan-scroll stock-sem-scroll">
    <div class="stock-semanas" style="grid-template-columns:6.5rem repeat(${semanas.length}, minmax(4.6rem, 1fr))">
      <div class="stock-sem-cab"></div>
      ${semanas.map((s) => `<div class="stock-sem-cab${s.i === 0 ? " hoy" : ""}">${
        s.i === 0 ? "esta sem." : s.i === 1 ? "la próxima" : "sem."}<small>${diaMes(s.desde)}</small></div>`).join("")}
      ${semanas.map((s) => `<div class="stock-sem-col${s.i === 0 ? " hoy" : ""}"
        style="grid-column:${s.i + 2};grid-row:2 / ${fila}"></div>`).join("")}
      ${celdas.join("")}
    </div>
  </div>`;
}

/* Debajo del gráfico, semana por semana. Esta semana: todo lo que hay, con
   sus kilos. Las siguientes: solo lo que ENTRA esa semana con sus kilos, y lo
   que sigue de antes nombrado sin kilos. Repetir "Acelga 38 kg" en las ocho
   semanas que dura su cosecha se leía como 38 kg por semana, y los totales
   sumaban lo mismo una y otra vez. Lo del plan va aparte y con "~": es una
   estimación. */
function listaSemanas(barras, semanas) {
  const renglon = (nombre, cuanto, esPlan) => `<div class="stock-sem-item${esPlan ? " plan" : ""}">
    <span>${esc(nombre)}</span><span>${esc(cuanto)}</span></div>`;
  const porCultivo = (lista) => {
    const m = new Map();
    lista.forEach((b) => {
      const k = claveArea(b.cultivo);
      m.set(k, { cultivo: b.cultivo, regs: (m.get(k)?.regs || []).concat(b.regs) });
    });
    return [...m.values()].sort((a, b) => a.cultivo.localeCompare(b.cultivo));
  };
  return semanas.map((s) => {
    const deEsta = barras.filter((b) => b.desde <= s.i && s.i <= b.hasta);
    const rel = deEsta.filter((b) => b.tipo === "relevado");
    const entran = s.i === 0 ? rel : rel.filter((b) => b.desde === s.i);
    const siguen = porCultivo(rel.filter((b) => !entran.includes(b)))
      .filter((c) => !entran.some((b) => claveArea(b.cultivo) === claveArea(c.cultivo)));
    const plan = deEsta.filter((b) => b.tipo === "plan" && (s.i === 0 || b.desde === s.i));
    if (!entran.length && !plan.length) return "";
    const kgRel = entran.flatMap((b) => b.regs).reduce((a, d) => a + (Number(d.kg) || 0), 0);
    const kgPlan = plan.reduce((a, b) => a + b.kg, 0);
    return `<div class="stock-sem-bloque">
      <h3 class="sub">${s.nombre} <small>${[s.rango,
        kgRel ? `${num(kgRel, 1)} kg ${s.i === 0 ? "relevados" : "entran"}` : "",
        kgPlan ? `~${num(kgPlan)} kg del plan` : ""].filter(Boolean).join(" · ")}</small></h3>
      ${porCultivo(entran).map((c) => renglon(c.cultivo, totalStock(c.regs), false)).join("")}
      ${plan.sort((a, b) => a.cultivo.localeCompare(b.cultivo))
        .map((b) => renglon(`${b.cultivo} G${b.gen.generacion || 1}`, b.kg ? `~${num(b.kg)} kg · plan` : "plan", true)).join("")}
      ${siguen.length ? `<p class="nota">Sigue de antes: ${esc(siguen.map((c) => c.cultivo).join(", "))}.</p>` : ""}
    </div>`;
  }).join("");
}

function cuerpoSemanas(lista, ultimos, fecha) {
  const semanas = semanasStock(fecha);
  const barras = barrasRelevadas(lista, fecha).concat(barrasDelPlan(ultimos, fecha));
  const despues = lista.filter((d) => semanaDe(d.disponible || d.fecha, lunesDe(fecha)) >= SEMANAS_STOCK);
  if (!barras.length && !despues.length) {
    return `<p class="nota">No hay nada relevado ni planificado para cosechar en las próximas ${SEMANAS_STOCK} semanas.</p>`;
  }
  return `${barras.length ? graficoSemanas(barras, semanas) : ""}
    <div class="stock-sem-leyenda">
      <span><i class="stock-muestra"></i>relevado en el campo</span>
      <span><i class="stock-muestra plan"></i>lo que dice el plan, sin relevar</span>
    </div>
    ${listaSemanas(barras, semanas)}
    ${despues.length ? `<p class="nota">Más adelante: ${esc([...new Set(despues.map((d) => d.cultivo))].join(", "))}.</p>` : ""}
    <p class="nota">Cada barra dura lo que dura la cosecha de ese cultivo según el catálogo,
      con la cantidad que se anotó: no son esos kilos cada semana. Para marcar algo
      agotado, en «Por lugar».</p>`;
}

function tarjetaDisponible() {
  const fecha = fechaStock();
  const { lista, ultimos, delServicio } = stockAl(fecha);
  const grupos = stockAgrupado(lista, fecha);
  const porSemana = modoStock === "semanas";
  const enHoy = modoStock === "hoy";
  const esHoy = fecha === hoy();
  // Las cifras, solo de verdura y fruta: los kilos de los frascos y de los
  // plantines no se suman a los de la cosecha (22/11).
  const deKg = lista.filter((d) => categoriaStock(d).enKg);
  const faltan = (d) => diasEntre(fecha, d.disponible || d.fecha) || 0;
  const kgListo = deKg.filter((d) => faltan(d) <= 0).reduce((a, d) => a + (Number(d.kg) || 0), 0);
  const kgMes = deKg.filter((d) => faltan(d) <= 30).reduce((a, d) => a + (Number(d.kg) || 0), 0);
  const cultivos = new Set(deKg.map((d) => claveArea(d.cultivo))).size;

  const linea = (d) => {
    const hace = diasEntre(d.fecha, fecha) || 0;
    return `<div class="registro">
      <div><div class="detalle">${esc(dondeStock(d))} — ${esc(cantidadStock(d))}</div>
        <div class="cuando">${[esc(detalleStock(d)), esc(cuandoStock(d, fecha)),
          `relevado ${fechaCorta(d.fecha)}${d.operador ? " por " + esc(d.operador) : ""}`,
          d.observaciones ? esc(d.observaciones) : ""].filter(Boolean).join(" · ")}</div></div>
      ${d.porEnviar ? `<span class="etiqueta espera">Por enviar</span>`
        : hace > DIAS_STOCK_VIEJO ? `<span class="etiqueta espera" title="Conviene relevarlo de nuevo">hace ${hace} días</span>` : ""}
      ${esHoy ? `<button type="button" class="stock-agotado" data-stock-agotado="${esc(d.id)}"
          title="Ya no hay: queda en cero">Agotado</button>` : ""}
    </div>`;
  };

  const cuerpo = enHoy ? cuerpoHoy(lista, fecha)
    : porSemana ? cuerpoSemanas(lista, ultimos, fecha) : grupos.length ? grupos.map((g) => `
    <h3 class="sub">${g.nombre} <small>${esc(totalStock(g.lista))}</small></h3>
    ${g.cultivos.map((c) => {
      const clave = `stock:${g.nombre}:${claveArea(c.cultivo)}`;
      return `<details class="gen-cultivo" data-recordar="${esc(clave)}"${estaDesplegado(clave) ? " open" : ""}>
        <summary>${esc(c.cultivo)} <span>${esc(totalStock(c.lugares))}${
          c.lugares.length > 1 ? ` · ${c.lugares.length} lugares` : ""}</span></summary>
        ${c.lugares.map(linea).join("")}
      </details>`;
    }).join("")}`).join("")
    : `<p class="nota">No hay stock relevado ${esHoy ? "todavía" : "a esa fecha"}.</p>`;

  return `<div class="tarjeta" id="tarjeta-disponible">
    <h2>Disponible <small>${esHoy ? "hoy" : "al " + fechaCorta(fecha)}</small></h2>
    <div class="pestanas-tareas">
      <button type="button" class="pestana${enHoy ? " activa" : ""}" data-modo-stock="hoy">Hoy</button>
      <button type="button" class="pestana${porSemana ? " activa" : ""}" data-modo-stock="semanas">Por semana</button>
      <button type="button" class="pestana${!enHoy && !porSemana ? " activa" : ""}" data-modo-stock="lugares">Por lugar</button>
    </div>
    ${!delServicio && navigator.onLine === false ? `<p class="nota alerta">Sin señal: se ve lo último
      que bajó este teléfono y lo que cargó acá.</p>` : ""}
    ${lista.length ? `<div class="cifras">
      <div class="cifra"><b>${num(kgListo)}</b><span>kg de verdura listos</span></div>
      <div class="cifra"><b>${num(kgMes)}</b><span>kg en 30 días</span></div>
      <div class="cifra"><b>${cultivos}</b><span>cultivos</span></div>
    </div>` : ""}
    ${cuerpo}
    ${!porSemana && !enHoy && esHoy && lista.length ? `<p class="nota"><b>Agotado</b> lo deja en cero: ya no queda (por
      ejemplo, porque se cosechó todo).</p>` : ""}
  </div>`;
}

// Lo de afuera de las partes: la fecha y los botones no se redibujan cuando
// llegan datos.
function tarjetaResumenStock() {
  return `<div class="tarjeta" id="tarjeta-resumen-stock">
    <h2>Resumen y descargas</h2>
    <div class="fila">
      <div>
        <label>Ver el stock al</label>
        <input type="date" id="stock-fecha" value="${esc(fechaStock())}" max="${hoy()}">
      </div>
      <div>
        <label>Registros desde</label>
        <input type="date" id="stock-desde" value="${esc(desdeStock())}" max="${hoy()}">
      </div>
    </div>
    ${parte("stock-periodo", periodoStock())}
    <label>Compartir el stock</label>
    <div class="fila stock-compartir">
      <div><button type="button" class="principal" data-stock-compartir="texto">Texto</button></div>
      <div><button type="button" class="principal" data-stock-compartir="imagen">Imagen</button></div>
      <div><button type="button" class="principal" data-stock-compartir="lista">Planilla</button></div>
    </div>
    <p class="nota">Abre el menú del teléfono para mandarlo por WhatsApp o lo que quieras.
      <a href="#" data-stock-descargar="texto">Bajar el texto (.txt)</a></p>
    <button type="button" class="secundario" data-stock-descargar="registros">Registros del período, bancal por bancal</button>
    <p class="nota">El texto, la <b>imagen</b> y la <b>planilla</b> son lo disponible a esa fecha,
      ordenado por categoría y con un renglón por cultivo o producto, como en «Hoy». Los
      <b>registros</b> son cada relevamiento cargado en el período. La planilla se abre con
      Excel o con la planilla de Google.</p>
  </div>`;
}

function periodoStock() {
  const g = stockGuardado(fechaStock(), desdeStock());
  if (!g) {
    return `<p class="nota">${navigator.onLine ? "Pidiendo los registros…" : "Sin señal: los registros del período se piden al servicio."}</p>`;
  }
  const regs = (g.registros || []).map(deFilaStock);
  const kg = regs.reduce((a, d) => a + (Number(d.kg) || 0), 0);
  const dias = new Set(regs.map((d) => d.fecha)).size;
  const periodo = g.desde === g.fecha ? `El ${fechaCorta(g.fecha)}` : `Del ${fechaCorta(g.desde)} al ${fechaCorta(g.fecha)}`;
  return `<p class="nota">${periodo}: <b>${regs.length}</b> registro(s)${
    regs.length ? ` en ${dias} día(s), ${num(kg, 1)} kg relevados` : ""}.</p>`;
}

// ---- Descargar y compartir ----
// CSV con punto y coma y coma decimal, que es lo que Excel en castellano abre
// directo en columnas. La marca del principio (BOM) hace que lea bien las tildes.
function blobCSV(encabezados, filas) {
  const celda = (v) => {
    const t = typeof v === "number" ? String(v).replace(".", ",") : String(v ?? "");
    return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const texto = "﻿" + [encabezados, ...filas].map((f) => f.map(celda).join(";")).join("\r\n");
  return new Blob([texto], { type: "text/csv;charset=utf-8" });
}

function descargarCSV(nombre, encabezados, filas) {
  descargarBlob(nombre, blobCSV(encabezados, filas));
}

function descargarBlob(nombre, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const COLUMNAS_STOCK = ["Fecha", "Cultivo", "Variedad", "Tipo", "Sector", "Bancal", "Lugar",
  "Formato", "Cantidad", "Peso unidad kg", "Kg", "Disponible desde", "Observaciones", "Relevó",
  "Marca", "Tamaño"];
const filaCSVStock = (d) => [d.fecha, d.cultivo, d.variedad, d.tipo || "En campo", d.sector,
  d.bancal, d.lugar, d.formato || "kg", d.cantidad, d.peso_unidad, d.kg, d.disponible,
  d.observaciones, d.operador, d.marca || "", d.tamano || ""];

function descargarStock(cual) {
  const fecha = fechaStock();
  const sufijo = (chacraCodigo() || "chacra") + "_" + fecha.replace(/-/g, "");
  if (cual === "texto") {
    const texto = textoStock(false);
    if (!texto) return aviso("No hay stock disponible a esa fecha.", true);
    descargarBlob(`stock_${sufijo}.txt`,
      new Blob(["﻿" + texto.replace(/\n/g, "\r\n")], { type: "text/plain;charset=utf-8" }));
    return;
  }
  const g = stockGuardado(fecha, desdeStock());
  if (!g) {
    return aviso("Todavía no llegaron los registros de ese período. Hace falta señal.", true);
  }
  const regs = (g.registros || []).map(deFilaStock);
  if (!regs.length) return aviso("No hay registros en ese período.", true);
  descargarCSV(`stock_registros_${chacraCodigo() || "chacra"}_${g.desde.replace(/-/g, "")}_${
    g.fecha.replace(/-/g, "")}.csv`, COLUMNAS_STOCK, regs.map(filaCSVStock));
}

/* La cantidad para el mensaje, con la presentación (14/11): «98 atados de
   0,5 kg (49 kg)». Quien arma la oferta necesita saber de cuánto es cada
   atado, no solo cuántos hay. Si un cultivo tiene atados de distinto peso, va
   cada presentación aparte: «58 atados de 0,5 kg + 40 atados de 0,6 kg». */
function cantidadParaMensaje(regs) {
  const pesoCorto = (p) => p.toLocaleString("es-AR", { maximumFractionDigits: 2 });
  const kgTotal = regs.reduce((a, d) => a + (Number(d.kg) || 0), 0);
  const sueltos = regs.filter((d) => (d.formato || "kg") === "kg")
    .reduce((a, d) => a + (Number(d.kg) || 0), 0);
  const presentaciones = new Map();
  regs.filter((d) => (d.formato || "kg") !== "kg").forEach((d) => {
    const n = Number(d.cantidad) || 0;
    // Sin peso anotado, el que sale de los kilos que se calcularon.
    const peso = Number(d.peso_unidad) || (n && Number(d.kg) ? Math.round(Number(d.kg) / n * 100) / 100 : 0);
    const k = `${d.formato}|${peso}`;
    presentaciones.set(k, { formato: d.formato, peso, n: (presentaciones.get(k)?.n || 0) + n });
  });
  if (!presentaciones.size) return kgTexto(kgTotal);
  const partes = [...presentaciones.values()].sort((a, b) => a.formato.localeCompare(b.formato) || a.peso - b.peso)
    .map((p) => `${enFormato(p.n, p.formato)}${p.peso ? ` de ${pesoCorto(p.peso)} kg` : ""}`);
  if (sueltos) partes.push(`${kgTexto(sueltos)} sueltos`);
  return `${partes.join(" + ")}${kgTotal ? ` (${kgTexto(kgTotal)})` : ""}`;
}

/* El texto para mandar por WhatsApp a quien arma la venta (22/11): por
   categoría, un renglón por cultivo o producto con su presentación, cuándo
   está listo si no lo está, y debajo lo que se anotó en el campo (el apuro,
   si se está espigando). Solo lo relevado: lo del plan es una estimación y no
   se ofrece. Antes iba por semana y todo mezclado.
   conFormato: las negritas y cursivas de WhatsApp (* y _); sin ellas, para
   el archivo de texto. */
function textoStock(conFormato = true) {
  const fecha = fechaStock();
  const lista = stockAl(fecha).lista;
  if (!lista.length) return "";
  const negrita = (t) => (conFormato ? `*${t}*` : t);
  const cursiva = (t) => (conFormato ? `_${t}_` : t);
  const nombre = chacraActual()?.nombre || "la chacra";
  const ultimoDia = lista.reduce((m, d) => (d.fecha > m ? d.fecha : m), "");
  const bloques = resumenStock(lista, fecha).map((c) => ["", negrita(`${c.nombre.toUpperCase()} (${c.total})`),
    ...c.items.flatMap((it) => {
      const extra = [it.apuro === "Urgente" ? negrita("URGENTE") : it.apuro === "Sin apuro" ? "sin apuro" : "",
        it.faltan ? cuandoItem(it) : "", it.viejo ? `relevado el ${fechaCorta(it.relevado)}` : ""]
        .filter(Boolean).join(" · ");
      const nombreIt = it.nombre + (it.variedades.length ? ` (${it.variedades.join(", ")})` : "");
      return [`• ${nombreIt}: ${it.cantidad}${extra ? ` — ${extra}` : ""}`,
        ...it.obs.map((o) => `   ${cursiva(o)}`)];
    })].join("\n"));
  return [negrita(`Stock de ${nombre} ${fecha === hoy() ? "hoy" : "al"} ${fechaCorta(fecha)}`)
    + (ultimoDia && ultimoDia !== fecha ? ` · relevado el ${fechaCorta(ultimoDia)}` : ""), ...bloques].join("\n");
}

/* Compartir (05/12): texto, imagen o planilla, por el menú del teléfono
   (WhatsApp o lo que se elija). Donde no hay menú para compartir (la
   computadora), el texto se copia y los archivos se bajan. */
async function compartirStock(cual) {
  const fecha = fechaStock();
  const cats = resumenStock(stockAl(fecha).lista, fecha);
  if (!cats.length) return aviso("No hay stock disponible para compartir.", true);
  const sufijo = (chacraCodigo() || "chacra") + "_" + fecha.replace(/-/g, "");
  if (cual === "texto") {
    const texto = textoStock();
    try {
      if (navigator.share) { await navigator.share({ text: texto }); return; }
    } catch (e) {
      if (e && e.name === "AbortError") return;     // se arrepintió: no es un error
    }
    try {
      await navigator.clipboard.writeText(texto);
      aviso("Copiado: pegalo donde quieras ✓");
    } catch {
      descargarStock("texto");
    }
    return;
  }
  if (cual === "lista") {
    // Un renglón por cultivo o producto, en el orden de «Hoy» (22/11).
    const blob = blobCSV(
      ["Categoría", "Producto", "Variedad", "Cantidad", "Kg", "Cuándo", "Apuro", "Observaciones", "Dónde", "Relevado"],
      cats.flatMap((c) => c.items.map((it) => [c.nombre, it.nombre, it.variedades.join(", "), it.cantidad,
        !c.enKg || !it.kg ? "" : it.kg, cuandoItem(it), it.apuro, it.obs.join(" · "),
        it.lugares, it.relevado])));
    return compartirArchivo(`stock_${sufijo}.csv`, blob);
  }
  if (cual === "imagen") {
    try {
      const blob = await imagenStock(cats, fecha);
      return compartirArchivo(`stock_${sufijo}.png`, blob);
    } catch (e) {
      return aviso("No se pudo armar la imagen.", true);
    }
  }
}

async function compartirArchivo(nombre, blob) {
  const archivo = new File([blob], nombre, { type: blob.type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      await navigator.share({ files: [archivo] });
      return;
    }
  } catch (e) {
    if (e && e.name === "AbortError") return;
  }
  descargarBlob(nombre, blob);
}

/* ---- La imagen del stock (05/12) ----
   Un PNG para mandar por WhatsApp: el nombre de la chacra y la fecha
   arriba, y cada categoría con su título de color y un renglón por cultivo
   o producto, con lo mismo que dice el texto. Siempre en los colores del
   modo claro, aunque el teléfono esté en oscuro: se lee mejor en el chat.
   Los colores salen de las variables de styles.css (las de :root sin
   data-tema), para no tener otra paleta escrita a mano. */
function coloresClaros() {
  // Un instante en claro, sin dibujar la pantalla: se leen y se vuelve.
  const html = document.documentElement;
  const antes = html.getAttribute("data-tema");
  html.setAttribute("data-tema", "claro");
  const cs = getComputedStyle(html);
  const v = (n) => cs.getPropertyValue(n).trim();
  const c = {
    fondo: v("--superficie"), tarjeta: v("--crema"), texto: v("--texto"), tenue: v("--tenue"),
    linea: v("--linea"), verde: v("--sage"), verdeOsc: v("--sage-dark"), verdeSuave: v("--sage-suave"),
    ambar: v("--amber"), ambarSuave: v("--amber-suave"), ambarTx: v("--amber-tx"),
    alerta: v("--alerta"), peligroSuave: v("--peligro-suave"), sobrePrim: v("--sobre-prim"),
    gris: v("--linea-fuerte"),
  };
  if (antes === null) html.removeAttribute("data-tema"); else html.setAttribute("data-tema", antes);
  return c;
}

async function imagenStock(cats, fecha) {
  const C = coloresClaros();
  const fuente = "Figtree, system-ui, sans-serif";
  await Promise.all([400, 600, 800].map((w) => document.fonts.load(`${w} 20px Figtree`).catch(() => null)));
  const ancho = 1080, margen = 56, interior = ancho - margen * 2;
  const lienzo = document.createElement("canvas");
  const ctx = lienzo.getContext("2d");
  const letra = (peso, tam) => { ctx.font = `${peso} ${tam}px ${fuente}`; };

  // Parte un texto en renglones que entren en el ancho.
  const partir = (texto, max) => {
    const palabras = String(texto).split(" ");
    const lineas = [];
    let l = "";
    palabras.forEach((p) => {
      const prueba = l ? `${l} ${p}` : p;
      if (ctx.measureText(prueba).width > max && l) { lineas.push(l); l = p; } else l = prueba;
    });
    if (l) lineas.push(l);
    return lineas;
  };

  const colorCat = (c) => (c.futuro ? { fondo: C.linea, tx: C.tenue }
    : c.color === "ambar" ? { fondo: C.ambar, tx: C.sobrePrim } : c.color === "gris" ? { fondo: C.gris, tx: C.texto }
    : { fondo: C.verde, tx: C.sobrePrim });

  // Primero se arma todo como una lista de cosas para dibujar y se mide;
  // después se dibuja en un lienzo del alto justo.
  const nombre = chacraActual()?.nombre || "la chacra";
  const ultimoDia = stockAl(fecha).lista.reduce((m, d) => (d.fecha > m ? d.fecha : m), "");
  const piezas = [];
  let y = margen;
  piezas.push({ tipo: "cabecera", y }); y += 210;
  cats.forEach((c) => {
    y += 28;
    piezas.push({ tipo: "categoria", c, y }); y += 76;
    c.items.forEach((it, i) => {
      letra(700, 34);
      const nombreIt = it.nombre + (it.variedades.length ? ` (${it.variedades.join(", ")})` : "");
      const cantidad = it.cantidad;
      // Lo que se cuenta (plantines, elaborados) lleva la cantidad a la
      // derecha del nombre: un renglón por producto.
      const alLado = !c.enKg;
      letra(400, 28);
      const linCant = alLado ? [] : partir(cantidad, interior - 40);
      const extra = [it.faltan ? cuandoItem(it) : "", it.viejo ? `relevado el ${fechaCorta(it.relevado)}` : ""]
        .filter(Boolean).join(" · ");
      letra(400, 24);
      const linObs = it.obs.flatMap((o) => partir(o, interior - 40));
      const alto = 24 + 40 + linCant.length * 36 + (extra ? 34 : 0) + linObs.length * 32 + (alLado ? 12 : 20);
      piezas.push({ tipo: "item", it, nombreIt, linCant, alLado, extra, linObs, y, alto, par: i % 2 });
      y += alto;
    });
  });
  y += 40;
  piezas.push({ tipo: "pie", y }); y += 50 + margen;

  const escala = 2;
  lienzo.width = ancho * escala;
  lienzo.height = y * escala;
  ctx.scale(escala, escala);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = C.fondo;
  ctx.fillRect(0, 0, ancho, y);

  const redondeado = (x, yy, w, h, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, yy, w, h, r) : ctx.rect(x, yy, w, h);
    ctx.fill();
  };

  piezas.forEach((p) => {
    if (p.tipo === "cabecera") {
      redondeado(margen, p.y, interior, 180, 28, C.verde);
      ctx.fillStyle = C.sobrePrim;
      letra(600, 30);
      ctx.fillText("STOCK", margen + 40, p.y + 58);
      letra(800, 62);
      ctx.fillText(partir(nombre, interior - 80)[0], margen + 40, p.y + 124);
      letra(400, 28);
      ctx.fillText(`${fecha === hoy() ? "Hoy" : "Al"} ${fechaCorta(fecha)}${
        ultimoDia && ultimoDia !== fecha ? ` · relevado el ${fechaCorta(ultimoDia)}` : ""}`, margen + 40, p.y + 162);
    } else if (p.tipo === "categoria") {
      const col = colorCat(p.c);
      redondeado(margen, p.y, interior, 64, 18, col.fondo);
      ctx.fillStyle = col.tx;
      letra(800, 32);
      ctx.fillText(p.c.nombre.toUpperCase(), margen + 28, p.y + 43);
      letra(600, 28);
      const tot = p.c.total;
      ctx.fillText(tot, margen + interior - 28 - ctx.measureText(tot).width, p.y + 43);
    } else if (p.tipo === "item") {
      if (p.par) redondeado(margen, p.y + 6, interior, p.alto - 6, 14, C.tarjeta);
      let yy = p.y + 24 + 34;
      const x = margen + 28;
      letra(700, 34);
      ctx.fillStyle = C.texto;
      ctx.fillText(p.nombreIt, x, yy);
      if (p.it.apuro === "Urgente") {
        const ancho0 = ctx.measureText(p.nombreIt).width;
        letra(800, 22);
        const w = ctx.measureText("URGENTE").width + 24;
        redondeado(x + ancho0 + 16, yy - 28, w, 34, 17, C.alerta);
        ctx.fillStyle = C.sobrePrim;
        ctx.fillText("URGENTE", x + ancho0 + 28, yy - 4);
      }
      if (p.alLado) {
        letra(700, 32);
        ctx.fillStyle = C.verdeOsc;
        ctx.fillText(p.it.cantidad, margen + interior - 28 - ctx.measureText(p.it.cantidad).width, yy);
      }
      letra(400, 28);
      ctx.fillStyle = C.texto;
      p.linCant.forEach((l) => { yy += 36; ctx.fillText(l, x, yy); });
      if (p.extra) {
        yy += 34;
        letra(600, 24);
        ctx.fillStyle = p.it.faltan ? C.ambarTx : C.tenue;
        ctx.fillText(p.extra, x, yy);
      }
      letra("italic 400", 24);
      ctx.fillStyle = C.tenue;
      p.linObs.forEach((l) => { yy += 32; ctx.fillText(l, x, yy); });
    } else if (p.tipo === "pie") {
      letra(400, 22);
      ctx.fillStyle = C.tenue;
      ctx.fillText("AMA Producción", margen, p.y + 30);
    }
  });

  return new Promise((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("sin imagen"))), "image/png"));
}

// ---- Pedirle el stock al servicio ----
async function traerStock(forzar = false) {
  if (!chacraCodigo() || !tieneAcceso() || !navigator.onLine || !CFG?.stock) return;
  const fecha = fechaStock(), desde = desdeStock();
  const marca = `stock:${fecha}:${desde}`;
  if (!forzar && Date.now() - (pedidoReciente[marca] || 0) < 20000) return;
  pedidoReciente[marca] = Date.now();
  // La hora de ANTES de pedir: lo que se envíe mientras tanto puede no venir
  // en la respuesta, y tiene que seguir sumándose encima (ver stockAl).
  const leido = ahora();
  try {
    const d = await (await fetch(`${urlServicio()}?${conCredenciales(
      `stock=1&fecha=${fecha}&desde=${desde}`)}`)).json();
    if (!d.ok || !Array.isArray(d.vigente)) return;
    // Si mientras tanto se pidió otra fecha, esta respuesta ya no sirve.
    if (d.fecha !== fechaStock()) return;
    const antes = leer(LS.stock, null);
    const nuevo = { chacra: chacraCodigo(), fecha: d.fecha, desde: d.desde, vigente: d.vigente,
                    agotados: d.agotados || [], registros: d.registros || [], leido };
    const igual = antes && antes.chacra === nuevo.chacra
      && JSON.stringify([antes.fecha, antes.desde, antes.vigente, antes.agotados || [], antes.registros])
      === JSON.stringify([nuevo.fecha, nuevo.desde, nuevo.vigente, nuevo.agotados, nuevo.registros]);
    escribir(LS.stock, nuevo);
    if (!igual && vistaActual === "stock") redibujarConDatos("stock");
  } catch { /* sin señal: queda lo último que se bajó */ }
}

// ---- El formulario ----
function prepararStock() {
  prepararResumenStock();
  engancharAgotados();
  engancharModoStock();
  engancharModoCargaStock();
  prepararStockMasa();
  const f = $("#form-stock");
  if (!f) return;
  enlazarBuscadores(f);

  const calculo = $("#calculo-stock");
  const sugerencia = $("#sugerencia-stock");
  // El buscador se rehace al cambiar el tipo: siempre el que está ahora.
  const textoCultivo = () => f.querySelector('[data-buscador="cultivo"] .buscador-texto');
  let cultivoSugerido = "";
  let tipoDeLaLista = f.tipo.value;       // lo que puso la app sola: se puede cambiar solo
  // El formato y el peso que puso la app (los de la última vez) cambian con el
  // producto; lo que escribió la persona no se toca.
  let recordado = null;                   // { clave, dato, puso: { formato, peso } }

  // Lo que se lee depende del tipo: lo que el tipo no pregunta no viaja.
  const va = (tipos) => tipos.split("|").includes(f.tipo.value);
  // Por querySelector: «tamano» son tres botones y f.elements daría una lista.
  const visible = (nombre) => { const el = f.querySelector(`[name="${nombre}"]`); return !!el && !el.closest("[hidden]"); };
  const leerForm = () => {
    const tipo = f.tipo.value;
    const cultivo = f.cultivo.value.trim() || textoCultivo().value.trim();
    // Lo elaborado pesa lo que dice su presentación (360 g → 0,36 kg).
    const p = tipo === "Elaborado" ? productoPorNombre(cultivo) : null;
    const pesoElab = p ? (Number(p.kg) || kgDePresentacion(p.presentacion)) : "";
    return {
      fecha: f.fecha.value, tipo,
      sector: tipo === "En campo" ? f.sector.value : "",
      bancal: tipo === "En campo" ? f.bancal.value : "",
      lugar: va(TIPOS_CON_LUGAR) ? f.lugar.value.trim() : tipo === "Plantines" ? LUGAR_PLANTINES : "",
      // Lo escrito y no elegido también vale (un producto nuevo): el buscador
      // lo toma recién un momento después de salir del campo.
      cultivo, variedad: visible("variedad") ? f.variedad.value.trim() : "",
      marca: visible("marca") ? f.marca.value.trim() : "",
      tamano: visible("tamano") ? (f.querySelector('[name="tamano"]:checked')?.value || "") : "",
      formato: f.formato.value,
      cantidad: f.cantidad.value.trim() === "" ? "" : aNumero(f.cantidad.value),
      peso_unidad: tipo === "Elaborado" ? (f.formato.value === "frasco" || f.formato.value === "unidad" ? pesoElab || "" : "")
        : va(TIPOS_CON_PESO) && f.formato.value !== "kg" && f.peso_unidad.value.trim() !== "" ? aNumero(f.peso_unidad.value) : "",
      dias: tipo === "Elaborado" ? 0 : f.dias.value,
      observaciones: f.observaciones.value.trim(), operador: f.operador.value,
      apuro: f.querySelector('[name="apuro"]:checked')?.value || "",
    };
  };

  const ponerCultivo = (nombre) => {
    textoCultivo().value = nombre;
    f.cultivo.value = nombre;
    cultivoSugerido = nombre;
  };

  // Al elegir un bancal: qué tiene según el plan, y qué se relevó la última vez.
  const mirarLugar = () => {
    const d = leerForm();
    const partes = [];
    if (d.tipo === "En campo") {
      const gens = cultivosEnBancal(d.sector, d.bancal, d.fecha || hoy());
      if (gens.length) {
        partes.push(`En el plan: ${gens.map((g) => `${esc(g.cultivo)} G${g.generacion || 1}${
          g.sembrada ? "" : " (sin sembrar)"}`).join(", ")}.`);
        // Si el cultivo está vacío o lo había puesto la app, va el del plan.
        if (!f.cultivo.value || f.cultivo.value === cultivoSugerido) ponerCultivo(gens[0].cultivo);
      } else if (f.cultivo.value === cultivoSugerido && cultivoSugerido) {
        ponerCultivo("");
      }
    } else if (cultivoSugerido && f.cultivo.value === cultivoSugerido) {
      // Lo que sugirió el plan para un bancal no es lo que hay en la cámara.
      ponerCultivo("");
    }
    completarPresentacion();
    if (recordado?.dato && d.tipo !== "Plantines" && recordado.dato.formato === f.formato.value) {
      const { formato, peso, fecha } = recordado.dato;
      partes.push(`Como la última vez (${fechaCorta(fecha)}): <b>${esc(formato)}${
        peso && d.tipo !== "Elaborado" ? ` de ${String(peso).replace(".", ",")} kg` : ""}</b>. Se puede cambiar.`);
    }
    if (d.tipo === "Elaborado") {
      const p = productoPorNombre(f.cultivo.value.trim() || textoCultivo().value.trim());
      if (p?.presentacion) partes.push(`Presentación: <b>${esc(p.presentacion)}</b>.`);
    }
    const lugar = leerForm();
    if (lugar.cultivo) {
      const antes = stockAl(lugar.fecha || hoy()).lista.find((x) => claveStock(x) === claveStock(lugar));
      if (antes) partes.push(`Último relevamiento: <b>${esc(cantidadStock(antes))}</b>, el ${fechaCorta(antes.fecha)}. Lo que cargues lo reemplaza.`);
    }
    sugerencia.innerHTML = partes.join(" ");
  };

  const actualizar = () => {
    const tipo = f.tipo.value;
    f.querySelectorAll("[data-tipos]").forEach((el) => { el.hidden = !el.dataset.tipos.split("|").includes(tipo); });
    // El peso por unidad, solo si no se cuenta en kg.
    const cajaPeso = $("#caja-peso-stock");
    if (!cajaPeso.hidden && f.formato.value === "kg") cajaPeso.hidden = true;
    const d = leerForm();
    const porKg = d.formato === "kg";
    $("#rotulo-cultivo-stock").textContent = rotuloProductoStock(d.tipo);
    $("#rotulo-dias-stock").textContent = d.tipo === "En campo" ? "Días a cosecha"
      : d.tipo === "Plantines" ? "Listo en (días)" : "Días hasta que esté listo";
    $("#rotulo-cantidad-stock").textContent = d.tipo === "Plantines" ? "¿Cuántos plantines?"
      : d.tipo === "Elaborado" ? `¿Cuántos ${PLURALES[d.formato] || d.formato}?`
      : porKg ? "Kg disponibles" : `Cantidad (${PLURALES[d.formato]})`;
    $("#rotulo-peso-stock").innerHTML = `Peso por ${esc(d.formato)} <small>(kg, opcional)</small>`;

    if (d.cantidad === "" || !(d.cantidad >= 0)) {
      calculo.innerHTML = d.tipo === "Plantines" ? "Cargá cuántos plantines hay."
        : d.tipo === "Elaborado" ? `Cargá cuántos ${esc(PLURALES[d.formato] || d.formato)} hay.`
        : "Cargá cuánto hay. Si se vende por unidad o atado, con el peso de cada uno sale el total en kg.";
      return;
    }
    const c = calcularStock({ ...d, fecha: d.fecha || hoy() });
    const todo = { ...d, ...c };
    calculo.innerHTML = d.cantidad === 0
      ? `Queda marcado que <b>no hay más</b>${d.cultivo ? " " + esc(d.cultivo) : ""} en este lugar.`
      : `<b>${esc(cantidadStock(todo))}</b> · ${esc(cuandoStock(todo, d.fecha || hoy()))}`;
  };

  // Otro tipo, otra lista: los elaborados no son las verduras. Lo escrito se
  // conserva solo si está en la lista nueva.
  const cambiarLista = () => {
    const tipo = f.tipo.value;
    if (tipo === tipoDeLaLista) return;
    const antes = tipoDeLaLista;
    tipoDeLaLista = tipo;
    const actual = f.cultivo.value.trim() || textoCultivo().value.trim();
    const { lista } = opcionesProductoStock(tipo);
    const sigue = lista.find((n) => textoPlano(n) === textoPlano(actual)) || "";
    $("#stock-producto").innerHTML = buscadorProductoStock(tipo, sigue);
    enlazarBuscadores(f);
    if (!sigue) cultivoSugerido = "";
    // Los plantines se cuentan, no se pesan; los elaborados van en frascos.
    // Solo se cambia lo que estaba en el formato de siempre del tipo anterior.
    const previo = f.formato.value;
    const opciones = formatosDeTipo(tipo);
    const nuevo = opciones.includes(previo) && previo !== formatoDeTipo(antes) && previo !== "kg"
      ? previo : formatoDeTipo(tipo);
    f.formato.innerHTML = opciones.map((o) => `<option${o === nuevo ? " selected" : ""}>${o}</option>`).join("");
    f.formato.dataset.tocado = "";
  };

  // Al elegir un producto de la lista: cómo se vende y cuánto pesa, si la
  // hoja de productos lo dice. Solo completa lo que está sin tocar.
  const completarDeProducto = () => {
    const p = productoPorNombre(f.cultivo.value);
    if (!p) return;
    const sinTocar = ["kg", formatoDeTipo(f.tipo.value)].includes(f.formato.value);
    // Solo formatos que ese tipo ofrece: un plantín no pasa a «kg».
    const hay = formatosDeTipo(f.tipo.value);
    if (hay.includes(p.unidad) && sinTocar) f.formato.value = p.unidad;
    else if (p.unidad && p.unidad !== "kg" && f.formato.value === "kg" && hay.includes("unidad")) f.formato.value = "unidad";
    const kg = Number(p.kg) || kgDePresentacion(p.presentacion);
    if (kg && f.formato.value !== "kg" && !f.peso_unidad.value.trim()) f.peso_unidad.value = String(kg).replace(".", ",");
  };

  // Al cambiar el producto (o la variedad): cómo se anotó la última vez y, si
  // nunca se anotó, lo que diga la hoja de productos.
  const completarPresentacion = () => {
    const d = leerForm();
    const clave = [d.tipo, claveArea(d.cultivo), textoPlano(d.variedad)].join("|");
    if (recordado?.clave === clave) return;
    const puso = recordado?.puso || {};
    const dato = d.cultivo ? presentacionRecordada(d.cultivo, d.tipo, d.variedad) : null;
    recordado = { clave, dato, puso: {} };
    const libreFormato = !f.formato.dataset.tocado;
    // El peso del producto anterior no vale para este.
    if (puso.peso && f.peso_unidad.value === puso.peso) f.peso_unidad.value = "";
    if (dato) {
      if (libreFormato) { f.formato.value = dato.formato; recordado.puso.formato = dato.formato; }
    } else {
      if (libreFormato && puso.formato && f.formato.value === puso.formato) f.formato.value = formatoDeTipo(d.tipo);
      const antes = f.peso_unidad.value;
      if (d.cultivo) completarDeProducto();
      if (f.peso_unidad.value !== antes) recordado.puso.peso = f.peso_unidad.value;
      return;
    }
    if (dato.peso && f.formato.value === dato.formato && !f.peso_unidad.value.trim()) {
      f.peso_unidad.value = String(dato.peso).replace(".", ",");
      recordado.puso.peso = f.peso_unidad.value;
    }
  };

  f.addEventListener("change", (e) => {
    if (e.target.name === "tipo") cambiarLista();
    if (e.target.name === "formato") f.formato.dataset.tocado = "1";
    if (e.target === f || ["cultivo", "tipo", "sector", "bancal", "fecha", "lugar", "variedad", "marca", "tamano"].includes(e.target.name)) mirarLugar();
    actualizar();
  });
  // Elegir un cultivo de la lista es elección de la persona: deja de ser sugerido.
  f.addEventListener("input", (e) => {
    if (e.target.classList.contains("buscador-texto")) cultivoSugerido = "";
  });
  f.addEventListener("input", actualizar);
  mirarLugar();
  actualizar();

  f.onsubmit = (e) => {
    e.preventDefault();
    const d = leerForm();
    if (!d.fecha) return aviso("Falta la fecha.", true);
    if (!d.cultivo) return aviso(d.tipo === "En campo" ? "Elegí el cultivo." : "Escribí qué producto es.", true);
    if (d.tipo === "En campo" && !d.sector) return aviso("Elegí el sector.", true);
    if (va(TIPOS_CON_LUGAR) && !d.lugar) return aviso("Escribí dónde está (cámara, depósito…).", true);
    if (d.cantidad === "" || !(d.cantidad >= 0)) return aviso("Cargá cuánto hay (0 si no queda).", true);
    if (d.peso_unidad !== "" && !(d.peso_unidad > 0)) return aviso("El peso por unidad tiene que ser un número.", true);
    const dias = String(d.dias).trim() === "" ? 0 : Number(d.dias);
    if (!Number.isInteger(dias) || dias < 0) return aviso("Los días tienen que ser un número entero (0 si está listo).", true);
    if (d.tipo === "Plantines" && d.formato === "kg"
        && !confirm(`¿${d.cantidad} kg de plantines? Lo normal es contarlos por unidad o por bandeja. Aceptar guarda en kg igual.`)) return;
    // El chutney de 360 g quedó como «5 kg» y eran 5 frascos (22/11).
    if (d.tipo === "Elaborado" && d.formato === "kg"
        && !confirm(`¿${d.cantidad} kg de ${d.cultivo}? Lo elaborado se cuenta por frasco o unidad. Aceptar guarda en kg igual.`)) return;

    if (d.operador && !leer(LS.nombre, "")) escribir(LS.nombre, d.operador);
    const datos = { ...d, ...calcularStock({ ...d, dias }) };
    guardarRegistro("stock", datos, d.cantidad === 0
      ? `${d.cultivo}: marcado sin stock ✓` : `Stock guardado: ${d.cultivo} ✓`);
    stockUltimo = { tipo: d.tipo, sector: d.sector, bancal: d.bancal, lugar: d.lugar,
                    fecha: d.fecha, operador: d.operador, formato: d.formato, tamano: d.tamano };
    render("stock", true);
    const caja = $("#form-stock [data-buscador] .buscador-texto");
    if (caja && d.tipo !== "En campo") caja.focus();
  };
}

function prepararResumenStock() {
  const fecha = $("#stock-fecha"), desde = $("#stock-desde");
  if (!fecha) return;
  const cambiar = () => {
    stockFecha = fecha.value && fecha.value !== hoy() ? fecha.value : "";
    stockDesde = desde.value && desde.value !== fechaStock() ? desde.value : "";
    if (desde.value > fechaStock()) desde.value = fechaStock();
    traerStock(true);
    redibujarConDatos("stock");
  };
  fecha.onchange = cambiar;
  desde.onchange = cambiar;
  document.querySelectorAll("[data-stock-descargar]").forEach((b) => {
    b.onclick = (e) => { e.preventDefault(); descargarStock(b.dataset.stockDescargar); };
  });
  document.querySelectorAll("[data-stock-compartir]").forEach((b) => {
    b.onclick = () => compartirStock(b.dataset.stockCompartir);
  });
}

// "Agotado" en una línea de lo disponible: se terminó. Es un relevamiento más, con
// cantidad cero, del mismo cultivo en el mismo lugar.
/* «Por semana» / «Por lugar». Se redibuja la tarjeta a mano (15/11): con
   redibujarConDatos no cambiaba nada, porque el botón recién tocado queda con
   el foco DENTRO de la parte, y una parte con el foco adentro (o donde se
   escribió algo) no se reemplaza. Mismo arreglo que los cierres. */
function engancharModoStock() {
  document.querySelectorAll("[data-modo-stock]").forEach((b) => {
    b.onclick = () => {
      modoStock = b.dataset.modoStock;
      const viva = document.querySelector('#vista [data-parte="stock-disponible"]');
      if (!viva) { render("stock", true); return; }
      const t = document.createElement("template");
      t.innerHTML = parte("stock-disponible", tarjetaDisponible());
      const nueva = t.content.firstElementChild;
      viva.replaceWith(nueva);
      htmlDePartes.set("stock-disponible", nueva.outerHTML);
      partesTocadas.delete("stock-disponible");
      engancharPartes("stock");
    };
  });
}

function engancharAgotados() {
  document.querySelectorAll("[data-stock-agotado]").forEach((b) => {
    b.onclick = () => {
      const d = stockAl(hoy()).lista.find((x) => x.id === b.dataset.stockAgotado);
      if (!d) return;
      if (!confirm(`¿Ya no hay ${d.cultivo} en ${dondeStock(d)}?`)) return;
      guardarRegistro("stock", {
        fecha: hoy(), tipo: d.tipo || "En campo", sector: d.sector || "", bancal: d.bancal || "",
        lugar: d.lugar || "", cultivo: d.cultivo, variedad: d.variedad || "",
        marca: d.marca || "", tamano: d.tamano || "", formato: d.formato || "kg",
        cantidad: 0, peso_unidad: d.peso_unidad, kg: 0, dias: 0, disponible: hoy(),
        observaciones: "Agotado", operador: leer(LS.nombre, ""),
      }, `${d.cultivo}: marcado sin stock ✓`);
      redibujarConDatos("stock");
    };
  });
}
