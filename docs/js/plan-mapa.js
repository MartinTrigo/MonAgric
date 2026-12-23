// js/plan-mapa.js     — AMA Producción
//
// Mapa de cultivos: el lienzo con sectores y generaciones, zoom y
// desplazamiento, arrastrar sectores y ubicar generaciones en bancales.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos. Se partió app.js el 30/09/2026 sin cambiar código.

// ---- Mapa de cultivos ----
// Dónde va cada generación y por cuánto tiempo. Es la otra mitad de la
// planificación: el plan estratégico dice CUÁNDO, el mapa dice DÓNDE, y hasta
// que las dos coinciden no se sabe si el plan entra en el campo que hay.
//
// Un bancal se ocupa desde que la planta va a tierra hasta que termina la
// cosecha. El tiempo en bandeja no cuenta: ese no ocupa bancal.
let genSeleccionada = "";
/* El panel de la derecha del mapa (17/12, idea tomada de Heirloom): la
   lista para asignar, las que faltan ubicar todas juntas, o los indicadores
   de rotación y fertilidad. Imprimir no es panel: es un botón. */
let panelMapa = "asignar";
// Al elegir un caso de los indicadores, el mapa se corre hasta ese bancal.
let centrarMapaEn = null;
// El panel de la derecha plegado, y el mapa a pantalla completa (18/12).
let panelMapaOculto = false;
let mapaCompleto = false;

const bancalesDe = (g) => String(g.bancales || "")
  .split(",").map((x) => parseInt(x, 10)).filter((n) => n > 0);

/* ¿Está en un lugar que existe? (13/11) Tener sector y bancales no alcanza:
   Tica partió «Primavera» (27 bancales) en «Primavera A» y «Primavera B» (12
   cada uno) y 23 generaciones quedaron apuntando a un sector que ya no
   estaba. El mapa no las dibujaba y la lista tampoco las ofrecía, porque
   para la lista "tenían lugar": no había cómo volver a ubicarlas. Ahora una
   generación cuyo sector no existe, o con un bancal que el sector ya no
   tiene, cuenta como sin ubicar, y la lista dice dónde estaba. */
function estaUbicada(g) {
  const bs = bancalesDe(g);
  if (!g.sector || !bs.length) return false;
  const s = sectores().find((x) => claveArea(x.sector) === claveArea(g.sector));
  return !!s && bs.every((b) => b <= (Number(s.bancales) || 0));
}
// Dónde decía estar una generación que quedó sin lugar, para reubicarla.
const ubicacionPerdida = (g) => (g.sector && bancalesDe(g).length && !estaUbicada(g)
  ? `${g.sector} ${bancalesDe(g).join(", ")}` : "");

/* ---- Lo planificado y lo plantado (13/11) ----
   «Plan generaciones» guarda dónde se PLANIFICÓ cada generación: eso es el
   mapa, y sirve para decidir la sucesión de cada bancal. Dónde se PLANTÓ
   sale de los registros (Trasplantes, y Siembras si es directa) y llega del
   servicio en lugar_real. Son dos cosas, como con las fechas:
   - lo plantado es un hecho: se dibuja lleno. Arrastrarlo (20/11) no toca
     el registro: deja verificado dónde está de verdad. Su ✕ borra el
     registro que la puso ahí, si estaba mal cargado;
   - lo planificado se dibuja en contorno cuando la generación terminó en
     otro lado, y queda para comparar.
   Qué bancal está ocupado se calcula con lo plantado si ya fue al campo, y
   con lo planificado si todavía no (lugaresDe). */
const colaReciente = () => {
  const hace10 = Date.now() - 10 * 60000;
  return pendientes.concat(enviados.filter((r) => Date.parse(r.enviado_en || "") > hace10));
};

// Dónde se plantó una generación: [{sector, bancal}], solo lugares que hoy
// existen. Suma lo que este teléfono cargó y el servicio todavía no devolvió.
function lugarReal(g) {
  const out = [], vistos = new Set();
  const poner = (sector, bancal) => {
    const b = Number(bancal) || 0;
    const s = b && sector ? sectores().find((x) => claveArea(x.sector) === claveArea(sector)) : null;
    if (!s || b > (Number(s.bancales) || 0)) return;
    const k = `${claveArea(s.sector)}|${b}`;
    if (!vistos.has(k)) { vistos.add(k); out.push({ sector: s.sector, bancal: b }); }
  };
  (g.lugar_real || []).forEach((l) => (l.bancales || []).forEach((b) => poner(l.sector, b)));
  const k = claveGen(g.cultivo, g.generacion);
  colaReciente().forEach((r) => {
    const d = r.datos || {};
    const esSuyo = (r.tipo === "trasplantes" || (r.tipo === "siembras" && /directa/i.test(d.tipo || "")))
      && claveGen(d.cultivo, d.generacion) === k;
    if (esSuyo) poner(d.sector, d.bancal);
  });
  return out.sort((a, b) => a.sector.localeCompare(b.sector, "es") || a.bancal - b.bancal);
}

// Lo registrado en un lugar que hoy no existe (un sector con el nombre de antes).
const lugarRealPerdido = (g) => (g.lugar_real || [])
  .filter((l) => !sectores().some((x) => claveArea(x.sector) === claveArea(l.sector)))
  .map((l) => `${l.sector} ${(l.bancales || []).join(", ")}`).join(" · ");

// "Primavera A 3, 4 · Verano B 1"
function textoDeLugares(lugares) {
  const porSector = new Map();
  lugares.forEach((l) => porSector.set(l.sector, (porSector.get(l.sector) || []).concat(l.bancal)));
  return [...porSector.entries()].map(([s, bs]) => `${s} ${bs.join(", ")}`).join(" · ");
}

/* Los bancales que una generación ocupa: lo plantado o, si todavía no fue
   al campo, lo planificado. Lo plantado es de la generación entera (cultivo
   y número): si está partida en partes, se le cuenta a la primera y las
   otras no ocupan nada, para no contarlo dos veces. Se calcula una vez por
   lista de generaciones. */
// Una generación con su lugar verificado puesto (o quitado, si viene vacío).
function conLugarVerificado(g, it, fecha) {
  const bs = String(it.bancales || "").split(",").map((b) => parseInt(b, 10)).filter((b) => b > 0);
  const vale = it.sector && bs.length;
  return { ...g, lugar_real: vale ? [{ sector: it.sector, bancales: bs }] : [],
           lugar_verificado: vale ? (fecha || hoy()) : "" };
}

// Cuando se está eligiendo en el mapa dónde está de verdad una generación.
let verificandoLugar = "";

const lugaresMemo = new WeakMap();
function plantadasDe(todas) {
  let m = lugaresMemo.get(todas);
  if (!m) {
    m = new Map();
    const duenia = new Map();
    todas.slice().sort((a, b) => String(a.id).length - String(b.id).length || String(a.id).localeCompare(String(b.id)))
      .forEach((x) => { const k = claveGen(x.cultivo, x.generacion); if (!duenia.has(k)) duenia.set(k, x.id); });
    // Una generación partida (media albahaca con el perejil y media al pie del
    // tomate): si el registro dice que se plantó justo donde una parte estaba
    // planificada, ese bancal es de esa parte y no de la primera (23/12).
    const clave = (l) => `${claveArea(l.sector)}|${l.bancal}`;
    const deOtraParte = new Map();             // generación → bancales que ya tomó otra parte
    const propios = new Map();                 // id de la parte → sus bancales
    todas.forEach((x) => {
      const k = claveGen(x.cultivo, x.generacion);
      if (x.lugar_verificado || duenia.get(k) === x.id || !estaUbicada(x)) return;
      const suyo = new Set(bancalesDe(x).map((b) => clave({ sector: x.sector, bancal: b })));
      const primera = todas.find((y) => y.id === duenia.get(k));
      if (estaUbicada(primera)) bancalesDe(primera).forEach((b) => suyo.delete(clave({ sector: primera.sector, bancal: b })));
      const tomados = deOtraParte.get(k) || new Set();
      const van = lugarReal(x).filter((l) => suyo.has(clave(l)) && !tomados.has(clave(l)));
      if (!van.length) return;
      van.forEach((l) => tomados.add(clave(l)));
      deOtraParte.set(k, tomados);
      propios.set(x.id, van);
    });
    todas.forEach((x) => {
      if (propios.has(x.id)) { m.set(x.id, propios.get(x.id)); return; }
      const tomados = !x.lugar_verificado && deOtraParte.get(claveGen(x.cultivo, x.generacion));
      const real = lugarReal(x).filter((l) => !tomados || !tomados.has(clave(l)));
      if (!real.length) return;
      // Verificado en el campo: cada parte tiene su propio lugar. Si sale de
      // los registros, es de la generación entera y se le cuenta a la primera.
      // Las otras partes NO cuentan como plantadas (14/11): antes quedaban
      // "plantadas" sin ningún bancal, y no se podían arrastrar, sacar ni
      // verificar (el Tomate G1 partido en tres quedó trabado así). Siguen
      // con su plan hasta que alguien diga dónde están, o hasta que el
      // registro caiga en el lugar que tenían planificado (arriba).
      if (x.lugar_verificado || duenia.get(claveGen(x.cultivo, x.generacion)) === x.id) m.set(x.id, real);
    });
    lugaresMemo.set(todas, m);
  }
  return m;
}
function lugaresDe(g, todas) {
  const plantadas = plantadasDe(todas);
  if (plantadas.has(g.id)) return plantadas.get(g.id);
  return estaUbicada(g) ? bancalesDe(g).map((b) => ({ sector: g.sector, bancal: b })) : [];
}

/* Terminada sin haber ido al campo (20/11): no ocupó ningún bancal. El Pak
   choi G1 no germinó, se cerró, y el mapa la dibujaba como un bloquecito
   desde el trasplante previsto hasta el día del cierre, en un bancal que
   nunca tocó. En siembra directa la siembra ES la ida al campo: esa sí
   ocupó. */
const terminadaEnBandeja = (t, g) => !!(t && t.cerrada && !t.directa && !t.real.campo
  && !(g.lugar_real || []).length);

function ocupacionDe(g) {
  const t = tramosDe(g);
  if (!t || terminadaEnBandeja(t, g)) return null;
  return { desde: t.campo, hasta: t.fin };
}

/* ---- Plan contra real: dónde y cuándo (07/12) ----
   En Tica, Tomás contó los bancales de Verano desde la otra punta (su 1 era
   el 12): los trasplantes quedaron anotados en otro bancal que el del plan.
   Martín lo arregló en el mapa verificando cada generación, y pidió ver
   cuánto se cumplió el plan en el lugar, no solo en las fechas.

   lugarContraPlan: por generación (cultivo y número, juntando sus partes),
   lo planificado y lo plantado. «En el lugar del plan» = todo lo plantado
   cae en bancales que el plan le había dado (plantar en menos bancales de
   los planificados sigue estando en su lugar). Solo cuentan las que tienen
   las dos cosas: plan con lugar y lugar plantado. */
