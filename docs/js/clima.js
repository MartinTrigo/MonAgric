// js/clima.js — AMA Producción
//
// Las heladas de la chacra (21/12, idea tomada de Heirloom): cuatro fechas en
// Configuración, la franja de riesgo arriba del Plan estratégico y el aviso
// cuando un cultivo que no aguanta la helada va al bancal antes de tiempo.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos.

/* Las cuatro fechas, como en Heirloom: la última helada de primavera (fuerte
   y ligera) y la primera de otoño (ligera y fuerte). Se guardan en la hoja
   Config, sección «clima», como fecha completa (la planilla convierte a fecha
   cualquier cosa que lo parezca), pero valen el día y el mes: se repiten cada
   año. Ligera = 0 °C o menos; fuerte = unos −2 °C o menos. */
const CLAVES_HELADA = ["primavera_fuerte", "primavera_ligera", "otono_ligera", "otono_fuerte"];

/* Un punto de partida para la Comarca (21/12). Las ligeras son las fechas
   medias medidas en la estación El Bolsón Aero, 1980-2012 (sitio de heladas
   de la FAUBA): última el 24/11 (uno de cada cinco años, después del 9/12)
   y primera el 23/03 (uno de cada cinco, antes del 22/02). Las fuertes
   (−2 °C) no las publica: salen de 30 años de grilla (ERA5-Land, 1995-2025)
   para El Hoyo, unos 4 °C más fría para que coincida con la estación. La
   grilla sin corregir daba la última helada a fines de septiembre: es lo que
   sugería Heirloom. Cada chacra las ajusta con lo que conoce de su lugar. */
const HELADAS_REFERENCIA = {
  primavera_fuerte: "11-01", primavera_ligera: "11-24",
  otono_ligera: "03-23", otono_fuerte: "04-25",
};

// Dónde crece cada sector (Configuración → Sectores). Lo que no es Campo
// está bajo cubierta y no se avisa por helada.
const LUGARES_SECTOR = ["Campo", "Invernadero", "Macrotúnel", "Túnel bajo"];
const bajoCubierta = (nombreSector) => {
  const s = sectores().find((x) => x.sector === nombreSector);
  return !!(s && s.lugar && s.lugar !== "Campo");
};

// "2026-10-15" → "10-15". Lo que no sea una fecha queda vacío.
const mesDia = (iso) => (/^\d{4}-\d{2}-\d{2}/.test(iso || "") ? iso.slice(5, 10) : "");

/* Las fechas de helada de la chacra, como mes-día, o null si no hay las
   ligeras (sin ellas no hay temporada de heladas que dibujar). Las fuertes
   son optativas. */
function heladas(cfg = CFG) {
  const c = cfg?.clima || {};
  const h = {};
  CLAVES_HELADA.forEach((k) => { h[k] = mesDia(c[k]); });
  return (h.primavera_ligera && h.otono_ligera) ? h : null;
}

/* Los períodos con riesgo de helada entre dos fechas: del otoño a la
   primavera siguiente. En el sur el otoño (marzo) viene antes que la
   primavera (noviembre) dentro del mismo año; en el norte cruzaría de año, y
   la cuenta lo contempla igual. Devuelve [{ tipo, desde, hasta }], recortado
   al intervalo pedido. */
function periodosDeHelada(desdeISO, hastaISO, h = heladas()) {
  if (!h || !desdeISO || !hastaISO) return [];
  const res = [];
  const a0 = Number(desdeISO.slice(0, 4)) - 1, a1 = Number(hastaISO.slice(0, 4));
  [["ligera", h.otono_ligera, h.primavera_ligera], ["fuerte", h.otono_fuerte, h.primavera_fuerte]]
    .forEach(([tipo, empieza, termina]) => {
      if (!empieza || !termina) return;
      for (let a = a0; a <= a1; a++) {
        const desde = `${a}-${empieza}`;
        const hasta = `${termina > empieza ? a : a + 1}-${termina}`;
        if (hasta < desdeISO || desde > hastaISO) continue;
        res.push({ tipo, desde: desde < desdeISO ? desdeISO : desde,
                   hasta: hasta > hastaISO ? hastaISO : hasta,
                   // Las fechas de verdad, sin recortar: para los avisos.
                   empieza: desde, termina: hasta });
      }
    });
  return res;
}

