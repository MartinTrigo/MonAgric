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

/* Un punto de partida para la Comarca: las fechas que Tica tenía cargadas en
   Heirloom. En diez años de datos históricos para El Hoyo, la última helada
   ligera de primavera cayó a mediados de octubre la mitad de los años, pero
   llegó al 31/10 (2022) y al 2/11 (2023): para un tomate importa el año malo.
   Cada chacra las ajusta con lo que conoce de su lugar. */
const HELADAS_REFERENCIA = {
  primavera_fuerte: "10-15", primavera_ligera: "11-10",
  otono_ligera: "03-06", otono_fuerte: "04-10",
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
      las de referencia de la Comarca</button> (las que Tica usaba en Heirloom) y
      ajustalas. En los últimos diez años, en El Hoyo, la última helada ligera
      llegó al 31/10 (2022) y al 2/11 (2023).</p>
      <button class="principal">Guardar las heladas</button>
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

  f.onsubmit = (e) => {
    e.preventDefault();
    const c = leerForm();
    if ((c.primavera_ligera && !c.otono_ligera) || (!c.primavera_ligera && c.otono_ligera)) {
      return aviso("Faltan las ligeras: hacen falta la de primavera y la de otoño.", true);
    }
    if (verCalculo().length) return aviso("Hay una fecha que no cierra: revisala.", true);
    guardarConfig({ clima: Object.assign({}, CFG?.clima || {}, c) }, "Heladas guardadas ✓");
  };
}