function lugarContraPlan(todas) {
  const plantadas = plantadasDe(todas);
  const porGen = new Map();
  todas.forEach((g) => {
    const k = claveGen(g.cultivo, g.generacion);
    const x = porGen.get(k) || { cultivo: g.cultivo, generacion: Number(g.generacion) || 1,
                                 plan: new Map(), plantado: new Map(), verificado: "" };
    if (estaUbicada(g)) bancalesDe(g).forEach((b) => x.plan.set(`${claveArea(g.sector)}|${b}`, { sector: g.sector, bancal: b }));
    (plantadas.get(g.id) || []).forEach((l) => x.plantado.set(`${claveArea(l.sector)}|${l.bancal}`, l));
    if (g.lugar_verificado) x.verificado = g.lugar_verificado;
    porGen.set(k, x);
  });
  return [...porGen.values()]
    .filter((x) => x.plan.size && x.plantado.size)
    .map((x) => {
      const fuera = [...x.plantado.keys()].filter((k) => !x.plan.has(k));
      const orden = (m) => [...m.values()].sort((a, b) => a.sector.localeCompare(b.sector, "es") || a.bancal - b.bancal);
      return { cultivo: x.cultivo, generacion: x.generacion, verificado: x.verificado,
               plan: orden(x.plan), plantado: orden(x.plantado),
               dentro: !fuera.length, enParte: fuera.length < x.plantado.size };
    })
    .sort((a, b) => a.cultivo.localeCompare(b.cultivo, "es") || a.generacion - b.generacion);
}

function lugarDelPlan(todas) {
  const filas = lugarContraPlan(todas);
  const dentro = filas.filter((x) => x.dentro).length;
  return { filas, dentro, fuera: filas.filter((x) => !x.dentro),
           pct: filas.length ? (dentro / filas.length) * 100 : null };
}

/* Cuándo fue al campo contra cuándo lo decía el plan, y cuándo libera el
   bancal contra cuándo lo iba a liberar. La liberación planificada es la
   ida al campo planificada más lo mismo que se le calcula ahora: así la
   diferencia es solo la que trae el atraso. Una generación terminada libera
   el día del cierre y no se compara. */
function fechasContraPlan(g) {
  const t = tramosDe(g);
  if (!t || !t.real.campo || !t.plan.campo) return null;
  const dias = diasEntre(t.plan.campo, t.real.campo);
  const largo = diasEntre(t.campo, t.fin) || 0;
  const finPlan = t.cerrada ? "" : (largo ? sumarDias(t.plan.campo, largo) : t.plan.campo);
  return { campo: t.real.campo, campoPlan: t.plan.campo, dias,
           libera: t.fin, liberaPlan: finPlan, cerrada: t.cerrada || "",
           diasLibera: finPlan ? diasEntre(finPlan, t.fin) : null };
}

// "5 días tarde", "2 días antes", "el día del plan"
function textoDeDias(n) {
  if (n === null || n === undefined) return "";
  if (n === 0) return "el día del plan";
  return `${Math.abs(n)} ${Math.abs(n) === 1 ? "día" : "días"} ${n > 0 ? "tarde" : "antes"}`;
}

/* ---- Antes de guardar un trasplante (07/12) ----
   Qué dice el plan de los bancales elegidos. No prohíbe nada: quien está en
   el campo sabe más que el plan, pero tiene que ser a propósito.
   - un bancal que el plan no le dio a esta generación;
   - todos dados vuelta: el bancal contado desde la otra punta del sector
     (n + 1 - b) es justo el del plan. Es lo que pasó en Verano;
   - un bancal ocupado ese día por otra generación (plantada, o en el plan).
   Devuelve [{ tipo, texto }]. */
function avisosDeLugar(cultivo, generacion, fecha, lugares, todas) {
  const k = claveGen(cultivo, generacion);
  const clave = (l) => `${claveArea(l.sector)}|${Number(l.bancal)}`;
  const plan = (todas || []).filter((g) => claveGen(g.cultivo, g.generacion) === k && estaUbicada(g))
    .flatMap((g) => bancalesDe(g).map((b) => ({ sector: g.sector, bancal: b })));
  const enPlan = new Set(plan.map(clave));
  const elegidos = lugares.filter((l) => l.sector && Number(l.bancal));
  const out = [];
  const fuera = elegidos.filter((l) => !enPlan.has(clave(l)))
    .map((l) => ({ sector: l.sector, bancal: Number(l.bancal) }))
    .sort((a, b) => a.sector.localeCompare(b.sector, "es") || a.bancal - b.bancal);
  if (plan.length && fuera.length) {
    const n = (sector) => Number((sectores().find((x) => claveArea(x.sector) === claveArea(sector)) || {}).bancales) || 0;
    const espejo = fuera.every((l) => n(l.sector) && enPlan.has(`${claveArea(l.sector)}|${n(l.sector) + 1 - Number(l.bancal)}`));
    const textoPlan = textoDeLugares(plan);
    if (espejo) {
      out.push({ tipo: "espejo", texto: `¿Contaste los bancales desde la otra punta? El plan pone ${cultivo} G${generacion} en ${
        textoPlan}, y contando desde el otro lado eso da ${textoDeLugares(fuera)}. El bancal 1 es el que figura primero en el mapa.` });
    } else {
      out.push({ tipo: "plan", texto: `${textoDeLugares(fuera)} no ${fuera.length === 1 ? "es" : "son"} del plan: el plan pone ${
        cultivo} G${generacion} en ${textoPlan}.` });
    }
  }
  if (fecha) {
    const media = (todas || []).some((g) => claveGen(g.cultivo, g.generacion) === k && esMedioBancal(g));
    elegidos.forEach((l) => {
      const otras = (todas || []).filter((g) => {
        if (claveGen(g.cultivo, g.generacion) === k) return false;
        // Medio y medio: comparten el bancal a propósito.
        if (media && esMedioBancal(g)) return false;
        const o = ocupacionDe(g);
        if (!o || !(o.desde <= fecha && fecha < o.hasta)) return false;
        return lugaresDe(g, todas).some((x) => clave(x) === clave(l));
      });
      const plantadas = plantadasDe(todas);
      otras.forEach((g) => out.push({ tipo: "ocupado", texto: `${l.sector} ${l.bancal} ${plantadas.has(g.id)
        ? "tiene plantada" : "está planificado para"} ${g.cultivo} ${nombreGen(g)} hasta el ${fechaCorta(ocupacionDe(g).hasta)}.` }));
    });
  }
  return out;
}

// Los bancales que una generación tomaría si se la pone empezando en `inicio`.
// Se usa tanto para dibujar la vista previa como para guardar.
function bancalesQueOcuparia(g, inicio, cuantosHay) {
  const n = Math.max(1, Math.round(Number(g.camas) || 1));
  const desde = Math.min(inicio, Math.max(1, cuantosHay - n + 1));
  return Array.from({ length: n }, (_, i) => desde + i).filter((b) => b <= cuantosHay);
}

/* ---- Medios bancales (23/12) ----
   Una tanda de medio bancal comparte el bancal con otra: en el campo entran
   las dos. El mapa las dibujaba a bancal entero, una tapando a la otra, y
   Primavera parecía un montón de cuadros encimados. */
const esMedioBancal = (g) => Number(g.camas) > 0 && Number(g.camas) < 1;

/* En qué mitad de la columna va cada tanda que comparte bancal: 0 (izquierda)
   o 1 (derecha). Las de medio bancal, por orden de llegada, en la primera
   mitad que esté libre; si las dos están ocupadas, en la izquierda, y se ve
   que no entra. Una tanda ENTERA que comparte con un medio (la albahaca al pie
   del tomate) se angosta en ese bancal y va en la otra mitad; si no queda
   mitad libre, o choca con otra entera, se dibuja a todo el ancho, encimada,
   que es la señal de que algo no entra. La mitad es solo para dibujar: no
   dice de qué lado se planta.
   Se lee con mitadEn: los medios van por id; los enteros, por id y bancal. */
const claveMitad = (id, sector, bancal) => `${id}|${claveArea(sector)}|${bancal}`;
const mitadEn = (mitades, g, sector, bancal) =>
  mitades.get(g.id) ?? mitades.get(claveMitad(g.id, sector, bancal));
function mitadesDe(todas) {
  const porBancal = new Map();
  todas.forEach((g) => {
    const o = ocupacionDe(g);
    if (!o) return;
    const lugares = lugaresDe(g, todas);
    const media = esMedioBancal(g) && lugares.length === 1;
    lugares.forEach((l) => {
      const k = `${claveArea(l.sector)}|${l.bancal}`;
      if (!porBancal.has(k)) porBancal.set(k, { medios: [], enteros: [] });
      porBancal.get(k)[media ? "medios" : "enteros"]
        .push({ id: g.id, o, clave: claveMitad(g.id, l.sector, l.bancal) });
    });
  });
  const mitades = new Map();
  const orden = (a, b) => a.o.desde.localeCompare(b.o.desde) || String(a.id).localeCompare(String(b.id));
  const aLaVez = (a, b) => a.o.desde < b.o.hasta && b.o.desde < a.o.hasta;
  porBancal.forEach(({ medios, enteros }) => {
    if (!medios.length) return;
    const lados = [[], []];
    const libre = (x) => lados.findIndex((l) => !l.some((y) => aLaVez(x, y)));
    medios.sort(orden).forEach((x) => {
      const m = Math.max(0, libre(x));
      lados[m].push(x);
      mitades.set(x.id, m);
    });
    enteros.sort(orden).filter((x) => medios.some((y) => aLaVez(x, y))
      && !enteros.some((y) => y !== x && aLaVez(x, y))).forEach((x) => {
      const m = libre(x);
      if (m < 0) return;
      lados[m].push(x);
      mitades.set(x.clave, m);
    });
  });
  return mitades;
}

// Los bancales de una tanda en tramos para dibujar: seguidos y a todo el
// ancho van juntos; el que se comparte va aparte, angosto. [{ a, z, m }]
function tramosParaDibujar(g, sector, bancales, mitades) {
  const tramos = [];
  bancales.slice().sort((a, b) => a - b).forEach((b) => {
    const m = mitadEn(mitades, g, sector, b), t = tramos[tramos.length - 1];
    if (t && b <= t.z + 1 && m === undefined && t.m === undefined) t.z = b;
    else tramos.push({ a: b, z: b, m });
  });
  return tramos;
}

// Qué generaciones chocarían con esta si se la pusiera en esos bancales: las
// que coinciden, salvo que sean dos medios bancales, que entran juntos. Tres
// medios a la vez ya no entran.
function chocanCon(g, sector, bancales, todas) {
  const juntas = coincidenCon(g, sector, bancales, todas);
  if (!esMedioBancal(g)) return juntas;
  const enBancal = (x, b) => lugaresDe(x, todas)
    .some((l) => claveArea(l.sector) === claveArea(sector) && l.bancal === b);
  const aLaVez = (x, y) => {
    const ox = ocupacionDe(x), oy = ocupacionDe(y);
    return ox.desde <= oy.hasta && oy.desde <= ox.hasta;
  };
  return juntas.filter((x) => !esMedioBancal(x) || bancales.some((b) => enBancal(x, b)
    && juntas.some((y) => y.id !== x.id && esMedioBancal(y) && enBancal(y, b) && aLaVez(x, y))));
}

// Las que comparten algún bancal en las mismas fechas, entren juntas o no.
function coincidenCon(g, sector, bancales, todas) {
  const o = ocupacionDe(g);
  if (!o) return [];
  const set = new Set(bancales);
  return todas.filter((x) => {
    if (x.id === g.id) return false;
    if (!lugaresDe(x, todas).some((l) => claveArea(l.sector) === claveArea(sector) && set.has(l.bancal))) return false;
    const ox = ocupacionDe(x);
    return ox && ox.desde <= o.hasta && o.desde <= ox.hasta;
  });
}