// El período de helada (ligera) en que cae una fecha, o null. El día de la
// última helada ya cuenta como libre: plantar ese día no es «antes».
function heladaEn(iso, h = heladas()) {
  if (!iso) return null;
  return periodosDeHelada(iso, iso, h)
    .find((p) => p.tipo === "ligera" && iso !== p.termina) || null;
}

// Cuántos días sin heladas tiene el año, y de cuándo a cuándo.
function estacionLibre(h = heladas()) {
  if (!h) return null;
  // Un año cualquiera que no sea bisiesto: solo importan las distancias.
  const desde = `2025-${h.primavera_ligera}`;
  let hasta = `2025-${h.otono_ligera}`;
  if (hasta <= desde) hasta = `2026-${h.otono_ligera}`;
  return { dias: diasEntre(desde, hasta), desde: h.primavera_ligera, hasta: h.otono_ligera };
}

// "11-10" → "10/11".
const textoMesDia = (md) => (md ? `${parseInt(md.slice(3), 10)}/${parseInt(md.slice(0, 2), 10)}` : "");

/* ¿El cultivo no aguanta la helada? Sale de fichas.json («helada»:
   sensible / tolera / resiste). Si las fichas todavía no bajaron, se piden y
   el aviso aparece al redibujar. */
function sensibleAHelada(cultivo) {
  if (!FICHAS) { traerFichasTexto(); return false; }
  const fichas = FICHAS.fichas || {};
  const k = claveArea(cultivo);
  const clave = Object.keys(fichas).find((c) => claveArea(c) === k);
  return clave ? fichas[clave].helada === "sensible" : false;
}

/* El aviso de una generación que todavía no fue al bancal: si un cultivo
   sensible va al bancal con riesgo de helada, o empezaría a cosecharse cuando
   ya volvieron las heladas. Bajo cubierta no se avisa. Devuelve el texto, o
   "" si no hay nada que decir. Avisa, no prohíbe. */
function avisoDeHelada({ cultivo, sector, campo, inicioCosecha, directa }) {
  const h = heladas();
  if (!h || !campo || !sensibleAHelada(cultivo) || bajoCubierta(sector)) return "";
  const alBancal = heladaEn(campo, h);
  if (alBancal) {
    // Dentro del período: se dice la punta más cercana. Cerca de la
    // primavera es «todavía no»; recién empezado el otoño, «ya es tarde».
    const antes = diasEntre(campo, alBancal.termina) <= diasEntre(alBancal.empieza, campo);
    const verbo = directa ? "se siembra" : "va al bancal";
    return antes
      ? `${verbo} el ${diaMes(campo)}, antes de la última helada (${textoMesDia(h.primavera_ligera)})`
      : `${verbo} el ${diaMes(campo)}, ya con heladas (la primera, el ${textoMesDia(h.otono_ligera)})`;
  }
  if (inicioCosecha && heladaEn(inicioCosecha, h)) {
    return `empezaría a cosecharse el ${diaMes(inicioCosecha)}, cuando ya hiela (la primera, el ${textoMesDia(h.otono_ligera)})`;
  }
  return "";
}

// ---- Configuración → Heladas ----

/* Un mes-día como fecha de esta temporada (julio a junio), para el campo de
   fecha del formulario: el año no importa, pero el campo lo necesita. */
function fechaEnTemporada(md) {
  if (!md) return "";
  const d0 = inicioDeTemporada();
  const desde = isoDe(d0);
  const iso = `${d0.getFullYear()}-${md}`;
  return iso >= desde ? iso : `${d0.getFullYear() + 1}-${md}`;
}

function tarjetaHeladas() {
  const h = (CFG?.clima) || {};
  const campo = (k, etiqueta) => `<div>
      <label>${etiqueta}</label>
      <input type="date" name="${k}" value="${esc(fechaEnTemporada(mesDia(h[k])))}">
    </div>`;
  return `<div class="tarjeta">
    <h2>Heladas</h2>
    <p class="nota">Las fechas de siempre, no las de este año: se repiten cada
    temporada. Con ellas el Plan marca cuándo hay riesgo de helada y avisa si un
    cultivo que no la aguanta (tomate, zapallo, albahaca…) va al bancal antes
    de tiempo. <b>Ligera</b>: 0 °C o menos. <b>Fuerte</b>: unos −2 °C o menos.</p>
    <form id="form-heladas">
      <h3 class="sub">Primavera · la última helada</h3>
      <div class="fila">
        ${campo("primavera_fuerte", "Fuerte")}
        ${campo("primavera_ligera", "Ligera")}
      </div>
      <h3 class="sub">Otoño · la primera helada</h3>
      <div class="fila">
        ${campo("otono_ligera", "Ligera")}
        ${campo("otono_fuerte", "Fuerte")}
      </div>
      <div class="calculo" id="calculo-heladas"></div>
      <p class="nota">¿No las tenés? <button type="button" class="enlace" id="heladas-referencia">Poner
      las de referencia de la Comarca</button> y ajustalas a tu lugar. Las
      ligeras son las medias de la estación El Bolsón Aero (1980-2012); las
      fuertes, una estimación. Uno de cada cinco años la última helada viene
      después del 9/12, y la primera antes del 22/02.</p>

      <h3 class="sub">Dónde está la chacra · para el pronóstico</h3>
      <p class="nota">Con la ubicación, Inicio muestra el pronóstico de la semana
      y avisa qué hay a campo si va a helar. Alcanza con dos decimales (un
      kilómetro): no hace falta el punto exacto.</p>
      <div class="fila">
        <div>
          <label>Latitud</label>
          <input type="text" name="latitud" inputmode="decimal" autocomplete="off"
                 value="${esc(h.latitud || "")}" placeholder="-42.07">
        </div>
        <div>
          <label>Longitud</label>
          <input type="text" name="longitud" inputmode="decimal" autocomplete="off"
                 value="${esc(h.longitud || "")}" placeholder="-71.52">
        </div>
      </div>
      <p class="nota"><button type="button" class="enlace" id="ubicacion-telefono">Usar
      la ubicación de este teléfono</button> (si estás en la chacra)</p>
      <button class="principal">Guardar</button>
    </form>
  </div>`;
}

function prepararHeladas() {
  const f = $("#form-heladas");
  if (!f) return;
  const leerForm = () => {
    const c = {};
    CLAVES_HELADA.forEach((k) => { c[k] = f[k].value || ""; });
    return c;
  };
  const verCalculo = () => {
    const c = leerForm();
    const libre = estacionLibre(heladas({ clima: c }));
    const md = (k) => mesDia(c[k]);
    // Lo que no puede ser: la última helada ligera es la que viene después
    // de la última fuerte, y en otoño la ligera llega antes que la fuerte.
    const raro = [];
    // La fuerte tiene que caer dentro del período de la ligera (el borde vale).
    const dentro = (k) => periodosDeHelada(fechaEnTemporada(md(k)), fechaEnTemporada(md(k)),
      heladas({ clima: c })).some((p) => p.tipo === "ligera");
    if (md("primavera_fuerte") && md("primavera_ligera") && !dentro("primavera_fuerte")) {
      raro.push("la última helada fuerte de primavera tendría que ser antes que la última ligera");
    }
    if (md("otono_fuerte") && md("otono_ligera") && !dentro("otono_fuerte")) {
      raro.push("la primera helada fuerte de otoño tendría que ser después que la primera ligera");
    }
    $("#calculo-heladas").innerHTML = (libre
      ? `<b>${libre.dias} días sin heladas</b>, del ${textoMesDia(libre.desde)} al ${textoMesDia(libre.hasta)}`
      : "Con las dos ligeras se calcula la temporada sin heladas.")
      + (raro.length ? `<br><small class="alerta">Revisá: ${raro.join("; ")}.</small>` : "");
    return raro;
  };
  f.addEventListener("input", verCalculo);
  verCalculo();

  $("#heladas-referencia").onclick = () => {
    CLAVES_HELADA.forEach((k) => { f[k].value = fechaEnTemporada(HELADAS_REFERENCIA[k]); });
    verCalculo();
  };

  $("#ubicacion-telefono").onclick = () => {
    if (!navigator.geolocation) return aviso("Este teléfono no da su ubicación.", true);
    navigator.geolocation.getCurrentPosition((pos) => {
      f.latitud.value = pos.coords.latitude.toFixed(2);
      f.longitud.value = pos.coords.longitude.toFixed(2);
    }, () => aviso("No se pudo leer la ubicación (¿la permitiste?).", true),
    { enableHighAccuracy: false, timeout: 15000 });
  };

  f.onsubmit = (e) => {
    e.preventDefault();
    const c = leerForm();
    const u = leerUbicacion(f.latitud.value, f.longitud.value);
    if (u === false) return aviso("La latitud va de −90 a 90 y la longitud de −180 a 180 (la Comarca: −42 y −71).", true);
    c.latitud = u ? String(u.lat) : "";
    c.longitud = u ? String(u.lon) : "";
    if ((c.primavera_ligera && !c.otono_ligera) || (!c.primavera_ligera && c.otono_ligera)) {
      return aviso("Faltan las ligeras: hacen falta la de primavera y la de otoño.", true);
    }
    if (verCalculo().length) return aviso("Hay una fecha que no cierra: revisala.", true);
    guardarConfig({ clima: Object.assign({}, CFG?.clima || {}, c) }, "Heladas y ubicación guardadas ✓");
  };
}