// Medidas del lienzo, en píxeles a zoom 100 %. Un bancal es una columna y un
// mes una fila; el tiempo va hacia abajo, como en la planilla de Heirloom.
const LZ = { bancal: 22, mes: 36, cab: 50, meses: 34, borde: 8, paso: 25, hueco: 50 };

// Dónde está mirando el mapa: desplazamiento y zoom. Vive fuera del render para
// que no se pierda al redibujar después de ubicar algo. null = todavía no se
// acomodó: la primera vez se ajusta para que entre todo el campo.
let vistaMapa = null;

// La temporada en píxeles: de julio a junio, un día mide lo mismo siempre.
function escalaTemporada() {
  const d0 = inicioDeTemporada();
  const d1 = new Date(d0); d1.setFullYear(d1.getFullYear() + 1);
  const ini = Math.floor(d0.getTime() / 86400000);
  const dias = Math.max(1, Math.floor(d1.getTime() / 86400000) - ini);
  const alto = 12 * LZ.mes;
  return { d0, d1, ini, dias, alto, y: (iso) => ((diaDe(iso) - ini) * alto) / dias };
}

/* Dónde va cada sector en el lienzo.
   La posición se guarda en las columnas "fila" y "columna" del sector, en
   pasos de 25 px: columna = x / 25 + 1 y fila = y / 25 + 1. El +1 mantiene el
   0 como "nunca se acomodó", que es lo que tienen todos los sectores cargados
   antes (se revisaron las seis chacras el 28/09: ninguno había usado la
   disposición en filas y columnas que había antes). Así no hizo falta tocar el
   servidor ni la planilla. Los que nunca se movieron van en fila, debajo de los
   que sí. */
function bloquesDelMapa() {
  const alto = escalaTemporada().alto;
  const lista = sectores().map((s) => {
    const n = Number(s.bancales) || 0;
    return {
      sector: s.sector, n,
      w: LZ.meses + n * LZ.bancal + 2 * LZ.borde,
      h: LZ.cab + alto + LZ.borde,
      x: Number(s.columna) > 0 ? (Number(s.columna) - 1) * LZ.paso : null,
      y: Number(s.fila) > 0 ? (Number(s.fila) - 1) * LZ.paso : null,
    };
  });
  const puestos = lista.filter((b) => b.x !== null && b.y !== null);
  // En filas de hasta ~2000 px: todos en una sola fila, "Ajustar" los dejaba
  // en un 25 % ilegible con media ventana vacía abajo.
  const ANCHO_FILA = 2000;
  let x = 0, altoFila = 0;
  let y = puestos.length ? Math.max(...puestos.map((b) => b.y + b.h)) + LZ.hueco : 0;
  lista.forEach((b) => {
    if (b.x !== null && b.y !== null) return;
    if (x > 0 && x + b.w > ANCHO_FILA) { x = 0; y += altoFila + LZ.hueco; altoFila = 0; }
    b.x = x; b.y = y;
    x += b.w + LZ.hueco;
    altoFila = Math.max(altoFila, b.h);
  });
  return lista;
}

// Los bancales de un sector que están libres en las fechas de una generación.
// Es la franja verde que aparece al arrastrarla: se ve el hueco antes de soltar.
function bancalesLibres(g, sector, n, todas) {
  const libres = [];
  for (let b = 1; b <= n; b++) {
    if (!chocanCon(g, sector, [b], todas).length) libres.push(b);
  }
  return libres;
}

// La franja de bancales libres, en tramos seguidos para no dibujar veinticinco
// cajitas sueltas.
function franjaLibre(g, sector, n, todas, e) {
  const o = ocupacionDe(g);
  if (!o) return "";
  const top = Math.max(0, e.y(o.desde));
  const alto = Math.min(e.alto, e.y(o.hasta)) - top;
  if (alto <= 0) return "";
  const libres = bancalesLibres(g, sector, n, todas);
  const tramos = [];
  libres.forEach((b) => {
    const t = tramos[tramos.length - 1];
    if (t && t[1] === b - 1) t[1] = b; else tramos.push([b, b]);
  });
  return tramos.map(([a, z]) => `<i class="lz-libre" style="left:${(a - 1) * LZ.bancal}px;
    width:${(z - a + 1) * LZ.bancal}px;top:${top}px;height:${alto}px"></i>`).join("");
}

/* Lo que pasó contra lo planificado, en una línea, para la generación
   elegida en el mapa (07/12): cuándo fue al campo, si quedó en el lugar del
   plan y cuándo libera el bancal. */
function comparacionDeLaElegida(sel, todas) {
  const f = fechasContraPlan(sel);
  const k = claveGen(sel.cultivo, sel.generacion);
  const l = lugarContraPlan(todas).find((x) => claveGen(x.cultivo, x.generacion) === k);
  const partes = [];
  if (f) {
    partes.push(`fue al campo el ${fechaCorta(f.campo)}, <b>${textoDeDias(f.dias)}</b>${
      f.dias ? ` (plan: ${fechaCorta(f.campoPlan)})` : ""}`);
  }
  if (l) partes.push(l.dentro ? "en el lugar del plan" : l.enParte ? "<b>en parte en otro lugar</b>" : "<b>en otro lugar que el plan</b>");
  if (f && f.cerrada) partes.push(`terminada el ${fechaCorta(f.cerrada)}`);
  else if (f && f.liberaPlan) {
    partes.push(`libera el bancal el ${fechaCorta(f.libera)}${f.diasLibera
      ? ` (plan: ${fechaCorta(f.liberaPlan)}, ${textoDeDias(f.diasLibera).replace("tarde", "después")})` : ""}`);
  }
  return partes.length ? `<span class="lz-comparacion">${partes.join(" · ")}</span>` : "";
}

/* ---- Indicadores del mapa: rotación y fertilidad (17/12) ----
   Idea de Heirloom. Se mira cada bancal en orden de fechas y se compara cada
   cultivo con el que viene después en ese mismo bancal:
   - Rotación: ¿es de la misma familia botánica? (repetir familia en el mismo
     lugar junta sus plagas y enfermedades y gasta lo mismo del suelo).
   - Fertilidad: ¿son los dos muy exigentes? (dos tomates o un zapallo
     después de un repollo vacían el bancal).
   La familia y la exigencia salen de fichas.json. Solo se ve esta
   temporada: la anterior no está en el teléfono.
   «Viene después» = arranca cuando el otro termina, con TOLERANCIA días de
   margen: dos cultivos que conviven en el bancal (asociados) no son una
   sucesión. */
const TOLERANCIA_SUCESION = 14;
const EXIGENCIAS = {
  alta: "muy exigente", media: "exigencia media", baja: "poco exigente",
  mejora: "mejora el suelo",
};

function datosDeCultivo(cultivo) {
  const fichas = FICHAS?.fichas || {};
  const k = claveArea(cultivo);
  const clave = Object.keys(fichas).find((c) => claveArea(c) === k);
  const f = clave ? fichas[clave] : null;
  return { familia: f?.familia || "", exigencia: f?.exigencia || "" };
}

function indicadoresDelMapa(todas) {
  // Cada bancal con lo que pasa por él, en orden de fechas.
  const porBancal = new Map();
  const evaluadas = new Map();          // id → generación (con lugar y fechas)
  todas.forEach((g) => {
    const o = ocupacionDe(g);
    if (!o) return;
    const lugares = lugaresDe(g, todas);
    if (!lugares.length) return;
    evaluadas.set(g.id, g);
    lugares.forEach((l) => {
      const k = `${claveArea(l.sector)}|${l.bancal}`;
      if (!porBancal.has(k)) porBancal.set(k, []);
      porBancal.get(k).push({ g, o, sector: l.sector, bancal: l.bancal });
    });
  });

  // Los pares «antes → después» de cada bancal. Un par que se repite en
  // varios bancales (un brócoli de tres bancales) se cuenta una vez, con
  // todos sus bancales.
  const pares = new Map();
  porBancal.forEach((lista) => {
    lista.sort((a, b) => a.o.desde.localeCompare(b.o.desde));
    lista.forEach((a) => {
      const limite = sumarDias(a.o.hasta, -TOLERANCIA_SUCESION);
      const sig = lista.find((b) => b !== a && b.o.desde >= limite && b.o.desde > a.o.desde
        && claveGen(b.g.cultivo, b.g.generacion) !== claveGen(a.g.cultivo, a.g.generacion));
      if (!sig) return;
      const k = `${a.g.id}>${sig.g.id}`;
      if (!pares.has(k)) pares.set(k, { antes: a.g, despues: sig.g, sector: a.sector, bancales: [] });
      pares.get(k).bancales.push(a.bancal);
    });
  });

  const rotacion = [], fertilidad = [];
  pares.forEach((p) => {
    p.bancales.sort((x, y) => x - y);
    const da = datosDeCultivo(p.antes.cultivo), dd = datosDeCultivo(p.despues.cultivo);
    // «Varias» (Mix de hojas) no es una familia: no se puede juzgar.
    if (da.familia && da.familia === dd.familia && da.familia !== "Varias") {
      rotacion.push({ ...p, familia: da.familia });
    }
    if (da.exigencia === "alta" && dd.exigencia === "alta") fertilidad.push(p);
  });
  const orden = (a, b) => a.sector.localeCompare(b.sector, "es") || a.bancales[0] - b.bancales[0];
  rotacion.sort(orden);
  fertilidad.sort(orden);

  // El puntaje: de las generaciones con lugar, cuántas no llegan a un bancal
  // con problema (la que llega después es la que está mal ubicada).
  const puntaje = (casos) => {
    const malas = new Set(casos.map((c) => c.despues.id));
    const total = evaluadas.size;
    return { total, bien: total - malas.size, pct: total ? Math.round(100 * (total - malas.size) / total) : 100 };
  };
  const sinDatos = [...new Set([...evaluadas.values()].map((g) => g.cultivo))]
    .filter((c) => !datosDeCultivo(c).familia);
  return {
    rotacion, fertilidad, sinDatos,
    puntRotacion: puntaje(rotacion), puntFertilidad: puntaje(fertilidad),
  };
}