/* ---- El pronóstico de la semana, con las heladas cruzadas con lo plantado ----
   (21/12, idea del análisis de Heirloom, que no lo hace.) Los siete días de
   Open-Meteo (gratis, sin clave), pedidos por la app con la ubicación de la
   chacra redondeada a dos decimales. Se guardan en el teléfono y se piden de
   nuevo cada tres horas: sin señal queda el último.

   El pronóstico es de una grilla de varios kilómetros y en el valle hace
   más frío que lo que dice: contra la estación El Bolsón Aero, la grilla de
   El Hoyo da las mínimas unos 4 °C más altas (calculado el 21/12 con 30 años
   de datos; ver HELADAS_REFERENCIA). Por eso los umbrales van corridos: 4 °C
   en el pronóstico es una helada ligera en el valle (unos 0 °C) y 2 °C, una
   fuerte (unos −2 °C). */
const DIFERENCIA_VALLE = 4;         // °C que el valle está más frío que el pronóstico
const UMBRAL_PUEDE_HELAR = 0 + DIFERENCIA_VALLE;      // ligera en el valle
const UMBRAL_HELADA_FUERTE = -2 + DIFERENCIA_VALLE;   // fuerte: daña también lo que tolera las ligeras
const PRONOSTICO_DURA_MS = 3 * 3600 * 1000;
// Qué trae lo guardado: con la 2 (21/12) llegaron la lluvia y las nubes, con
// la 3 el código del tiempo de cada día (para el dibujito). Lo
// guardado con otra se pide de nuevo.
const PRONOSTICO_VERSION = 3;

// "-42,07" o "-42.07" → número redondeado a dos decimales. Vacío → null; fuera
// de rango → false.
function leerUbicacion(lat, lon) {
  const a = aNumero(lat), b = aNumero(lon);
  if (!String(lat || "").trim() && !String(lon || "").trim()) return null;
  if (!isFinite(a) || !isFinite(b) || Math.abs(a) > 90 || Math.abs(b) > 180) return false;
  return { lat: Math.round(a * 100) / 100, lon: Math.round(b * 100) / 100 };
}
const ubicacionChacra = () => {
  const u = leerUbicacion(CFG?.clima?.latitud, CFG?.clima?.longitud);
  return u || null;
};

let pidiendoPronostico = false;
let pronosticoFallo = 0;            // cuándo falló el último pedido: no insistir enseguida
function traerPronostico() {
  const u = ubicacionChacra();
  if (!u || pidiendoPronostico || !navigator.onLine) return;
  const ya = leer(LS.pronostico, null);
  const mismaUbicacion = ya && ya.lat === u.lat && ya.lon === u.lon && ya.v === PRONOSTICO_VERSION;
  if (mismaUbicacion && Date.now() - ya.pedido < PRONOSTICO_DURA_MS) return;
  if (Date.now() - pronosticoFallo < 10 * 60 * 1000) return;
  pidiendoPronostico = true;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${u.lat}&longitude=${u.lon}`
    + "&daily=temperature_2m_min,temperature_2m_max,precipitation_sum,precipitation_probability_max,cloud_cover_mean,weather_code"
    + "&timezone=auto&forecast_days=7";
  fetch(url).then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((d) => {
    const x = d.daily || {};
    const dias = (x.time || []).map((fecha, i) => ({
      fecha, min: x.temperature_2m_min[i], max: x.temperature_2m_max[i],
      lluvia: x.precipitation_sum?.[i] ?? null,            // mm
      prob: x.precipitation_probability_max?.[i] ?? null,  // %, la más alta del día
      nubes: x.cloud_cover_mean?.[i] ?? null,              // %, promedio del día
      codigo: x.weather_code?.[i] ?? null }));             // código WMO del tiempo del día
    if (!dias.length) throw new Error("sin días");
    escribir(LS.pronostico, { v: PRONOSTICO_VERSION, lat: u.lat, lon: u.lon, pedido: Date.now(), dias });
    redibujarConDatos("inicio");
  }).catch(() => { pronosticoFallo = Date.now(); })
    .finally(() => { pidiendoPronostico = false; });
}

/* Los días que puede helar y qué hay a campo esos días. Cuenta lo que está en
   el bancal (de que va al campo hasta que termina, `tramosDe`) en un sector a
   campo. Con helada ligera en el valle, lo sensible; con fuerte, también lo
   que tolera las ligeras. Lo que resiste no se nombra. */
function heladasDelPronostico(dias, gens = leer(LS.generaciones, []) || []) {
  return dias.filter((d) => d.min != null && d.min <= UMBRAL_PUEDE_HELAR).map((d) => {
    const tipo = d.min <= UMBRAL_HELADA_FUERTE ? "fuerte" : "ligera";
    const expuestas = gens.filter((g) => {
      const t = tramosDe(g);
      if (!t?.campo || t.campo > d.fecha || (t.fin && t.fin < d.fecha)) return false;
      const sectoresDe = [...new Set(lugaresDe(g, gens).map((l) => l.sector))];
      const aCampo = (sectoresDe.length ? sectoresDe : [g.sector]).some((s) => !bajoCubierta(s));
      if (!aCampo) return false;
      const aguanta = FICHAS?.fichas?.[g.cultivo]?.helada || "";
      return aguanta === "sensible" || (tipo === "fuerte" && aguanta === "tolera");
    });
    // Una generación partida se nombra una vez.
    const nombres = [...new Set(expuestas.map((g) => `${g.cultivo} G${g.generacion}`))];
    return { ...d, tipo, nombres };
  });
}

/* El tiempo del día en un dibujito, por el código WMO que manda Open-Meteo
   (lo más significativo del día: si llueve un rato, es lluvia). Sin código,
   por la nubosidad. La nieve va con 🌨️ y no con ❄, que en la app es helada. */
function tiempoDelDia(d) {
  const c = d.codigo;
  if (c == null) {
    if (d.nubes == null) return null;
    return d.nubes < 25 ? ["☀️", "despejado"] : d.nubes < 60 ? ["⛅", "parcialmente nublado"] : ["☁️", "nublado"];
  }
  if (c === 0) return ["☀️", "despejado"];
  if (c === 1) return ["🌤️", "casi despejado"];
  if (c === 2) return ["⛅", "parcialmente nublado"];
  if (c === 3) return ["☁️", "nublado"];
  if (c === 45 || c === 48) return ["🌫️", "niebla"];
  if (c >= 51 && c <= 57) return ["🌦️", "llovizna"];
  if (c >= 61 && c <= 67) return ["🌧️", "lluvia"];
  if (c >= 71 && c <= 77) return ["🌨️", "nieve"];
  if (c >= 80 && c <= 82) return ["🌦️", "chaparrones"];
  if (c === 85 || c === 86) return ["🌨️", "chaparrones de nieve"];
  if (c >= 95) return ["⛈️", "tormenta"];
  return null;
}
// La lluvia como se dice: menos de medio milímetro no se anota.
const textoLluvia = (mm) => (mm == null || mm < 0.5 ? "" : `${num(mm, mm < 10 ? 1 : 0)} mm`);

// Grados enteros, sin «-0».
const grados = (t) => String(Math.round(t) || 0).replace("-", "−");
const NOMBRE_DIA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const diaSemana = (iso) => NOMBRE_DIA[new Date(`${iso}T12:00`).getDay()];

function tarjetaPronostico() {
  if (!CFG?.guarda_clima) return "";
  const u = ubicacionChacra();
  if (!u) {
    return `<div class="tarjeta pronostico">
      <h2>Pronóstico</h2>
      <p class="nota">Cargá dónde está la chacra en Configuración → Heladas y acá
      vas a ver la semana, con aviso si va a helar sobre algo plantado.</p>
    </div>`;
  }
  traerPronostico();
  const p = leer(LS.pronostico, null);
  if (!p || p.lat !== u.lat || p.lon !== u.lon || !p.dias?.length) {
    return `<div class="tarjeta pronostico"><h2>Pronóstico</h2>
      <p class="nota">${navigator.onLine ? "Pidiendo el pronóstico…" : "Sin señal: el pronóstico llega cuando vuelva."}</p></div>`;
  }
  if (!FICHAS) traerFichasTexto();
  const hoyIso = hoy();
  const dias = p.dias.filter((d) => d.fecha >= hoyIso);
  const riesgos = heladasDelPronostico(dias);
  const porFecha = new Map(riesgos.map((r) => [r.fecha, r]));
  const TEXTO = { fuerte: "helada fuerte", ligera: "helada ligera" };
  const conPlantas = riesgos.filter((r) => r.nombres.length);
  const hace = Math.round((Date.now() - p.pedido) / 3600000);
  const conLluvia = dias.some((d) => d.lluvia != null);
  const totalLluvia = dias.reduce((a, d) => a + (d.lluvia || 0), 0);
  return `<div class="tarjeta pronostico">
    <h2>Pronóstico <small>${hace < 1 ? "recién" : `hace ${hace} h`} · Open-Meteo</small></h2>
    <div class="pron-dias">${dias.map((d) => {
      const r = porFecha.get(d.fecha);
      const lluvia = textoLluvia(d.lluvia);
      const tiempo = tiempoDelDia(d);
      const titulo = [r ? TEXTO[r.tipo] : "", tiempo?.[1] || "",
        lluvia ? `${lluvia} de lluvia${d.prob != null ? ` (${d.prob} % de probabilidad)` : ""}` : ""].filter(Boolean).join(" · ");
      return `<div class="pron-dia${r ? ` riesgo-${r.tipo}` : ""}" title="${esc(titulo)}">
        <span>${d.fecha === hoyIso ? "hoy" : diaSemana(d.fecha)}</span>
        ${tiempo ? `<em class="pron-cielo" aria-label="${esc(tiempo[1])}">${tiempo[0]}</em>` : ""}
        <b>${grados(d.min)}°</b><small>${grados(d.max)}°</small>
        ${conLluvia ? `<span class="pron-lluvia${lluvia ? "" : " seca"}">${lluvia ? `💧${esc(lluvia)}` : "—"}${
          lluvia && d.prob != null ? `<br>${d.prob} %` : ""}</span>` : ""}
        ${r ? "<i>❄</i>" : ""}
      </div>`;
    }).join("")}</div>
    ${conLluvia ? `<p class="nota pron-total">En la semana: ${totalLluvia >= 0.5
      ? `<b>${num(totalLluvia, totalLluvia < 10 ? 1 : 0)} mm</b> de lluvia` : "sin lluvia"}.
      El porcentaje es la probabilidad de que llueva ese día.</p>` : ""}
    ${conPlantas.length ? `<div class="aviso-heladas">${conPlantas.map((r) =>
      `<b class="aviso-helada">❄ ${diaSemana(r.fecha)} ${diaMes(r.fecha)}, ${TEXTO[r.tipo]}
        (pronóstico ${grados(r.min)} °C, en el valle unos ${grados(r.min - DIFERENCIA_VALLE)} °C):</b>
       ${esc(r.nombres.join(", "))} ${r.nombres.length > 1 ? "están" : "está"} a campo.`).join("<br>")}
       <br><small>Si se puede, cubrir con manta antiheladas. El pronóstico es de una grilla
       de kilómetros; en el valle hace unos ${DIFERENCIA_VALLE} °C menos (comparado con la
       estación de El Bolsón).</small></div>`
      : riesgos.length ? `<p class="nota">❄ Puede helar ${riesgos.map((r) => diaSemana(r.fecha)).join(", ")}, pero no
       hay nada sensible a campo esos días.</p>` : ""}
  </div>`;
}