// El panel de indicadores. Sin fichas todavía, las pide y espera.
function panelIndicadores(todas) {
  if (!FICHAS) {
    traerFichasTexto();
    return `<p class="nota">Cargando las familias de los cultivos…</p>`;
  }
  const ind = indicadoresDelMapa(todas);
  const caso = (c, extra) => `<div class="registro elegible ind-caso" role="button" tabindex="0"
       data-ir-caso="${esc(c.despues.id)}" data-sector="${esc(c.sector)}" data-bancal="${c.bancales[0]}"
       title="Verla en el mapa">
      <div>
        <div class="detalle">${esc(c.sector)} · bancal ${c.bancales.join(", ")}</div>
        <div class="cuando">${esc(c.antes.cultivo)} ${nombreGen(c.antes)} → <b>${
          esc(c.despues.cultivo)} ${nombreGen(c.despues)}</b>${extra ? ` · ${extra}` : ""}</div>
      </div>
    </div>`;
  const bloque = (titulo, icono, p, casos, extra, queSignifica) => `
    <section class="ind-bloque">
      <h4><span class="ind-ico">${icono}</span>${titulo}
        <span class="ind-pct${p.pct === 100 ? " bien" : p.pct >= 80 ? "" : " mal"}">${p.pct}%</span></h4>
      <div class="ind-barra"><i style="width:${p.pct}%"></i></div>
      <p class="ind-cuenta">${p.bien} de ${p.total} generaciones con lugar, sin problema</p>
      <details class="ind-que" data-recordar="ind:${titulo}"${estaDesplegado("ind:" + titulo) ? " open" : ""}>
        <summary>¿Qué significa?</summary><p>${queSignifica}</p>
      </details>
      ${casos.length ? casos.map((c) => caso(c, extra(c))).join("")
        : `<p class="nota">Ningún bancal con este problema.</p>`}
    </section>`;

  // La tabla de exigencias, para revisarla: es una clasificación general.
  const porExigencia = {};
  Object.entries(FICHAS.fichas || {}).forEach(([c, f]) => {
    const k = f.exigencia || "sin dato";
    (porExigencia[k] = porExigencia[k] || []).push(c);
  });

  return `
    <p class="nota">Cada bancal se mira en orden de fechas: cada cultivo contra el que
    viene después en ese mismo lugar. Solo esta temporada.</p>
    ${bloque("Rotación de familias", "♻", ind.puntRotacion, ind.rotacion,
      (c) => esc(c.familia),
      "Avisa cuando en un bancal un cultivo viene después de otro de la misma familia " +
      "botánica (por ejemplo, morrón después de tomate: las dos son solanáceas). " +
      "Repetir familia en el mismo lugar junta sus plagas y enfermedades y gasta lo mismo del suelo.")}
    ${bloque("Equilibrio de fertilidad", "⚖", ind.puntFertilidad, ind.fertilidad,
      () => "dos muy exigentes seguidos",
      "Avisa cuando en un bancal van seguidos dos cultivos muy exigentes (por ejemplo, " +
      "zapallo después de repollo). Conviene que después de uno exigente venga uno poco " +
      "exigente, o uno que mejora el suelo como las habas.")}
    ${ind.sinDatos.length ? `<p class="nota">Sin familia cargada (no se evalúan):
      ${ind.sinDatos.map(esc).join(", ")}.</p>` : ""}
    <details class="ind-que" data-recordar="ind:tabla"${estaDesplegado("ind:tabla") ? " open" : ""}>
      <summary>Cómo se clasificó cada cultivo</summary>
      ${["alta", "media", "baja", "mejora", "sin dato"].filter((k) => porExigencia[k]).map((k) =>
        `<p><b>${esc(EXIGENCIAS[k] || k)}:</b> ${porExigencia[k].sort((a, b) => a.localeCompare(b, "es"))
          .map((c) => `${esc(c)} <span class="ind-familia">(${esc(FICHAS.fichas[c].familia || "?")})</span>`).join(", ")}</p>`).join("")}
    </details>`;
}

/* Imprimir el mapa (17/12): solo el campo, entero, en una hoja apaisada. Se
   achica el lienzo para que entre, se imprime y vuelve a como estaba. */
function imprimirMapa() {
  const vista = $("#lz-vista"), lienzo = $("#lz-lienzo");
  const bloques = bloquesDelMapa();
  if (!vista || !lienzo || !bloques.length) return;
  const minX = Math.min(...bloques.map((b) => b.x)), minY = Math.min(...bloques.map((b) => b.y));
  const maxX = Math.max(...bloques.map((b) => b.x + b.w)), maxY = Math.max(...bloques.map((b) => b.y + b.h));
  // Una hoja A4 apaisada, con márgenes, son unos 1050 × 640 px de pantalla.
  const s = Math.min(1050 / (maxX - minX), 640 / (maxY - minY), 1.5);
  const antes = { transform: lienzo.style.transform, alto: vista.style.height };
  lienzo.style.transform = `translate(${-minX * s}px, ${-minY * s}px) scale(${s})`;
  vista.style.height = `${Math.ceil((maxY - minY) * s) + 4}px`;
  document.body.classList.add("imprimiendo-mapa");
  // La hoja apaisada solo para esto: un @page fijo en el CSS valdría para
  // cualquier otra cosa que se imprima.
  const hoja = document.createElement("style");
  hoja.textContent = "@page { size: A4 landscape; margin: 10mm; }";
  document.head.appendChild(hoja);
  const volver = () => {
    hoja.remove();
    document.body.classList.remove("imprimiendo-mapa");
    lienzo.style.transform = antes.transform;
    vista.style.height = antes.alto;
    window.removeEventListener("afterprint", volver);
  };
  window.addEventListener("afterprint", volver);
  window.print();
}

/* Pantalla completa (18/12). La tarjeta del mapa tapa toda la ventana (con
   CSS, así sobrevive a cada redibujo) y además se le pide al navegador su
   pantalla completa, que esconde las barras. Si el navegador no deja, queda
   igual la ventana entera. Esc sale de las dos. */
function ponerMapaCompleto(si) {
  mapaCompleto = si;
  vistaMapa = null;
  try {
    if (si && !document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    if (!si && document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  } catch { /* sin pantalla completa del navegador: alcanza con la ventana */ }
  render("plan", true);
}
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && mapaCompleto) ponerMapaCompleto(false);
});
document.addEventListener("keydown", (k) => {
  if (k.key === "Escape" && mapaCompleto && !document.fullscreenElement) ponerMapaCompleto(false);
});

function mapaDeCultivos() {
  const todas = (leer(LS.generaciones, []) || []);
  const plantadas = plantadasDe(todas);
  // Con lugar en el plan (se dibujan), y sin lugar de ningún tipo (a ubicar).
  const asignadas = todas.filter(estaUbicada);
  const sueltas = todas.filter((g) => !estaUbicada(g) && !plantadas.has(g.id));
  const sel = todas.find((g) => g.id === genSeleccionada);
  const e = escalaTemporada();
  const bloques = bloquesDelMapa();

  if (!bloques.length) {
    return `<div class="tarjeta">
      <h2>Mapa de cultivos</h2>
      ${barraDePlan("mapa")}
      <p class="nota">Todavía no hay sectores. Cargalos en Configuración y
      aparecen acá para ubicar las generaciones.</p>
    </div>`;
  }

  // Los meses del eje vertical, con su línea.
  const meses = [];
  const cur = new Date(e.d0);
  while (cur < e.d1) {
    const sig = new Date(cur); sig.setMonth(sig.getMonth() + 1);
    const top = e.y(isoDe(cur));
    meses.push({ nombre: MESES_CORTOS[cur.getMonth()], top, alto: e.y(isoDe(sig)) - top });
    cur.setMonth(cur.getMonth() + 1);
  }
  const hoyY = e.y(hoy());
  const mitades = mitadesDe(todas);
  // Dónde empieza y cuánto mide una tanda en su columna, en píxeles.
  const columna = (m, desdeB, ancho) => {
    const x = (desdeB - 1) * LZ.bancal;
    return m === undefined ? `left:${x}px;width:${ancho - 1}px`
      : `left:${x + (m * LZ.bancal) / 2}px;width:${LZ.bancal / 2 - 1}px`;
  };

  // Lo plantado: un bloque lleno por cada tramo de bancales seguidos.
  const plantadaEn = (g, sector) => {
    const o = ocupacionDe(g);
    if (!o) return "";
    const top = Math.max(0, e.y(o.desde));
    const fin = Math.min(e.alto, e.y(o.hasta));
    if (fin <= top) return "";
    const bs = (plantadas.get(g.id) || []).filter((l) => claveArea(l.sector) === claveArea(sector))
      .map((l) => l.bancal);
    return tramosParaDibujar(g, sector, bs, mitades).map(({ a, z, m }) => {
      const ancho = (z - a + 1) * LZ.bancal;
      const acostado = ancho >= 2 * LZ.bancal;
      return `<div class="lz-puesta sembrada real${m !== undefined ? " media" : ""}${g.lugar_verificado ? "" : " sin-verificar"}${acostado ? " acostada" : ""}${
        g.id === genSeleccionada ? " elegida" : ""}" data-real="${esc(g.id)}"
        style="${columna(m, a, ancho)};top:${top}px;
               height:${fin - top}px;background:${colorEtapa(g.cultivo, "cosecha")}"
        title="${esc(g.cultivo)} ${nombreGen(g)} · plantada en ${mitades.has(g.id) ? "medio " : ""}bancal ${a === z ? a : `${a} a ${z}`} · ${
          fechaCorta(o.desde)} a ${fechaCorta(o.hasta)} · ${g.lugar_verificado
            ? "verificado en el campo" : "según el registro, sin verificar"}">
        <span>${esc(g.cultivo)} ${nombreGen(g)}${acostado
          ? `<small>${fechaCorta(o.desde)} – ${fechaCorta(o.hasta)}</small>` : ""}</span>
      </div>`;
    }).join("");
  };
  // ¿Lo planificado coincide con lo plantado? Entonces no hace falta contorno.
  const planCumplido = (g) => {
    const real = plantadas.get(g.id) || [];
    return bancalesDe(g).every((b) => real.some((l) => claveArea(l.sector) === claveArea(g.sector) && l.bancal === b));
  };

  // Los contornos de «se había planificado acá» se pueden esconder (21/12):
  // molestan al leer el mapa, pero borrar el lugar del plan para sacarlos
  // deja a la generación afuera del reloj «Lugar del plan». Queda guardado en
  // este teléfono; no cambia ningún dato.
  const sinFantasmas = !!leer(LS.sinFantasmas, false);
  const hayFantasmas = asignadas.some((g) => plantadas.has(g.id) && !planCumplido(g) && ocupacionDe(g));

  const puesta = (g) => {
    const o = ocupacionDe(g);
    if (!o) return "";
    // Ya está en el campo: lo planificado queda en contorno, solo si fue a
    // parar a otro lado. No se arrastra: es lo que se había decidido.
    // Solo si ESTA parte tiene lugar plantado: una parte sin lugar propio se
    // dibuja con su plan y se puede mover.
    const fantasma = plantadas.has(g.id);
    if (fantasma && (sinFantasmas || planCumplido(g))) return "";
    const bs = bancalesDe(g);
    const desdeB = Math.min(...bs), hastaB = Math.max(...bs);
    const top = Math.max(0, e.y(o.desde));
    const fin = Math.min(e.alto, e.y(o.hasta));
    if (fin <= top) return "";
    const sembrada = ("sembrada" in g) ? g.sembrada : g.estado === "Sembrado";
    const ancho = (hastaB - desdeB + 1) * LZ.bancal;
    // Con dos bancales o más entra el nombre acostado; con uno, va parado.
    const acostado = ancho >= 2 * LZ.bancal;
    if (fantasma) {
      return `<div class="lz-puesta fantasma${acostado ? " acostada" : ""}"
        style="left:${(desdeB - 1) * LZ.bancal}px;width:${ancho - 1}px;top:${top}px;height:${fin - top}px"
        title="${esc(g.cultivo)} ${nombreGen(g)}: se había planificado acá (bancal ${bs.join(", ")}) y se plantó en ${
          esc(textoDeLugares(lugarReal(g)))}">
        <span>${esc(g.cultivo)} ${nombreGen(g)}</span>
      </div>`;
    }
    // Lo planificado que todavía no fue al campo va tenue (07/12): lleno
    // queda solo lo plantado, que es lo que pasó. Con un bancal compartido se
    // parte en tramos; si no, va de una punta a la otra como siempre.
    const partes = tramosParaDibujar(g, g.sector, bs, mitades);
    const tramos = partes.some((t) => t.m !== undefined) ? partes : [{ a: desdeB, z: hastaB }];
    return tramos.map(({ a, z, m }) => {
      const suAncho = (z - a + 1) * LZ.bancal, echado = suAncho >= 2 * LZ.bancal;
      return `<div class="lz-puesta plan${m !== undefined ? " media" : ""}${sembrada ? " sembrada" : ""}${echado ? " acostada" : ""}${
      g.id === genSeleccionada ? " elegida" : ""}" data-puesta="${esc(g.id)}"
      style="${columna(m, a, suAncho)};top:${top}px;
             height:${fin - top}px;background:${colorEtapa(g.cultivo, sembrada ? "cosecha" : "campo")}"
      title="${esc(g.cultivo)} ${nombreGen(g)} · ${mitades.has(g.id) ? "medio " : ""}bancal ${bs.join(", ")} · ${
        fechaCorta(o.desde)} a ${fechaCorta(o.hasta)} · planificada${sembrada ? ", sembrada en bandeja" : ""}">
      <span>${esc(g.cultivo)} ${nombreGen(g)}${echado
        ? `<small>${fechaCorta(o.desde)} – ${fechaCorta(o.hasta)}</small>` : ""}</span>
    </div>`;
    }).join("");
  };

  const bloque = (b) => {
    const aqui = asignadas.filter((g) => claveArea(g.sector) === claveArea(b.sector));
    const plantadasAqui = todas.filter((g) => (plantadas.get(g.id) || [])
      .some((l) => claveArea(l.sector) === claveArea(b.sector)));
    const cuantas = new Set(aqui.filter((g) => !plantadas.has(g.id)).concat(plantadasAqui).map((g) => g.id)).size;
    return `<div class="lz-bloque" data-bloque="${esc(b.sector)}"
                 style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px">
      <div class="lz-cab" data-agarrar="${esc(b.sector)}" title="Arrastrá para mover el sector">
        <span class="lz-asa">⠿</span><b>${esc(b.sector)}</b>
        <span class="lz-dato">${b.n} bancales · ${cuantas} generaciones</span>
      </div>
      <!-- Los números de bancal arriba: sin ellos hay que contar columnas
           para saber cuál es el 17. -->
      <div class="lz-numeros" style="left:${LZ.borde + LZ.meses}px">
        ${Array.from({ length: b.n }, (_, i) => `<span${
          (i + 1) % 5 === 0 || i === 0 ? ' class="marcado"' : ""}>${i + 1}</span>`).join("")}
      </div>
      <div class="lz-meses" style="left:${LZ.borde}px;top:${LZ.cab}px;height:${e.alto}px">
        ${meses.map((m) => `<span style="top:${m.top}px;height:${m.alto}px">${m.nombre}</span>`).join("")}
      </div>
      <div class="lz-grilla" data-grilla="${esc(b.sector)}" data-n="${b.n}"
           style="left:${LZ.borde + LZ.meses}px;top:${LZ.cab}px;width:${b.n * LZ.bancal}px;
                  height:${e.alto}px;--bancal:${LZ.bancal}px">
        ${meses.slice(1).map((m) => `<i class="lz-linea-mes" style="top:${m.top}px"></i>`).join("")}
        ${sel && !plantadas.has(sel.id) ? franjaLibre(sel, b.sector, b.n, todas, e) : ""}
        ${aqui.map(puesta).join("")}
        ${plantadasAqui.map((g) => plantadaEn(g, b.sector)).join("")}
        ${hoyY >= 0 && hoyY <= e.alto ? `<i class="lz-hoy" style="top:${hoyY}px"></i>` : ""}
        <div class="lz-previa"></div>
      </div>
    </div>`;
  };

  /* La lista tiene TODAS las generaciones, por cultivo (13/11): las que
     faltan ubicar primero y, más claras, las ya ubicadas, con ✎ para moverla
     y ✕ para sacarla del mapa. Antes una generación ubicada desaparecía de
     la lista y solo se la podía tocar en el mapa, si se la encontraba. */
  const porCultivo = new Map();
  sueltas.concat(todas.filter((g) => !sueltas.includes(g))).forEach((g) => {
    if (!porCultivo.has(g.cultivo)) porCultivo.set(g.cultivo, []);
    porCultivo.get(g.cultivo).push(g);
  });
  const faltanDe = (lista) => lista.filter((g) => sueltas.includes(g)).length;
  // En orden alfabético (18/12). Antes iban primero los cultivos a los que
  // les faltaba ubicar algo, y Repollo aparecía «en el medio» sin que se
  // entendiera por qué; para ver lo que falta está la solapa Sin ubicar.
  const cultivosDeLaLista = [...porCultivo.entries()].sort((a, b) => a[0].localeCompare(b[0], "es"));

  /* Un renglón de la lista. Lo ya ubicado o plantado va tenue y con la
     rayita gris; lo que falta, fuerte y con el color del cultivo (17/12). */
  const filaGen = (g, conCultivo = false) => {
    const oc = ocupacionDe(g);
    const plantada = plantadas.has(g.id);
    const real = plantada ? textoDeLugares(lugarReal(g)) : "";
    const ubicada = !plantada && estaUbicada(g);
    const perdida = plantada ? "" : ubicacionPerdida(g);
    const registroViejo = lugarRealPerdido(g);
    return `<div class="registro elegible${plantada ? " plantada" : ""} lz-arrastrable${ubicada || plantada ? " ubicada" : ""}${g.id === genSeleccionada ? " elegida" : ""}"
                 data-elegir="${esc(g.id)}" role="button" tabindex="0"
                 style="--color-gen:${colorEtapa(g.cultivo, "campo")}"
                 title="${plantada ? "Ya está en el campo: tocala para verla en el mapa, o arrastrala a donde está de verdad"
                   : ubicada ? "Ya está en el mapa: arrastrala a otro bancal para moverla"
                   : "Arrastrala a un bancal, o tocala y después tocá el bancal"}">
      <div>
        <div class="detalle">${conCultivo ? `${esc(g.cultivo)} ` : ""}${nombreGen(g, todas)} <span class="gen">${
          Math.max(1, Math.round(Number(g.camas) || 1))} bancal(es)</span></div>
        <div class="cuando">${plantada ? `<b>plantada en ${esc(real)}</b>${
              g.lugar_verificado ? "" : ` <span class="lz-perdida">sin verificar</span>`} · `
            : ubicada ? `<b>${esc(g.sector)} ${bancalesDe(g).join(", ")}</b> · ` : ""}${
          oc ? `${ubicada || plantada ? "" : "ocupa "}del ${fechaCorta(oc.desde)} al ${fechaCorta(oc.hasta)}`
          : terminadaEnBandeja(tramosDe(g), g) ? "terminada antes de ir al campo: no ocupa bancal"
          : "sin fechas suficientes"}${
          plantada && estaUbicada(g) && !planCumplido(g)
            ? `<br>el plan decía ${esc(g.sector)} ${bancalesDe(g).join(", ")}` : ""}${
          perdida ? `<br><span class="lz-perdida">estaba en ${esc(perdida)}, que ya no existe</span>` : ""}${
          registroViejo ? `<br><span class="lz-perdida">registrada en ${esc(registroViejo)}, que ya no existe</span>` : ""}</div>
      </div>
      ${ubicada ? `<button type="button" class="quitar editar" data-mover-ubicacion="${esc(g.id)}"
          aria-label="Moverla" title="Elegirla para moverla a otro bancal">✎</button>
        <button type="button" class="quitar" data-quitar-ubicacion="${esc(g.id)}"
          aria-label="Sacarla del mapa" title="Sacarla del mapa: vuelve a quedar sin ubicar">&times;</button>`
        : plantada ? `<button type="button" class="quitar" data-quitar-plantada="${esc(g.id)}"
          aria-label="Sacarla del mapa" title="${g.lugar_verificado
            ? "Quitar el lugar verificado" : "No está plantada ahí: borrar el registro que la pone en el mapa"}">&times;</button>`
        : `<span class="lz-asa">⠿</span>`}
    </div>`;
  };

  const o = sel ? ocupacionDe(sel) : null;
  return `
  <div class="tarjeta mapa-tarjeta">
    <h2>Mapa de cultivos <small>${todas.length - sueltas.length} de ${todas.length} con lugar</small></h2>
    ${barraDePlan("mapa")}

    <div class="lz-estado">${sel
      ? `<b>${esc(sel.cultivo)} ${nombreGen(sel)}</b>
         <span>${Math.max(1, Math.round(Number(sel.camas) || 1))} bancal(es)${
           o ? ` · ${fechaCorta(o.desde)} a ${fechaCorta(o.hasta)}` : ""}${
           plantadas.has(sel.id) ? ` · plantada en ${esc(textoDeLugares(lugarReal(sel)))}${
               estaUbicada(sel) ? ` · el plan decía ${esc(sel.sector)} ${bancalesDe(sel).join(", ")}` : ""}`
             : estaUbicada(sel) ? ` · planificada en ${esc(sel.sector)} ${bancalesDe(sel).join(", ")}`
             : ubicacionPerdida(sel) ? ` · sin ubicar (estaba en ${esc(ubicacionPerdida(sel))}, que ya no existe)` : " · sin ubicar"}</span>
         ${comparacionDeLaElegida(sel, todas)}
         <span class="lz-ayuda">${verificandoLugar === sel.id
           ? "Tocá en el mapa el bancal donde está de verdad."
           : plantadas.has(sel.id)
             ? (sel.lugar_verificado ? `Verificado en el campo${/^\d{4}/.test(sel.lugar_verificado) ? " el " + fechaCorta(sel.lugar_verificado) : ""}.`
                : "Este lugar sale de lo que se registró al plantar y nadie lo verificó. Si está en otro bancal, arrastrala.")
             : "En verde, los bancales libres en esas fechas: tocá uno o arrastrala."}</span>
         ${CFG?.lugar_verificado && esSembrada(sel) ? `
           ${estaUbicada(sel) && !(sel.lugar_verificado && planCumplido(sel))
             ? `<button type="button" class="secundario" id="verificar-plan">Está donde dice el plan</button>` : ""}
           <button type="button" class="secundario" id="verificar-otro">Está en otro lado</button>
           ${sel.lugar_verificado ? `<button type="button" class="secundario" id="verificar-quitar">Quitar la verificación</button>` : ""}` : ""}
         ${plantadas.has(sel.id)
           ? `<button type="button" class="secundario" id="sacar-plantada">${sel.lugar_verificado
               ? "Quitar el lugar verificado" : "No está plantada ahí"}</button>`
           : estaUbicada(sel) ? `<button type="button" class="secundario" id="sacar-del-mapa">Sacar del mapa</button>` : ""}
         <button type="button" class="secundario" id="cancelar-eleccion">Listo</button>`
      : `<span class="lz-ayuda">Arrastrá un sector por su título para acomodarlo como está
         en el campo. Arrastrá una generación de la lista a un bancal, o una ya puesta a
         otro. La rueda del mouse acerca y aleja; arrastrando un lugar vacío se mueve el mapa.</span>`}
    </div>

    ${(() => {
      // Lo sembrado que tiene lugar en el mapa y nadie verificó: se confirma
      // todo junto (lo que hace quien recorrió el campo y acomodó el mapa).
      const sinVerificar = todas.filter((g) => esSembrada(g) && estaUbicada(g) && !g.lugar_verificado);
      return CFG?.lugar_verificado && sinVerificar.length ? `<div class="lz-confirmar">
        <span><b>${sinVerificar.length}</b> generaciones sembradas tienen lugar en el mapa y nadie confirmó que estén ahí.</span>
        <label>Se vio en el campo el <input type="date" id="fecha-verificacion" value="${hoy()}" max="${hoy()}"></label>
        <button type="button" class="secundario" id="verificar-todas">Confirmar que están donde dice el mapa</button>
      </div>` : "";
    })()}

    <div class="mapa-con-lista${panelMapaOculto ? " sin-panel" : ""}">
      <div class="mapa-panel">
        <div class="solo-impresion">Mapa de cultivos · ${esc(chacraActual()?.nombre || "")} · impreso el ${fechaCorta(hoy())}</div>
        <div class="mapa-zoom">
          <button type="button" class="secundario" data-zoom="-" title="Alejar">−</button>
          <span id="nivel-zoom">100%</span>
          <button type="button" class="secundario" data-zoom="+" title="Acercar">+</button>
          <button type="button" class="secundario ajustar" id="ajustar-mapa"
                  title="Que entre todo el campo">Ajustar</button>
          <span class="lz-leyenda"><i class="ley-plantado"></i>plantado
            <i class="ley-planificado"></i>planificado, todavía no fue al campo
            <i class="ley-fantasma"></i>se había planificado acá
            ${hayFantasmas ? `<button type="button" class="enlace" id="ver-fantasmas"
              title="${sinFantasmas ? "Volver a mostrar" : "Esconder"} los contornos punteados de lo que se plantó en otro lado. No cambia el plan.">${
              sinFantasmas ? "Mostrar" : "Ocultar"}</button>` : ""}</span>
        </div>
        <div class="lz-vista" id="lz-vista">
          <div class="lz-lienzo" id="lz-lienzo">${bloques.map(bloque).join("")}</div>
        </div>
      </div>

      <div class="mapa-herramientas" aria-label="Herramientas del mapa">
        <button type="button" class="herr plegar-panel" id="plegar-panel"
                title="${panelMapaOculto ? "Mostrar el panel" : "Ocultar el panel: más lugar para el mapa"}"
                aria-label="${panelMapaOculto ? "Mostrar el panel" : "Ocultar el panel"}">
          <span class="ico">${panelMapaOculto ? "◂" : "▸"}</span></button>
        <button type="button" class="herr${panelMapa === "asignar" ? " activa" : ""}" data-panel-mapa="asignar"
                title="Todas las generaciones, por cultivo, para ubicarlas en el mapa">
          <span class="ico">☷</span><span class="txt">Asignar</span></button>
        <button type="button" class="herr${panelMapa === "sueltas" ? " activa" : ""}" data-panel-mapa="sueltas"
                title="Las generaciones que faltan ubicar, todas juntas">
          <span class="ico">📍</span><span class="txt">Sin ubicar</span>${
            sueltas.length ? `<b class="herr-cuenta">${sueltas.length}</b>` : ""}</button>
        <button type="button" class="herr${panelMapa === "indicadores" ? " activa" : ""}" data-panel-mapa="indicadores"
                title="Rotación de familias y equilibrio de fertilidad">
          <span class="ico">♻</span><span class="txt">Indicadores</span></button>
        <button type="button" class="herr" id="imprimir-mapa" title="Imprimir el mapa entero en una hoja">
          <span class="ico">⎙</span><span class="txt">Imprimir</span></button>
        <button type="button" class="herr" id="pantalla-completa"
                title="${mapaCompleto ? "Volver a la pantalla normal (Esc)" : "Ver el mapa en toda la pantalla"}">
          <span class="ico">${mapaCompleto ? "🗗" : "⛶"}</span><span class="txt">${
            mapaCompleto ? "Salir" : "Pantalla completa"}</span></button>
      </div>

      <div class="lista-panel">
        ${panelMapa === "sueltas" ? `
        <h3 class="sub">Sin ubicar <small>${sueltas.length
          ? `${sueltas.length} generaciones, por fecha` : "ninguna"}</small></h3>
        <div class="lista-scroll">
          ${sueltas.length ? sueltas.slice().sort((a, b) =>
              String(ocupacionDe(a)?.desde || "9999").localeCompare(String(ocupacionDe(b)?.desde || "9999"))
              || a.cultivo.localeCompare(b.cultivo, "es"))
            .map((g) => filaGen(g, true)).join("")
            : `<p class="nota">Todas las generaciones tienen lugar en el mapa.</p>`}
        </div>`
        : panelMapa === "indicadores" ? `
        <h3 class="sub">Indicadores</h3>
        <div class="lista-scroll">${panelIndicadores(todas)}</div>`
        : `
        <h3 class="sub">Generaciones <small>${sueltas.length
          ? `${sueltas.length} sin ubicar` : "todas ubicadas"}</small></h3>
        <div class="lista-scroll">
    ${porCultivo.size ? cultivosDeLaLista.map(([cultivo, lista]) => `
      <details class="gen-cultivo" data-recordar="${esc("mapa:" + cultivo)}"${
        (sel && sel.cultivo === cultivo) || estaDesplegado("mapa:" + cultivo) ? " open" : ""}>
        <summary><i class="lz-color" style="background:${colorEtapa(cultivo, "campo")}"></i>${
          esc(cultivo)} <span${faltanDe(lista) ? "" : ' class="completo"'}>${
            faltanDe(lista) ? `${faltanDe(lista)} de ${lista.length}` : `${lista.length} ✓`}</span></summary>
        ${lista.map((g) => filaGen(g)).join("")}
      </details>`).join("")
      : `<p class="nota">Todavía no hay generaciones en el plan.</p>`}
        </div>`}
      </div>
    </div>
  </div>`;
}

// Un arrastre con el mouse o el dedo. Se escucha en la ventana y no en el
// elemento: al arrastrar una generación desde la lista, el puntero sale de la
// lista y tiene que seguir llegando. `umbral` son los píxeles que hay que mover
// para que cuente como arrastre y no como un toque.
function seguirArrastre(ev, { alEmpezar, alMover, alSoltar, alTocar, umbral = 5 }) {
  const x0 = ev.clientX, y0 = ev.clientY;
  let arrastrando = false;
  const mover = (e) => {
    const dx = e.clientX - x0, dy = e.clientY - y0;
    if (!arrastrando) {
      if (Math.abs(dx) < umbral && Math.abs(dy) < umbral) return;
      arrastrando = true;
      if (alEmpezar) alEmpezar(e);
    }
    e.preventDefault();
    alMover(e, dx, dy);
  };
  const soltar = (e) => {
    window.removeEventListener("pointermove", mover);
    window.removeEventListener("pointerup", soltar);
    window.removeEventListener("pointercancel", soltar);
    if (arrastrando) alSoltar(e, e.type === "pointercancel");
    else if (alTocar) alTocar(e);
  };
  window.addEventListener("pointermove", mover, { passive: false });
  window.addEventListener("pointerup", soltar);
  window.addEventListener("pointercancel", soltar);
}

function prepararMapa() {
  const vista = $("#lz-vista");
  if (!vista) return;
  const lienzo = $("#lz-lienzo");
  const todas = leer(LS.generaciones, []) || [];
  const e = escalaTemporada();
  const bloques = bloquesDelMapa();

  // ---- zoom y desplazamiento ----
  const aplicar = () => {
    lienzo.style.transform = `translate(${vistaMapa.x}px, ${vistaMapa.y}px) scale(${vistaMapa.s})`;
    $("#nivel-zoom").textContent = `${Math.round(vistaMapa.s * 100)}%`;
  };
  // Que entre todo el campo en la vista, centrado.
  const ajustar = () => {
    const minX = Math.min(...bloques.map((b) => b.x)), minY = Math.min(...bloques.map((b) => b.y));
    const maxX = Math.max(...bloques.map((b) => b.x + b.w)), maxY = Math.max(...bloques.map((b) => b.y + b.h));
    const vw = vista.clientWidth, vh = vista.clientHeight;
    const s = Math.max(0.25, Math.min(1.5, (vw - 40) / (maxX - minX), (vh - 40) / (maxY - minY)));
    vistaMapa = { s, x: (vw - (maxX - minX) * s) / 2 - minX * s, y: 20 - minY * s };
  };
  if (!vistaMapa) ajustar();
  aplicar();

  const zoomEn = (px, py, factor) => {
    const s = Math.max(0.25, Math.min(3, vistaMapa.s * factor));
    const k = s / vistaMapa.s;
    vistaMapa = { s, x: px - (px - vistaMapa.x) * k, y: py - (py - vistaMapa.y) * k };
    aplicar();
  };
  // La rueda acerca y aleja sobre el puntero, como en cualquier mapa: lo que
  // está bajo el mouse se queda quieto.
  vista.onwheel = (ev) => {
    ev.preventDefault();
    const r = vista.getBoundingClientRect();
    zoomEn(ev.clientX - r.left - vista.clientLeft, ev.clientY - r.top - vista.clientTop,
      ev.deltaY < 0 ? 1.1 : 1 / 1.1);
  };
  document.querySelectorAll("[data-zoom]").forEach((b) => {
    b.onclick = () => zoomEn(vista.clientWidth / 2, vista.clientHeight / 2,
      b.dataset.zoom === "+" ? 1.25 : 1 / 1.25);
  });
  $("#ajustar-mapa").onclick = () => { ajustar(); aplicar(); };

  // Del punto de la pantalla al punto del lienzo, deshaciendo zoom y desplazamiento.
  const aLienzo = (cx, cy) => {
    // El lienzo arranca adentro del borde de la ventana, no en su canto.
    const r = vista.getBoundingClientRect();
    const x = cx - r.left - vista.clientLeft, y = cy - r.top - vista.clientTop;
    return { x: (x - vistaMapa.x) / vistaMapa.s, y: (y - vistaMapa.y) / vistaMapa.s };
  };
  // Qué sector y qué bancal hay bajo el puntero. Se mira el sector entero, no
  // solo la grilla: soltar un poco arriba o abajo igual cae en su bancal.
  const bancalBajo = (cx, cy) => {
    const p = aLienzo(cx, cy);
    for (const b of bloques) {
      const gx = b.x + LZ.borde + LZ.meses;
      if (p.x >= gx && p.x < gx + b.n * LZ.bancal && p.y >= b.y && p.y <= b.y + b.h) {
        return { b, bancal: Math.floor((p.x - gx) / LZ.bancal) + 1 };
      }
    }
    return null;
  };

  // ---- ubicar generaciones ----
  const guardarUbicacion = (g, sector, bancales) => {
    guardarRegistro("generaciones", {
      generacion_id: g.id, cultivo: g.cultivo, generacion: g.generacion,
      metodo: g.metodo, fecha_almacigo: g.fecha_almacigo,
      fecha_campo: g.fecha_campo, camas: g.camas,
      sector, bancales: bancales.join(", "),
      // La variedad viaja siempre: el servicio rearma la fila entera, y sin
      // esto mover una generación en el mapa se la borraba.
      estado: g.estado, origen: "AMA", variedad: g.variedad || "",
    }, sector
      ? `${g.cultivo} ${nombreGen(g)} → ${sector} ${bancales.join(", ")} ✓`
      : `${g.cultivo} ${nombreGen(g)} sacada del mapa ✓`);
    // Se mueve en la copia local para que el mapa responda al instante.
    escribir(LS.generaciones, todas.map((x) => x.id === g.id
      ? { ...x, sector, bancales: bancales.join(", ") } : x));
    genSeleccionada = "";
    render("plan", true);
  };

  // Ponerla en un bancal. Se avisa si choca pero no se prohíbe: dos cultivos
  // pueden compartir un bancal a propósito, y quien está en el campo sabe mejor
  // que la cuenta.
  const ubicar = (g, sector, n, desde) => {
    const bs = bancalesQueOcuparia(g, desde, n);
    if (!bs.length) return aviso("Ese sector no tiene bancales suficientes.", true);
    if (claveArea(g.sector) === claveArea(sector) && bancalesDe(g).join() === bs.join()) {
      render("plan", true);           // quedó donde estaba
      return;
    }
    const choques = chocanCon(g, sector, bs, todas);
    if (choques.length) {
      const cuales = choques.slice(0, 3).map((x) => `${x.cultivo} G${x.generacion}`).join(", ");
      if (!confirm(`Ahí se superpone con ${cuales}` +
        `${choques.length > 3 ? ` y ${choques.length - 3} más` : ""}.\n¿Ponerla igual?`)) {
        render("plan", true);
        return;
      }
    }
    guardarUbicacion(g, sector, bs);
  };

  // Lo que se ve mientras se arrastra una generación: en el sector de abajo,
  // la franja de bancales libres en sus fechas y dónde caería. Verde si entra,
  // rojo si pisa a otra.
  const limpiarPrevia = () => document.querySelectorAll(".lz-previa")
    .forEach((p) => { p.innerHTML = ""; });
  const mostrarPrevia = (g, destino, agarre) => {
    limpiarPrevia();
    if (!destino) return;
    const { b, bancal } = destino;
    const o = ocupacionDe(g);
    if (!o) return;
    const bs = bancalesQueOcuparia(g, Math.max(1, bancal - agarre), b.n);
    if (!bs.length) return;
    const top = Math.max(0, e.y(o.desde));
    const alto = Math.min(e.alto, e.y(o.hasta)) - top;
    const choca = chocanCon(g, b.sector, bs, todas).length > 0;
    const previa = document.querySelector(`.lz-grilla[data-grilla="${CSS.escape(b.sector)}"] .lz-previa`);
    previa.innerHTML = franjaLibre(g, b.sector, b.n, todas, e)
      + `<i class="lz-destino${choca ? " choca" : ""}" style="left:${(bs[0] - 1) * LZ.bancal}px;
          width:${bs.length * LZ.bancal}px;top:${top}px;height:${Math.max(alto, 4)}px"></i>`;
  };

  // Arrastrar una generación: desde la lista o desde el mapa. Lo que sigue al
  // puntero es una etiqueta; la ubicación se decide por el bancal bajo el
  // puntero, y la altura no se toca porque la fijan las fechas del plan.
  const arrastrarGeneracion = (ev, g, agarre, original, alDestino = ubicar) => {
    let flotante = null, destino = null;
    seguirArrastre(ev, {
      alEmpezar: () => {
        flotante = document.createElement("div");
        flotante.className = "lz-flotante";
        flotante.style.background = colorEtapa(g.cultivo, "campo");
        flotante.textContent = `${g.cultivo} ${nombreGen(g)} · ${
          Math.max(1, Math.round(Number(g.camas) || 1))} bancal(es)`;
        document.body.appendChild(flotante);
        document.body.classList.add("lz-arrastrando");
        if (original) original.classList.add("levantada");
      },
      alMover: (m) => {
        flotante.style.left = `${m.clientX + 14}px`;
        flotante.style.top = `${m.clientY + 10}px`;
        destino = bancalBajo(m.clientX, m.clientY);
        mostrarPrevia(g, destino, agarre);
      },
      alSoltar: (_, cancelado) => {
        flotante.remove();
        document.body.classList.remove("lz-arrastrando");
        limpiarPrevia();
        if (original) original.classList.remove("levantada");
        if (cancelado || !destino) return;
        alDestino(g, destino.b.sector, destino.b.n, Math.max(1, destino.bancal - agarre));
      },
      alTocar: () => {
        genSeleccionada = genSeleccionada === g.id ? "" : g.id;
        render("plan", true);
      },
    });
  };

  /* Lo plantado también se arrastra (20/11). Moverlo no reescribe el
     trasplante, que es lo que se anotó ese día: deja verificado en el campo
     que está ahí, que es lo que le gana a los registros. Ocupa tantos
     bancales como los que hoy tiene plantados, no los del plan. Sin un
     servicio que guarde la verificación, solo se elige. */
  const plantadaParaMover = (g) => {
    const n = (plantadasDe(todas).get(g.id) || []).length;
    return { ...g, camas: Math.max(1, n || Math.round(Number(g.camas) || 1)) };
  };
  const moverPlantada = (g, sector, n, desde) => {
    const bs = bancalesQueOcuparia(g, desde, n);
    if (!bs.length) return aviso("Ese sector no tiene bancales suficientes.", true);
    const antes = textoDeLugares(plantadasDe(todas).get(g.id) || []);
    const despues = textoDeLugares(bs.map((b) => ({ sector, bancal: b })));
    if (antes === despues) { render("plan", true); return; }
    if (!confirm(`¿${g.cultivo} ${nombreGen(g)} está plantada en ${despues}?\n\n` +
                 `Queda verificado hoy. El trasplante registrado no cambia.`)) {
      render("plan", true);
      return;
    }
    verificar([{ generacion_id: g.id, sector, bancales: bs.join(", ") }], hoy(),
      `${g.cultivo} ${nombreGen(g)}: está en ${despues} ✓`);
  };
  const arrastrarPlantada = (ev, g, agarre, original) => {
    const elegir = () => { genSeleccionada = genSeleccionada === g.id ? "" : g.id; render("plan", true); };
    if (!CFG?.lugar_verificado) return elegir();
    arrastrarGeneracion(ev, plantadaParaMover(g), agarre, original, moverPlantada);
  };

  /* Sacar del mapa algo que figura plantado (20/11). Si alguien verificó el
     lugar, se quita la verificación. Si sale de un registro, el error está en
     el registro: se busca el trasplante (o la siembra directa) que la pone
     ahí y se ofrece borrarlo. Sin ese registro vuelve a quedar para
     trasplantar, que es lo cierto si no se plantó. Queda copia en Cambios. */
  const quitarPlantada = async (g) => {
    if (!g) return;
    const donde = textoDeLugares(plantadasDe(todas).get(g.id) || []);
    if (g.lugar_verificado) {
      if (!confirm(`¿Quitar el lugar verificado de ${g.cultivo} ${nombreGen(g)} (${donde})?\n\n` +
                   "Si tiene un trasplante registrado, vuelve a verse donde dice ese registro, rayada.")) return;
      return verificar([{ generacion_id: g.id, sector: "", bancales: "" }], "", "Lugar verificado quitado ✓");
    }
    if (!CFG?.corregir) return aviso("Este servicio todavía no sabe borrar registros.", true);
    aviso("Buscando el registro…");
    await traerFicha(g.cultivo, true);
    const ficha = (leer(LS.fichas, {}) || {})[g.cultivo] || {};
    const gen = Number(g.generacion) || 1;
    const suya = (r) => (Number(r.generacion) || 1) === gen && r.sector && Number(r.bancal) > 0;
    const regs = (ficha.trasplantes || []).filter(suya).map((r) => ({ ...r, hoja: "trasplantes", que: "el trasplante" }))
      .concat((ficha.siembras || []).filter((r) => /directa/i.test(r.tipo || "") && suya(r))
        .map((r) => ({ ...r, hoja: "siembras", que: "la siembra directa" })));
    if (!regs.length) {
      return aviso("No encontré el registro que la pone ahí. Si se cargó recién, " +
                   "borralo desde Trasplantes → Últimos movimientos.", true);
    }
    const lista = regs.map((r) => `· ${r.que} del ${fechaCorta(r.fecha)} en ${r.sector} ${r.bancal}${
      r.plantines ? ` (${r.plantines} plantines)` : ""}`).join("\n");
    const directa = regs.some((r) => r.hoja === "siembras");
    if (!confirm(`${g.cultivo} ${nombreGen(g)} figura plantada en ${donde} por:\n${lista}\n\n` +
                 `¿Borrar ${regs.length > 1 ? "esos registros" : "ese registro"}? ` +
                 (directa ? "Sin la siembra, la generación vuelve a figurar sin sembrar."
                          : "Vuelve a quedar para trasplantar.") +
                 "\nQueda una copia en la hoja «Cambios» de la planilla.")) return;
    regs.forEach((r) => {
      guardarRegistro("registro_borrar", { hoja: r.hoja, id: r.id }, "Registro borrado ✓");
      tocarUltimos(r.hoja, r.id, null);
    });
    // En la copia del teléfono, para que el mapa responda ya; el plan que
    // llega después del envío lo confirma.
    const k = claveGen(g.cultivo, g.generacion);
    escribir(LS.generaciones, (leer(LS.generaciones, []) || []).map((x) =>
      claveGen(x.cultivo, x.generacion) === k && !x.lugar_verificado
        ? { ...x, lugar_real: [], trasplantada_el: "", ...(directa ? { sembrada: false } : {}) } : x));
    const fichas = leer(LS.fichas, {}) || {};
    delete fichas[g.cultivo];
    escribir(LS.fichas, fichas);
    genSeleccionada = "";
    render("plan", true);
  };

  // Desde la lista de las que faltan ubicar.
  document.querySelectorAll("[data-elegir]").forEach((el) => {
    const g = todas.find((x) => x.id === el.dataset.elegir);
    if (!g) return;
    el.onpointerdown = (ev) => {
      // Los botones de la fila (mover, sacar) no arrancan un arrastre.
      if (ev.button !== 0 || ev.target.closest("button")) return;
      ev.preventDefault();
      // Lo ya plantado se arrastra a donde está de verdad (queda verificado);
      // un toque la elige, para verla en el mapa.
      if (plantadasDe(todas).has(g.id)) return arrastrarPlantada(ev, g, 0, null);
      arrastrarGeneracion(ev, g, 0, null);
    };
    el.onkeydown = (k) => {
      if (k.key === "Enter" || k.key === " ") {
        k.preventDefault();
        genSeleccionada = genSeleccionada === g.id ? "" : g.id;
        render("plan", true);
      }
    };
  });

  // ---- un solo punto de entrada para el lienzo ----
  // Según dónde se aprieta: una generación puesta se arrastra, el título de un
  // sector mueve el sector, y cualquier otro lugar mueve el mapa. Un toque sin
  // arrastrar sobre un bancal ubica la generación elegida.
  vista.onpointerdown = (ev) => {
    if (ev.button !== 0) return;
    const puestaEl = ev.target.closest("[data-puesta]");
    const agarre = ev.target.closest("[data-agarrar]");
    // Un bloque de lo plantado: con un toque se elige; arrastrándolo se dice
    // dónde está de verdad (ver arrastrarPlantada).
    const realEl = ev.target.closest("[data-real]");
    if (realEl) {
      ev.preventDefault();
      const g = todas.find((x) => x.id === realEl.dataset.real);
      if (!g) return;
      const sector = realEl.closest("[data-grilla]")?.dataset.grilla || "";
      const aqui = bancalBajo(ev.clientX, ev.clientY);
      const bs = (plantadasDe(todas).get(g.id) || [])
        .filter((l) => claveArea(l.sector) === claveArea(sector)).map((l) => l.bancal);
      const primero = bs.length ? Math.min(...bs) : 1;
      arrastrarPlantada(ev, g, aqui ? Math.max(0, aqui.bancal - primero) : 0, realEl);
      return;
    }

    if (puestaEl) {
      ev.preventDefault();
      const g = todas.find((x) => x.id === puestaEl.dataset.puesta);
      if (!g) return;
      // Cuántos bancales a la derecha de su primer bancal se la agarró: así,
      // agarrando un brócoli de tres bancales por el del medio, al soltar queda
      // donde se ve y no corrida.
      const aqui = bancalBajo(ev.clientX, ev.clientY);
      const primero = Math.min(...bancalesDe(g));
      arrastrarGeneracion(ev, g, aqui ? Math.max(0, aqui.bancal - primero) : 0, puestaEl);
      return;
    }

    if (agarre) {
      ev.preventDefault();
      const b = bloques.find((x) => x.sector === agarre.dataset.agarrar);
      const el = agarre.closest(".lz-bloque");
      seguirArrastre(ev, {
        alEmpezar: () => el.classList.add("levantado"),
        alMover: (_, dx, dy) => {
          el.style.left = `${b.x + dx / vistaMapa.s}px`;
          el.style.top = `${b.y + dy / vistaMapa.s}px`;
        },
        alSoltar: (m, cancelado) => {
          el.classList.remove("levantado");
          if (cancelado) { render("plan", true); return; }
          const dx = (m.clientX - ev.clientX) / vistaMapa.s;
          const dy = (m.clientY - ev.clientY) / vistaMapa.s;
          moverSector(b.sector, b.x + dx, b.y + dy);
        },
      });
      return;
    }

    // Mover el mapa. Sin esto el navegador selecciona texto al arrastrar.
    ev.preventDefault();
    const x0 = vistaMapa.x, y0 = vistaMapa.y;
    seguirArrastre(ev, {
      umbral: 3,
      alEmpezar: () => vista.classList.add("moviendo"),
      alMover: (_, dx, dy) => { vistaMapa.x = x0 + dx; vistaMapa.y = y0 + dy; aplicar(); },
      alSoltar: () => vista.classList.remove("moviendo"),
      alTocar: (t) => {
        // Un toque sobre un bancal con una generación elegida: va ahí.
        const g = todas.find((x) => x.id === genSeleccionada);
        const donde = g && bancalBajo(t.clientX, t.clientY);
        // Eligiendo dónde está de verdad: queda verificado ahí; el plan no cambia.
        if (donde && verificandoLugar === g.id) {
          const bs = bancalesQueOcuparia(g, donde.bancal, donde.b.n);
          verificar([{ generacion_id: g.id, sector: donde.b.sector, bancales: bs.join(", ") }], hoy(),
            `${g.cultivo} ${nombreGen(g)}: está en ${donde.b.sector} ${bs.join(", ")} ✓`);
          return;
        }
        const d = g && !plantadasDe(todas).has(g.id) && donde;
        if (d) ubicar(g, d.b.sector, d.b.n, d.bancal);
      },
    });
  };

  // Guarda la posición nueva de un sector. Se redondea a pasos de 25 px, que es
  // lo que hace que alinearlos a ojo sea fácil. Si quedó algo a la izquierda o
  // arriba del cero, se corre todo el campo junto: las posiciones se guardan
  // desde 1 y un número negativo se perdería.
  const moverSector = (nombre, x, y) => {
    const pos = bloques.map((b) => ({
      sector: b.sector,
      x: Math.round((b.sector === nombre ? x : b.x) / LZ.paso) * LZ.paso,
      y: Math.round((b.sector === nombre ? y : b.y) / LZ.paso) * LZ.paso,
    }));
    const minX = Math.min(...pos.map((p) => p.x)), minY = Math.min(...pos.map((p) => p.y));
    // La vista se corre lo mismo, así en pantalla no salta nada.
    vistaMapa.x += minX * vistaMapa.s;
    vistaMapa.y += minY * vistaMapa.s;
    const lista = sectores().map((s) => {
      const p = pos.find((q) => q.sector === s.sector);
      return { ...s, columna: (p.x - minX) / LZ.paso + 1, fila: (p.y - minY) / LZ.paso + 1 };
    });
    // Solo viajan los sectores que cambiaron de lugar: casi siempre uno, todos
    // cuando el campo entero se corrió para no quedar en negativo.
    const movidos = lista.filter((s) => {
      const antes = sectores().find((x) => x.sector === s.sector) || {};
      return antes.fila !== s.fila || antes.columna !== s.columna;
    }).map((s) => ["config_sector", { sector: s.sector, fila: s.fila, columna: s.columna }]);
    guardarPartesDeConfig({ sectores: lista }, movidos, `${nombre} movido ✓`, "plan");
  };

  // ---- verificar dónde está plantada (ver LUGAR_VERIFICADO en Code.gs) ----
  const verificar = (items, fecha, mensaje) => {
    guardarRegistro("lugar_verificado", { items, fecha }, mensaje);
    escribir(LS.generaciones, todas.map((x) => {
      const it = items.find((i) => i.generacion_id === x.id);
      return it ? conLugarVerificado(x, it, fecha) : x;
    }));
    verificandoLugar = "";
    genSeleccionada = "";
    render("plan", true);
  };
  const elegida = todas.find((x) => x.id === genSeleccionada);
  const vPlan = $("#verificar-plan");
  if (vPlan && elegida) vPlan.onclick = () => verificar(
    [{ generacion_id: elegida.id, sector: elegida.sector, bancales: bancalesDe(elegida).join(", ") }], hoy(),
    `${elegida.cultivo} ${nombreGen(elegida)}: está donde dice el plan ✓`);
  const vOtro = $("#verificar-otro");
  if (vOtro && elegida) vOtro.onclick = () => {
    verificandoLugar = verificandoLugar === elegida.id ? "" : elegida.id;
    render("plan", true);
  };
  const vQuitar = $("#verificar-quitar");
  if (vQuitar && elegida) vQuitar.onclick = () => verificar(
    [{ generacion_id: elegida.id, sector: "", bancales: "" }], "", "Verificación quitada ✓");
  const vTodas = $("#verificar-todas");
  if (vTodas) vTodas.onclick = () => {
    const lista = todas.filter((g) => esSembrada(g) && estaUbicada(g) && !g.lugar_verificado);
    const fecha = $("#fecha-verificacion").value || hoy();
    if (!lista.length || fecha > hoy()) return aviso("Revisá la fecha.", true);
    if (!confirm(`Vas a confirmar que ${lista.length} generaciones sembradas están plantadas donde dice el mapa, ` +
                 `vistas en el campo el ${fechaCorta(fecha)}.\n\nEl plan no cambia. ¿Confirmar?`)) return;
    verificar(lista.map((g) => ({ generacion_id: g.id, sector: g.sector, bancales: bancalesDe(g).join(", ") })),
      fecha, `${lista.length} generaciones verificadas ✓`);
  };

  // En la lista, sobre una generación ya ubicada: ✎ la elige para moverla
  // (se ven en verde los bancales libres) y ✕ la saca del mapa.
  const sacarDelMapa = (g) => {
    if (g && confirm(`¿Sacar ${g.cultivo} ${nombreGen(g)} del mapa?\n` +
                     "Queda en el plan, solo sin lugar asignado.")) {
      guardarUbicacion(g, "", []);
    }
  };
  document.querySelectorAll("[data-mover-ubicacion]").forEach((b) => {
    b.onclick = () => {
      genSeleccionada = genSeleccionada === b.dataset.moverUbicacion ? "" : b.dataset.moverUbicacion;
      render("plan", true);
    };
  });
  document.querySelectorAll("[data-quitar-ubicacion]").forEach((b) => {
    b.onclick = () => sacarDelMapa(todas.find((x) => x.id === b.dataset.quitarUbicacion));
  });

  // ---- la barra de herramientas del mapa (17/12) ----
  document.querySelectorAll("[data-panel-mapa]").forEach((b) => {
    b.onclick = () => {
      // Con el panel plegado, tocar una herramienta lo vuelve a abrir.
      if (panelMapa === b.dataset.panelMapa && !panelMapaOculto) return;
      panelMapa = b.dataset.panelMapa;
      panelMapaOculto = false;
      render("plan", true);
    };
  });
  const imp = $("#imprimir-mapa");
  if (imp) imp.onclick = imprimirMapa;
  // Plegar el panel o pasar a pantalla completa cambia el tamaño del mapa:
  // se vuelve a encuadrar todo el campo.
  const plegar = $("#plegar-panel");
  if (plegar) plegar.onclick = () => { panelMapaOculto = !panelMapaOculto; vistaMapa = null; render("plan", true); };
  const completa = $("#pantalla-completa");
  if (completa) completa.onclick = () => ponerMapaCompleto(!mapaCompleto);
  document.body.classList.toggle("mapa-completo", mapaCompleto);
  // Un caso de los indicadores: elige la generación que llega después y
  // corre el mapa hasta ese bancal.
  document.querySelectorAll("[data-ir-caso]").forEach((el) => {
    const ir = () => {
      const g = todas.find((x) => x.id === el.dataset.irCaso);
      if (!g) return;
      genSeleccionada = g.id;
      centrarMapaEn = { sector: el.dataset.sector, bancal: Number(el.dataset.bancal), fecha: ocupacionDe(g)?.desde };
      render("plan", true);
    };
    el.onclick = ir;
    el.onkeydown = (k) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); ir(); } };
  });
  if (centrarMapaEn) {
    const c = centrarMapaEn;
    centrarMapaEn = null;
    const b = bloques.find((x) => claveArea(x.sector) === claveArea(c.sector));
    if (b) {
      const px = b.x + LZ.borde + LZ.meses + (c.bancal - 0.5) * LZ.bancal;
      const py = b.y + LZ.cab + (c.fecha ? Math.max(0, e.y(c.fecha)) : 0);
      vistaMapa.s = Math.max(vistaMapa.s, 0.8);
      vistaMapa.x = vista.clientWidth / 2 - px * vistaMapa.s;
      vistaMapa.y = vista.clientHeight / 3 - py * vistaMapa.s;
      aplicar();
    }
  }

  const cancelar = $("#cancelar-eleccion");
  if (cancelar) cancelar.onclick = () => { genSeleccionada = ""; verificandoLugar = ""; render("plan", true); };
  const verFantasmas = $("#ver-fantasmas");
  if (verFantasmas) verFantasmas.onclick = () => {
    escribir(LS.sinFantasmas, !leer(LS.sinFantasmas, false));
    render("plan", true);
  };
  const sacar = $("#sacar-del-mapa");
  if (sacar) sacar.onclick = () => sacarDelMapa(todas.find((x) => x.id === genSeleccionada));
  const sacarP = $("#sacar-plantada");
  if (sacarP) sacarP.onclick = () => quitarPlantada(todas.find((x) => x.id === genSeleccionada));
  document.querySelectorAll("[data-quitar-plantada]").forEach((b) => {
    b.onclick = () => quitarPlantada(todas.find((x) => x.id === b.dataset.quitarPlantada));
  });
}
