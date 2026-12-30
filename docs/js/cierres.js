// js/cierres.js       — AMA Producción
//
// Terminar una generación (12/11): se cosechó entera, o se perdió o se
// levantó antes (se fue en flor, plaga, malezas, no germinó…). El cierre
// guarda cómo terminó; LOS KILOS SALEN DE COSECHAS (repartirCosechas, 30/12), y
// con ellos el rinde logrado: kilos contra lo que se esperaba de esos bancales. Esa medida no
// depende de fechas: el Hakusai que se cosechó antes porque se fue en flor
// parecía un éxito en «Cosecha a hoy» (135 kg contra 0 esperados a esa fecha)
// y en realidad había dado menos de lo que tenía que dar.
//
// Los cierres viven en la hoja Cierres y llegan con ?seguimiento=1. Reabrir
// una generación es borrar su cierre.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos.

const COSECHA_COMPLETA = "Cosecha completa";
const MOTIVOS_CIERRE = [COSECHA_COMPLETA, "Se fue en flor", "Plaga o enfermedad", "Malezas",
  "No germinó o falló el almácigo", "Helada o clima", "Otro motivo"];

/* Por qué dio lo que dio (30/12, v148, pedido de Martín). Pocos kilos pueden
   querer decir cosas opuestas: el Mix rindió y no se vendió; el Pak choi
   floreció. Dos preguntas al terminar cualquier generación:
   - ¿Quedó algo bueno sin cosechar? A ojo, en partes y NUNCA en kilos: no se
     suma a nada. Separa lo que el bancal dio de lo que se llevó.
   - ¿Qué lo explica? Una causa y otra optativa, en grupos que llevan a
     decisiones distintas (vender o plantar menos, cambiar el manejo, corregir
     la cuenta). Se anota lo que se ve; la app pone al lado los días en bandeja
     y las heladas. Con menos de RINDE_BAJO % la causa es obligatoria.
   Va en las observaciones del cierre, con marcas, sin tocar el servicio ni
   «¿Cómo terminó?»: el bancal se usó el ciclo entero y pesa entero. */
const RINDE_BAJO = 70;
const MARCA_POCO = "Rindió poco: ";          // la de la v145: se sigue leyendo
const MARCAS_CIERRE = [["quedo", "Quedó sin cosechar: "], ["causa", "Causa: "], ["tambien", "También: "], ["causa", MARCA_POCO]];
const QUEDO = ["Nada", "Un poco", "La mitad", "Más de la mitad", "No sé"];
const CAUSAS_CIERRE = [
  { grupo: "No se vendió o no se llegó a cosechar", causas: ["Faltó venta", "Faltó tiempo para cosechar", "Se plantó de más"] },
  { grupo: "El cultivo no dio", causas: ["Floreció", "Tamaño chico", "Pocas plantas o fallas", "Plaga o enfermedad", "Malezas",
    "Falta de riego", "Falta de fertilidad", "Helada o clima"] },
  { grupo: "La cuenta estaba mal", causas: ["Se esperaba demasiado", "Faltan cosechas por cargar"] },
];
const NO_SE = "No sé";
const CAUSA_DEL_MOTIVO = { "Se fue en flor": "Floreció", "Plaga o enfermedad": "Plaga o enfermedad",
  "Malezas": "Malezas", "Helada o clima": "Helada o clima" };
function grupoDeCausa(causa) {
  if (causa === "Quedó sin cosechar o sin vender") return CAUSAS_CIERRE[0].grupo;   // de la v145
  return (CAUSAS_CIERRE.find((g) => g.causas.includes(causa)) || { grupo: "Sin causa conocida" }).grupo;
}
// Observaciones → { quedo, causa, tambien, notas }, y al revés. Las marcas van
// adelante; lo primero que no es una marca ya son las notas de la persona.
function leerCausas(observaciones) {
  const res = { quedo: "", causa: "", tambien: "", notas: "" };
  const partes = String(observaciones || "").split(" · ");
  while (partes.length) {
    const m = MARCAS_CIERRE.find(([k, marca]) => !res[k] && partes[0].startsWith(marca));
    if (!m) break;
    res[m[0]] = partes.shift().slice(m[1].length);
  }
  res.notas = partes.join(" · ");
  return res;
}
const escribirCausas = (v) => MARCAS_CIERRE.slice(0, 3).map(([k, marca]) => (v[k] ? marca + v[k] : ""))
  .concat(v.notas || "").filter(Boolean).join(" · ");
const quedoEnElCampo = (q) => !!q && q !== "Nada" && q !== NO_SE;

// Qué generación se está terminando en la pantalla ("cultivo|generación").
let cierreAbierto = "";
// De qué cierre ya hecho se está anotando la causa (su id).
let anotandoCierre = "";

/* Los cierres que valen ahora: los del servicio y, encima, lo de este
   teléfono que el servicio todavía no puede tener —lo que espera en la cola
   y lo enviado en los últimos diez minutos (el servicio recuerda su
   respuesta unos minutos)—. Lo mismo con los cierres borrados (reabrir).
   Pasado ese rato manda la planilla: un cierre que otro teléfono reabrió no
   se queda pegado acá. Devuelve un mapa por "cultivo|generación"; si hubiera
   dos de la misma, vale el último. */
let cierresMemo = { seg: null, cola: -1, enviados: -1, cuando: 0, mapa: new Map(), fallidas: [] };
function cierresVigentes() {
  const seg = seguimiento();
  const m = cierresMemo;
  if (m.seg === seg && seg && m.cola === pendientes.length && m.enviados === enviados.length
      && Date.now() - m.cuando < 60000) return m.mapa;
  const hace10 = Date.now() - 10 * 60000;
  const recientes = pendientes.concat(enviados.filter((r) => Date.parse(r.enviado_en || "") > hace10));
  const borrados = new Set(recientes
    .filter((r) => r.tipo === "registro_borrar" && r.datos && r.datos.hoja === "cierres")
    .map((r) => String(r.datos.id)));
  const delServicio = (seg && seg.cierres) || [];
  const yaEstan = new Set(delServicio.map((c) => String(c.id)));
  const locales = recientes.filter((r) => r.tipo === "cierres" && !yaEstan.has(String(r.id)))
    .map((r) => ({ id: String(r.id), fecha: r.datos.fecha, cultivo: r.datos.cultivo,
                   generacion: Number(r.datos.generacion) || 1, motivo: r.datos.motivo || "",
                   kg: Number(r.datos.kg) || 0, observaciones: r.datos.observaciones || "",
                   perdida: r.datos.perdida || "" }));
  // Las causas anotadas después (registro_editar): la última de cada cierre.
  const corregidos = new Map(recientes
    .filter((r) => r.tipo === "registro_editar" && r.datos && r.datos.hoja === "cierres")
    .sort((a, b) => String(a.enviado_en || "9").localeCompare(String(b.enviado_en || "9")))
    .map((r) => [String(r.datos.id), r.datos.datos]));
  const mapa = new Map(), fallidas = [];
  delServicio.concat(locales).map((c) => (corregidos.has(String(c.id))
    ? { ...c, observaciones: corregidos.get(String(c.id)).observaciones } : c)).forEach((c) => {
    if (borrados.has(String(c.id))) return;
    if (esSiembraFallida(c)) fallidas.push(c);
    else mapa.set(claveGen(c.cultivo, c.generacion), c);
  });
  cierresMemo = { seg, cola: pendientes.length, enviados: enviados.length, cuando: Date.now(), mapa, fallidas };
  return mapa;
}

/* ---- Siembras que fallaron (23/12) ----
   Una siembra que no germinó o se la comió el yuyo se saca del plan (la
   generación vuelve a estar por sembrar, con su mismo número) pero tiene que
   seguir contando en «Siembras logradas»: al borrarlas, el reloj daba 100 %.
   Se guardan en la hoja Cierres, que el servicio ya sabe guardar y devolver,
   con dos marcas para que no se confundan con el cierre de una generación
   viva: el motivo empieza con «Siembra fallida:» y la generación va en
   NEGATIVO (la G1 es -1), así tampoco apaga el stock de la G1 nueva. No
   suman kilos ni ocupan bancal. */
const MARCA_FALLIDA = "Siembra fallida: ";
const MOTIVOS_FALLO = ["No germinó", "Malezas", "Plaga o enfermedad", "Helada o clima",
  "Se pasó en la bandeja", "Otro motivo"];
const esSiembraFallida = (c) => String(c.motivo || "").startsWith(MARCA_FALLIDA);

// Las que se contaron como fallidas: [{ id, cultivo, generacion, motivo, fecha, sembrada }]
function siembrasFallidas() {
  cierresVigentes();
  return cierresMemo.fallidas.map(deFallida);
}
const deFallida = (c) => ({
  id: String(c.id), cultivo: c.cultivo, generacion: Math.abs(Number(c.generacion)) || 1,
  motivo: String(c.motivo).slice(MARCA_FALLIDA.length), fecha: c.perdida || c.fecha, aparte: true,
  sembrada: (String(c.observaciones || "").match(/sembrada el (\d{4}-\d{2}-\d{2})/i) || [])[1] || "",
});

/* Las siembras que todavía pueden fallar: no fueron de la bandeja al bancal
   (eso ya es perder un cultivo: se termina en Cosechas) ni dieron kilos. */
function puedeFallar(s, gens = leer(LS.generaciones, []) || []) {
  const c = cierreDe(s);
  if (c && (Number(c.kg) > 0 || c.motivo === COSECHA_COMPLETA)) return false;
  if (filasDe("trasplantes").concat(filasLocales("trasplantes"))
    .some((t) => String(t["Siembra origen"]) === s.id)) return false;
  if (/directa/i.test(s.tipo || "") || s.repeticion) return true;
  return !gens.some((g) => g.trasplantada_el && claveGen(g.cultivo, g.generacion) === claveGen(s.cultivo, s.generacion));
}
const siembraDeFila = (f) => ({ id: String(f.Id), cultivo: f.Cultivo, generacion: Number(f["Generación"]) || 1,
                                tipo: f.Tipo || "", fecha: fechaDeFila(f), plantines: aNumero(f.Plantines) || 0, repeticion: f["Repetición"] || "" });
function siembrasQuePuedenFallar() {
  const vistas = new Set();
  return filasDe("siembras").map(siembraDeFila)
    .concat(almacigosPendientes().filter((s) => !pendientes.some((r) => String(r.id) === s.id)))
    .filter((s) => s.id && s.cultivo && !vistas.has(s.id) && vistas.add(s.id))
    .filter((s) => puedeFallar(s))
    .sort((a, b) => a.cultivo.localeCompare(b.cultivo, "es") || a.generacion - b.generacion);
}

// Lo que se manda: la siembra sale (queda copia en Cambios), entra la
// fallida, y se va el cierre viejo de esa generación si era por lo mismo.
function registrosDeFallo(s, motivo, cierre, quedaOtra) {
  const lista = [
    { tipo: "cierres", datos: { fecha: hoy(), cultivo: s.cultivo, generacion: -s.generacion,
        motivo: MARCA_FALLIDA + motivo, kg: 0, perdida: hoy(), operador: leer(LS.nombre, ""),
        observaciones: `Era la G${s.generacion}, sembrada el ${s.fecha}.` } },
    { tipo: "registro_borrar", datos: { hoja: "siembras", id: s.id } },
  ];
  if (cierre && !quedaOtra) lista.push({ tipo: "registro_borrar", datos: { hoja: "cierres", id: String(cierre.id) } });
  return lista;
}

// Qué siembra se está marcando, y si la tarjeta de Siembras está abierta.
let falloAbierto = "", tarjetaFalloAbierta = false;

const puedeMarcarFallo = () => !!(CFG?.cierres && CFG?.corregir);
const motivosDeFallo = (id) => `<div class="fallo-motivos">
    <p class="nota">¿Qué le pasó?</p>
    <div class="chips-nombres">${MOTIVOS_FALLO.map((m) => `<button type="button" class="chip-nombre"
      data-fallo-motivo="${esc(m)}" data-fallo-id="${esc(id)}">${esc(m)}</button>`).join("")}</div>
  </div>`;

function tarjetaFallo() {
  if (!puedeMarcarFallo()) return "";
  if (!tarjetaFalloAbierta) {
    return `<div><button type="button" class="ir-a-buscar" data-fallo-tarjeta>&#129344; ¿Falló una siembra?</button></div>`;
  }
  const lista = siembrasQuePuedenFallar();
  return `<div class="tarjeta">
    <h2>&#129344; ¿Qué siembra falló?</h2>
    <p class="nota">Tocá la siembra y después el motivo. Esa generación vuelve a quedar por sembrar,
      y la falla queda contada en «Siembras logradas». Lo que se perdió después de trasplantar se termina en Cosechas.</p>
    ${lista.length ? `<div class="lista-scroll">${lista.map((s) => `<div class="registro elegible${
      falloAbierto === s.id ? " elegida" : ""}" role="button" tabindex="0" data-fallo="${esc(s.id)}">
        <div><div class="detalle">${esc(s.cultivo)} <span class="gen">G${s.generacion}</span></div>
          <div class="cuando">sembrada ${fechaCorta(s.fecha)}${/directa/i.test(s.tipo) ? " · directa" : s.plantines ? ` · ${num(s.plantines)} plantines` : ""}</div></div>
      </div>${falloAbierto === s.id ? motivosDeFallo(s.id) : ""}`).join("")}</div>`
      : `<p class="nota">No hay siembras que todavía no hayan ido al campo.</p>`}
    <button type="button" class="secundario" data-fallo-tarjeta>Cerrar</button>
  </div>`;
}

function prepararFallos() {
  document.querySelectorAll("[data-fallo-tarjeta]").forEach((b) => {
    b.onclick = () => {
      tarjetaFalloAbierta = !tarjetaFalloAbierta;
      falloAbierto = "";
      render(vistaActual, true);
    };
  });
  document.querySelectorAll("[data-fallo]").forEach((b) => {
    const abrir = () => {
      falloAbierto = falloAbierto === b.dataset.fallo ? "" : b.dataset.fallo;
      registroEditando = "";
      render(vistaActual, true);
    };
    b.onclick = abrir;
    if (b.tagName !== "BUTTON") {
      b.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } };
    }
  });
  document.querySelectorAll("[data-fallo-motivo]").forEach((b) => {
    b.onclick = () => {
      const s = siembrasQuePuedenFallar().find((x) => x.id === b.dataset.falloId);
      if (!s) return aviso("Esa siembra ya no está en la lista.", true);
      const motivo = b.dataset.falloMotivo;
      if (!confirm(`${s.cultivo} G${s.generacion}, sembrada el ${fechaCorta(s.fecha)}: ${motivo.toLowerCase()}.`
        + "\n¿La marco como fallida?")) return;
      const quedaOtra = filasDe("siembras").map(siembraDeFila)
        .some((x) => x.id !== s.id && claveGen(x.cultivo, x.generacion) === claveGen(s.cultivo, s.generacion));
      encolarVarios(registrosDeFallo(s, motivo, cierreDe(s), quedaOtra), "Siembra fallida registrada ✓");
      tocarUltimos("siembras", s.id, null);
      falloAbierto = "";
      render(vistaActual, true);
    };
  });
  document.querySelectorAll("[data-quitar-fallida]").forEach((b) => {
    b.onclick = () => {
      if (!confirm("¿Dejar de contarla como fallida? La siembra no vuelve sola: si estaba bien, hay que cargarla de nuevo.")) return;
      const id = b.dataset.quitarFallida;
      if (pendientes.some((r) => String(r.id) === id)) {
        pendientes = pendientes.filter((r) => String(r.id) !== id);
        guardarCola(); refrescarEstado(); aviso("Ya no se cuenta ✓");
      } else guardarRegistro("registro_borrar", { hoja: "cierres", id }, "Ya no se cuenta ✓");
      render(vistaActual, true);
    };
  });
}

// El cierre de una generación del plan (o de {cultivo, generacion}), o null.
const cierreDe = (g) => cierresVigentes().get(claveGen(g.cultivo, g.generacion)) || null;

// ==========================================================
// LAS CUENTAS (sin pantalla; probadas en pruebas.html)
// ==========================================================

/* Los kilos de cada generación salen de COSECHAS (30/12, pedido de Martín).
   Antes se escribían al terminarla, de memoria, y no coincidían: el nabo de
   Tica cerró con 256,5 kg cuando se habían cosechado 129. Lo escrito en
   cierres viejos queda en la planilla y no se lee.

   La cosecha que dice de qué generación es va entera a esa. La que no, se
   reparte entre las del mismo cultivo que podían estar dándola ese día:
   en el campo, sin terminar, en el bancal anotado si lo hay y con al menos el
   80 % de sus días a cosecha (si ninguna llega, la mitad; si no, la más vieja). Si queda más
   de una, según su superficie, y se marca como repartido: es una estimación.
   El total del cultivo es siempre exacto: ningún kilo cuenta dos veces.

   filas: [{ cultivo, fecha, kg, generacion, sector, bancales: [..] }].
   Devuelve { porGen: Map(clave → { kg, repartido }), sueltos }: sueltos son los
   kilos de cultivos sin ninguna generación en el campo. */
function repartirCosechas(filas, gens, cierres) {
  const infos = new Map();
  gens.forEach((g) => {
    const t = esSembrada(g) ? tramosDe(g) : null;
    if (!t || !t.real.campo) return;
    const clave = claveGen(g.cultivo, g.generacion), previsto = t.sinCierre || t;
    const x = infos.get(clave) || { clave, k: claveArea(g.cultivo), enCampo: "", dias: 0, m2: 0, lugares: new Set(),
                                    cerrada: (cierres.get(clave) || {}).fecha || "" };
    if (!x.enCampo || t.real.campo < x.enCampo) x.enCampo = t.real.campo;
    x.dias = Math.max(x.dias, diasEntre(previsto.campo, previsto.inicioCosecha) || 0);
    x.m2 += (Number(g.camas) || 0) * (bancalM2(g.sector) || 1);
    lugaresDe(g, gens).forEach((l) => x.lugares.add(`${claveArea(l.sector)}|${Number(l.bancal)}`));
    infos.set(clave, x);
  });
  // Terminada con cosecha completa: maduró antes de su cierre, diga lo que diga
  // el catálogo (105 días para un Hakusai que se cosechó a los 43).
  infos.forEach((x, clave) => {
    if (x.cerrada && cierres.get(clave).motivo === COSECHA_COMPLETA) {
      x.dias = Math.min(x.dias, Math.max(0, diasEntre(x.enCampo, x.cerrada)));
    }
  });
  const porGen = new Map();
  let sueltos = 0;
  const sumar = (clave, kg, repartido) => {
    const x = porGen.get(clave) || { kg: 0, repartido: 0 };
    x.kg += kg;
    if (repartido) x.repartido += kg;
    porGen.set(clave, x);
  };
  // Se queda con los que cumplen, si alguno cumple.
  const siHay = (lista, cumple) => { const l = lista.filter(cumple); return l.length ? l : lista; };
  filas.forEach((f) => {
    const kg = Number(f.kg) || 0;
    if (!kg) return;
    if (Number(f.generacion) > 0) { sumar(claveGen(f.cultivo, f.generacion), kg, false); return; }
    const k = claveArea(f.cultivo);
    let quien = [...infos.values()].filter((x) => x.k === k && x.enCampo <= f.fecha);
    if (!quien.length) { sueltos += kg; return; }
    const abiertas = quien.filter((x) => !x.cerrada || f.fecha <= x.cerrada);
    if (abiertas.length) quien = abiertas;
    else {
      // Cargada después de terminar todas: es de la última que se cerró.
      const ultima = quien.map((x) => x.cerrada).sort().pop();
      quien = quien.filter((x) => x.cerrada === ultima);
    }
    if (f.sector && f.bancales && f.bancales.length) {
      quien = siHay(quien, (x) => f.bancales.some((b) => x.lugares.has(`${claveArea(f.sector)}|${Number(b)}`)));
    }
    // Primero las que ya estaban cerca de su fecha: el brócoli del 17/12 era de
    // la G1 (78 de 80 días), no también de la G2 y la G3 (58 y 51).
    const con = (parte) => quien.filter((x) => diasEntre(x.enCampo, f.fecha) >= x.dias * parte);
    const maduras = con(0.8).length ? con(0.8) : con(0.5);
    if (maduras.length) quien = maduras;
    else {
      const vieja = quien.map((x) => x.enCampo).sort()[0];
      quien = quien.filter((x) => x.enCampo === vieja);
    }
    const total = quien.reduce((a, x) => a + x.m2, 0);
    quien.forEach((x) => sumar(x.clave, kg * (total ? x.m2 / total : 1 / quien.length), quien.length > 1));
  });
  porGen.forEach((x) => { x.kg = Math.round(x.kg * 100) / 100; x.repartido = Math.round(x.repartido * 100) / 100; });
  return { porGen, sueltos };
}

/* Las cosechas de la temporada para repartir: la copia entera del teléfono con
   lo que falta enviar. Sin copia (servicio viejo, primera vez), lo que mandó
   el servicio: los kilos con generación, y los sin asignar por semana. */
function cosechasDeLaTemporada(seg) {
  const desde = (seg && seg.desde) || CFG?.temporada?.inicio || "", hasta = (seg && seg.hasta) || "9";
  const deFila = (f) => ({ cultivo: f.Cultivo, fecha: fechaDeFila(f), kg: aNumero(f.Kg) || 0,
    generacion: Number(f["Generación"]) || 0, sector: f.Sector || "",
    bancales: String(f.Bancales || "").split(/[^0-9]+/).filter(Boolean).map(Number) });
  const locales = filasLocales("cosechas").map(deFila);
  const sirve = (f) => f.fecha && f.fecha >= desde && f.fecha < hasta && f.fecha <= hoy();
  if (hayCopia("cosechas") || !seg) return locales.concat(filasDe("cosechas").map(deFila)).filter(sirve);
  const total = {}, filas = [];
  (seg.cosechas || []).forEach(([, c, kg]) => { total[claveArea(c)] = (total[claveArea(c)] || 0) + Number(kg); });
  Object.entries(seg.kg_generacion || {}).forEach(([clave, kg]) => {
    const [cultivo, generacion] = clave.split("|");
    filas.push({ cultivo, fecha: hoy(), kg, generacion: Number(generacion) });
  });
  (seg.cosechas || []).forEach(([lunes, cultivo, kg]) => {
    const k = claveArea(cultivo), sin = Number((seg.kg_sin_asignar || {})[k]) || 0;
    const fin = sumarDias(lunes, 6);
    if (sin && total[k]) filas.push({ cultivo, fecha: fin < hoy() ? fin : hoy(), kg: Number(kg) * sin / total[k], generacion: 0 });
  });
  return filas.concat(locales.filter(sirve));
}

const repartoDeHoy = (gens, cierres) => repartirCosechas(cosechasDeLaTemporada(seguimiento()), gens, cierres);

// Los cierres con los kilos que dicen las cosechas, no los que se escribieron.
function conKilosDeCosechas(cierres, reparto) {
  return new Map([...cierres].map(([clave, c]) => {
    const x = reparto.porGen.get(clave) || { kg: 0, repartido: 0 };
    return [clave, { ...c, kg: x.kg, repartido: x.repartido }];
  }));
}

const NO_GERMINO = "No germinó o falló el almácigo";

/* Dónde se perdió una generación terminada (20/11): no es lo mismo perder
   una bandeja que un bancal a punto de cosechar. */
const ETAPAS_PERDIDA = {
  completa: "cosecha completa",
  siembra: "se perdió en la siembra",
  campo: "se perdió en el campo, antes de cosechar",
  cosecha: "se perdió en cosecha",
};

/* Rinde logrado: de las generaciones terminadas, los kilos que dieron contra
   los que se esperaban de sus bancales (ventanasDeCosecha: bancales × m² ×
   rinde). Una fila por generación terminada, con los días que faltaban para
   el fin de cosecha previsto si no fue una cosecha completa. Las que no
   tienen kilos esperados (sin rinde cargado) se listan pero no entran en el
   porcentaje.

   Dos porcentajes (20/11):
   - pctPlan: contra todo lo esperado. Una bandeja que no germinó pesa lo
     mismo que un bancal que se perdió antes de cosechar.
   - pct (el del reloj): PONDERADO por los días de bancal que la generación
     alcanzó a usar. Lo que se perdió en la bandeja no ocupó bancal y no pesa
     acá (va a «Siembras logradas»); lo que se perdió a mitad de ciclo pesa
     la mitad. Una cosecha completa pesa entera aunque haya terminado antes:
     si no, el Hakusai cosechado a los 43 de 105 días daba 229 %.
   El día de la pérdida es «Se perdió» si se cargó; si no, la fecha del
   cierre. */
function rindeLogrado(ventanas, cierres) {
  const filas = [];
  cierres.forEach((c) => {
    const suyas = ventanas.filter((v) => claveGen(v.cultivo, v.generacion) === claveGen(c.cultivo, c.generacion));
    const esperado = suyas.reduce((a, v) => a + v.kg, 0);
    const bancales = suyas.reduce((a, v) => a + v.camas, 0);
    const hasta = suyas.map((v) => v.hasta).sort().pop() || "";
    const kg = Number(c.kg) || 0;
    const completa = c.motivo === COSECHA_COMPLETA;
    const seFue = (c.perdida && c.perdida <= c.fecha) ? c.perdida : c.fecha;
    const faltaban = hasta && !completa ? diasEntre(seFue, hasta) : 0;
    // Los días de bancal: desde que llegó al campo hasta que se perdió.
    const enCampo = suyas.map((v) => v.enCampo).filter(Boolean).sort()[0] || "";
    const ciclo = Math.max(0, ...suyas.map((v) => Number(v.ciclo) || 0));
    const aCosecha = Math.max(0, ...suyas.map((v) => (Number(v.ciclo) || 0) - (Number(v.dias) || 0)));
    const usados = enCampo ? Math.max(0, diasEntre(enCampo, seFue)) : 0;
    const peso = completa ? 1 : !enCampo ? 0 : ciclo ? Math.min(1, usados / ciclo) : 1;
    const etapa = completa ? "completa"
      : (!enCampo || c.motivo === NO_GERMINO) ? "siembra"
      : usados < aCosecha ? "campo" : "cosecha";
    filas.push({ id: c.id, cultivo: c.cultivo, generacion: c.generacion, motivo: c.motivo, fecha: c.fecha,
                 seFue, kg, repartido: Number(c.repartido) || 0, esperado, bancales, pct: esperado ? (kg / esperado) * 100 : null,
                 faltaban: faltaban > 0 ? faltaban : 0, perdida: kg === 0,
                 etapa, usados, ciclo, peso, ponderado: esperado * peso,
                 ...leerCausas(c.observaciones),
                 causa: leerCausas(c.observaciones).causa || CAUSA_DEL_MOTIVO[c.motivo] || "",
                 // Dice que se cosechó entera y no hay cosechas: falta un dato, no rindió 0 %.
                 sinCosechas: completa && !kg });
  });
  filas.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const conPlan = filas.filter((f) => f.esperado > 0 && !f.sinCosechas);
  const esperadoPlan = conPlan.reduce((a, f) => a + f.esperado, 0);
  const esperado = conPlan.reduce((a, f) => a + f.ponderado, 0);
  const kg = conPlan.reduce((a, f) => a + f.kg, 0);
  const motivos = {};
  filas.filter((f) => f.motivo !== COSECHA_COMPLETA).forEach((f) => {
    const m = motivos[f.motivo] || (motivos[f.motivo] = { motivo: f.motivo, generaciones: 0, faltaron: 0 });
    m.generaciones++;
    m.faltaron += Math.max(0, f.esperado - f.kg);
  });
  // Por cultivo, el que menos rindió primero; solo lo que ocupó bancal.
  const cultivos = new Map();
  conPlan.filter((f) => f.ponderado > 0).forEach((f) => {
    const k = claveArea(f.cultivo);
    const x = cultivos.get(k) || { cultivo: f.cultivo, kg: 0, esperado: 0, quedo: [] };
    if (quedoEnElCampo(f.quedo)) x.quedo.push([f.generacion, f.quedo]);
    x.kg += f.kg; x.esperado += f.ponderado;
    cultivos.set(k, x);
  });
  const porCultivo = [...cultivos.values()].map((x) => ({ ...x, pct: (x.kg / x.esperado) * 100 }))
    .sort((a, b) => a.pct - b.pct);
  // Las completas que rindieron poco, por la causa que se anotó.
  const causas = {};
  conPlan.filter((f) => f.etapa === "completa" && f.pct < RINDE_BAJO).forEach((f) => {
    const causa = f.causa || "Sin anotar";
    const m = causas[causa] || (causas[causa] = { causa, generaciones: 0, faltaron: 0 });
    m.generaciones++;
    m.faltaron += f.esperado - f.kg;
  });
  return { filas, porCultivo, rindieronPoco: Object.values(causas).sort((a, b) => b.faltaron - a.faltaron),
           esperado, kg, pct: esperado ? (kg / esperado) * 100 : null,
           esperadoPlan, pctPlan: esperadoPlan ? (kg / esperadoPlan) * 100 : null,
           // Las que se perdieron sin llegar a usar bancal: pesan cero acá.
           sinBancal: conPlan.filter((f) => f.peso === 0).length,
           motivos: Object.values(motivos).sort((a, b) => b.faltaron - a.faltaron) };
}

/* ¿Rinden todos igual, o unos pocos mueven la aguja? (30/12, v149, pedido de
   Martín). El promedio no lo dice: 59 % puede ser todos en 59 o la mitad en 20
   y la mitad en 100. Va por cultivo y no por generación, porque el total del
   cultivo es exacto y el de cada generación a veces es un reparto.
   - pocos: los menos cultivos posibles que juntan el 70 % de los kilos que
     faltaron. `sin` es el rinde de los demás.
   - tipo «pocos»: son la mitad o menos y sin ellos el rinde sube 15 puntos o
     más. «parejo»: el desvío, pesado por lo esperado, es de 15 puntos o menos.
     Si no, «varios». Los cortes son a ojo, como los de los colores.
   Con menos de tres cultivos no hay reparto que mirar: null. */
const REPARTO = { junta: 70, sube: 15, parejo: 15 };
function repartoDelRinde(porCultivo) {
  if (porCultivo.length < 3) return null;
  const suma = (l, k) => l.reduce((a, x) => a + x[k], 0);
  const kg = suma(porCultivo, "kg"), esperado = suma(porCultivo, "esperado"), pct = (kg / esperado) * 100;
  const conFalta = porCultivo.map((x) => ({ ...x, falta: Math.max(0, x.esperado - x.kg) }))
    .filter((x) => x.falta > 0).sort((a, b) => b.falta - a.falta);
  const faltan = suma(conFalta, "falta");
  const pocos = [];
  while (pocos.length < conFalta.length && suma(pocos, "falta") < faltan * REPARTO.junta / 100) pocos.push(conFalta[pocos.length]);
  const otroEsperado = esperado - suma(pocos, "esperado");
  const sin = otroEsperado > 0 ? ((kg - suma(pocos, "kg")) / otroEsperado) * 100 : null;
  const desvio = Math.sqrt(porCultivo.reduce((a, x) => a + x.esperado * (x.pct - pct) ** 2, 0) / esperado);
  const tipo = desvio <= REPARTO.parejo ? "parejo"
    : pocos.length && pocos.length <= porCultivo.length / 2 && sin !== null && sin - pct >= REPARTO.sube ? "pocos" : "varios";
  return { tipo, pct, faltan, desvio, sin, pocos: pocos.map((x) => x.cultivo),
           parte: faltan ? (suma(pocos, "falta") / faltan) * 100 : 0,
           min: Math.min(...porCultivo.map((x) => x.pct)), max: Math.max(...porCultivo.map((x) => x.pct)) };
}

/* Siembras logradas (20/11): de las generaciones sembradas, cuántas llegaron
   al campo. Mide el manejo de las siembras y los almácigos, aparte del
   rinde de los bancales.
   - Lograda: llegó al bancal (trasplantada, o sembrada directo en él).
   - Fallida: se terminó sin llegar al campo, o con «No germinó».
   - Las que siguen en bandeja no cuentan todavía: no se sabe.
   Una generación partida en bancales separados es una sola siembra. Las
   resiembras se cuentan aparte: la generación se salvó, pero la siembra
   pidió una segunda vuelta. `aparte` son las que se marcaron como fallidas y
   ya no están en el plan (siembrasFallidas). */
function siembrasLogradas(gens, cierres, resiembras = [], aparte = []) {
  const juntas = new Map();
  gens.forEach((g) => {
    if (!esSembrada(g)) return;
    const t = tramosDe(g);
    if (!t) return;
    const k = claveGen(g.cultivo, g.generacion);
    const x = juntas.get(k) || { clave: k, cultivo: g.cultivo, generacion: Number(g.generacion) || 1,
                                 enCampo: "", sembrada: t.real.siembra || "" };
    if (t.real.campo && (!x.enCampo || t.real.campo < x.enCampo)) x.enCampo = t.real.campo;
    juntas.set(k, x);
  });
  const logradas = [], fallidas = [], enBandeja = [];
  juntas.forEach((x, k) => {
    const c = cierres.get(k);
    if (c && (c.motivo === NO_GERMINO || !x.enCampo)) fallidas.push({ ...x, motivo: c.motivo, fecha: c.perdida || c.fecha });
    else if (x.enCampo) logradas.push(x);
    else enBandeja.push(x);
  });
  fallidas.push(...aparte);
  fallidas.sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
  const vistas = new Set();
  const resembradas = resiembras.filter((r) => {
    const k = claveGen(r.cultivo, r.generacion);
    if (!juntas.has(k) || vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });
  const definidas = logradas.length + fallidas.length;
  return { logradas: logradas.length, fallidas, enBandeja: enBandeja.length, resembradas,
           sembradas: juntas.size + aparte.length, pct: definidas ? (logradas.length / definidas) * 100 : null };
}

/* Las generaciones sembradas que siguen abiertas, una por número (las partes
   de una generación partida se juntan). Con dónde están: en el campo desde
   cuándo, o todavía en bandeja. */
function generacionesAbiertas(gens, cierres) {
  const juntas = new Map();
  gens.forEach((g) => {
    if (!esSembrada(g)) return;
    const k = claveGen(g.cultivo, g.generacion);
    if (cierres.has(k)) return;
    const t = tramosDe(g);
    if (!t) return;
    const x = juntas.get(k) || { clave: k, cultivo: g.cultivo, generacion: Number(g.generacion) || 1,
                                 camas: 0, sembrada: t.real.siembra || "", enCampo: "", hasta: "" };
    x.camas += Number(g.camas) || 0;
    if (t.real.campo && (!x.enCampo || t.real.campo < x.enCampo)) x.enCampo = t.real.campo;
    if (t.fin > x.hasta) x.hasta = t.fin;
    juntas.set(k, x);
  });
  return [...juntas.values()].sort((a, b) =>
    String(a.enCampo || "9").localeCompare(String(b.enCampo || "9")) || a.cultivo.localeCompare(b.cultivo)
    || a.generacion - b.generacion);
}

/* De qué generación es una cosecha: la app lo dice sola solo cuando no hay
   duda, o sea cuando ese cultivo tiene UNA generación abierta en el campo a
   esa fecha. Con dos o más queda sin asignar y se reparte al terminarlas. */
function generacionEnCosecha(cultivo, fecha, gens, cierres) {
  const k = claveArea(cultivo);
  const enCampo = generacionesAbiertas(gens.filter((g) => claveArea(g.cultivo) === k), cierres)
    .filter((x) => x.enCampo && x.enCampo <= fecha);
  return enCampo.length === 1 ? enCampo[0].generacion : "";
}

// [1,2,3,5] -> "1 a 3, 5": doce bancales seguidos no entran en un desplegable.
function tramosDeBancales(bs) {
  const t = [];
  bs.forEach((b) => { const u = t[t.length - 1]; if (u && u[1] === b - 1) u[1] = b; else t.push([b, b]); });
  return t.map(([a, z]) => (a === z ? `${a}` : z === a + 1 ? `${a}, ${z}` : `${a} a ${z}`)).join(", ");
}

/* De qué bancales puede salir la cosecha de un cultivo (15/11): los lugares
   donde hay una generación suya abierta en el campo. Un lugar por parte de
   generación; dos generaciones en el mismo lugar (Mix G1 y G2 en Primavera
   A 12) son un solo lugar con las dos. Si el lugar tiene una sola
   generación, la cosecha queda a su nombre sin preguntar.
   Devuelve [{ clave, sector, bancales: [..], generaciones: [..], texto }]. */
function lugaresDeCosecha(cultivo, fecha, gens, cierres) {
  const k = claveArea(cultivo);
  const plantadas = plantadasDe(gens);
  const porLugar = new Map();
  gens.forEach((g) => {
    if (claveArea(g.cultivo) !== k || cierres.has(claveGen(g.cultivo, g.generacion))) return;
    // En el campo: tiene lugar plantado (verificado o registrado), o el plan
    // dice que ya fue a tierra antes de esta fecha.
    const t = tramosDe(g);
    const enCampo = plantadas.has(g.id) || (esSembrada(g) && t && t.real.campo && t.real.campo <= fecha);
    if (!enCampo) return;
    const porSector = new Map();
    lugaresDe(g, gens).forEach((l) => porSector.set(l.sector, (porSector.get(l.sector) || []).concat(l.bancal)));
    porSector.forEach((bs, sector) => {
      bs.sort((a, b) => a - b);
      const clave = `${sector}|${bs.join(",")}`;
      const x = porLugar.get(clave) || { clave, sector, bancales: bs, generaciones: [] };
      const n = Number(g.generacion) || 1;
      if (!x.generaciones.includes(n)) x.generaciones.push(n);
      porLugar.set(clave, x);
    });
  });
  return [...porLugar.values()]
    .map((x) => ({ ...x, generaciones: x.generaciones.sort((a, b) => a - b),
                   texto: `${x.sector} ${tramosDeBancales(x.bancales)} (G${x.generaciones.slice().sort((a, b) => a - b).join(", G")})` }))
    .sort((a, b) => a.sector.localeCompare(b.sector, "es") || a.bancales[0] - b.bancales[0]);
}

/* Las generaciones abiertas, por lugar (17/12, pedido de Martín): en el
   campo uno sabe que quiere terminar «la lechuga de Verano A 4», no «la G7».
   Un grupo por sector, con sus bancales en orden; una generación partida en
   dos sectores aparece en los dos (es la misma: terminarla la cierra
   entera). Lo que no fue al campo va en «En bandeja», con el lugar del plan
   como referencia. Lo que está en el campo sin lugar conocido, en «Sin
   lugar en el mapa».
   Devuelve [{ sector, titulo, filas: [{ x, clave, bancales, plan }] }]. */
const GRUPO_SIN_LUGAR = "~sin-lugar", GRUPO_EN_BANDEJA = "~bandeja";
function abiertasPorLugar(abiertas, gens) {
  const plantadas = plantadasDe(gens);
  const grupos = new Map();
  const sumar = (sector, x, bancales, plan) => {
    const gr = grupos.get(sector) || { sector, filas: [] };
    gr.filas.push({ x, clave: `${x.clave}@${sector}`, bancales, plan });
    grupos.set(sector, gr);
  };
  abiertas.forEach((x) => {
    const partes = gens.filter((g) => claveGen(g.cultivo, g.generacion) === x.clave);
    const enCampo = !!x.enCampo || partes.some((g) => plantadas.has(g.id));
    const porSector = new Map();
    partes.forEach((g) => lugaresDe(g, gens).forEach((l) =>
      porSector.set(l.sector, [...new Set((porSector.get(l.sector) || []).concat(l.bancal))])));
    if (!enCampo) {
      const plan = [...porSector].map(([s, bs]) => `${s} ${tramosDeBancales(bs.sort((a, b) => a - b))}`).join(" · ");
      sumar(GRUPO_EN_BANDEJA, x, [], plan);
    } else if (!porSector.size) {
      sumar(GRUPO_SIN_LUGAR, x, [], "");
    } else {
      porSector.forEach((bs, sector) => sumar(sector, x, bs.sort((a, b) => a - b), ""));
    }
  });
  const orden = (s) => (s === GRUPO_EN_BANDEJA ? 2 : s === GRUPO_SIN_LUGAR ? 1 : 0);
  return [...grupos.values()]
    .map((gr) => ({ ...gr,
      titulo: gr.sector === GRUPO_EN_BANDEJA ? "En bandeja" : gr.sector === GRUPO_SIN_LUGAR ? "Sin lugar en el mapa" : gr.sector,
      filas: gr.filas.sort((a, b) => (a.bancales[0] || 0) - (b.bancales[0] || 0)
        || a.x.cultivo.localeCompare(b.x.cultivo, "es") || a.x.generacion - b.x.generacion) }))
    .sort((a, b) => orden(a.sector) - orden(b.sector) || a.sector.localeCompare(b.sector, "es", { numeric: true }));
}

// ==========================================================
// LA PANTALLA: en Cosechas, «Terminar una generación»
// ==========================================================

/* Lo que la app sabe y ayuda a encontrar la causa: cuánto estuvo en bandeja,
   cuándo salió al campo y si todavía podía helar. Hechos, no un diagnóstico. */
function hechosDeLaGeneracion(cultivo, generacion) {
  const seg = seguimiento();
  const ajenas = new Set((seg && seg.no_propias) || []);
  const g = (leer(LS.generaciones, []) || []).filter((y) => claveGen(y.cultivo, y.generacion) === claveGen(cultivo, generacion))
    .sort((a, b) => String(a.trasplantada_el || "9").localeCompare(String(b.trasplantada_el || "9")))[0];
  const t = g && esSembrada(g) ? tramosDe(g) : null;
  if (!t || !t.real.campo) return "";
  const res = [];
  if (!t.directa && t.real.siembra && !ajenas.has(String(g.siembra_id))) {
    const teoricos = diasBandejaPrevistos(cultivo, g, t.real.siembra);
    res.push(`estuvo ${plural(diasEntre(t.real.siembra, t.real.campo), "día", "días")} en bandeja${teoricos ? ` (el catálogo dice ${teoricos})` : ""}`);
  }
  const helada = heladaEn(t.real.campo);
  res.push(`${t.directa ? "se sembró" : "salió"} al campo el ${diaMes(t.real.campo)}${helada ? `, cuando todavía podía helar (hasta el ${diaMes(helada.termina)})` : ""}`);
  return `Lo que se sabe: ${res.join(" y ")}.`;
}

// Las dos preguntas, iguales al terminar y al completar un cierre ya hecho.
function preguntasDeCausa(v, x, visibles) {
  const opciones = (elegida) => {
    const grupos = CAUSAS_CIERRE.map((g) => `<optgroup label="${esc(g.grupo)}">${g.causas.map((c) =>
      `<option${c === elegida ? " selected" : ""}>${esc(c)}</option>`).join("")}</optgroup>`).join("");
    // Una causa de antes que ya no está en la lista no se pierde al editar.
    const vieja = elegida && elegida !== NO_SE && !CAUSAS_CIERRE.some((g) => g.causas.includes(elegida));
    return `${vieja ? `<option selected>${esc(elegida)}</option>` : ""}${grupos}<option${elegida === NO_SE ? " selected" : ""}>${NO_SE}</option>`;
  };
  const hechos = hechosDeLaGeneracion(x.cultivo, x.generacion);
  return `<div data-causas${visibles ? "" : " hidden"}>
      <label>¿Quedó algo bueno sin cosechar?</label>
      <select name="quedo"><option value="">Elegí…</option>${QUEDO.map((q) =>
        `<option${q === v.quedo ? " selected" : ""}>${esc(q)}</option>`).join("")}</select>
      <p class="nota">De todo lo bueno que dio el bancal, a ojo. No se suma a los kilos.</p>
      <label>¿Qué explica lo que dio? <small data-causa-optativa>opcional</small></label>
      <select name="causa"><option value="">Elegí…</option>${opciones(v.causa)}</select>
      <label>¿Algo más? <small>opcional</small></label>
      <select name="tambien"><option value="">Nada más</option>${opciones(v.tambien)}</select>
      ${hechos ? `<p class="nota">${esc(hechos)}</p>` : ""}
    </div>`;
}
// Lo elegido, o un texto con lo que falta. `bajo`: dio menos de RINDE_BAJO %.
function causasElegidas(form, bajo) {
  const notas = form.observaciones.value.trim();
  if (form.querySelector("[data-causas]").hidden) return { valor: { notas } };
  if (!form.quedo.value) return { falta: "Decí si quedó algo bueno sin cosechar. Si no te acordás, «No sé»." };
  if (bajo && !form.causa.value) return { falta: "Dio bastante menos de lo esperado: elegí qué lo explica. Si no se sabe, «No sé»." };
  const causa = form.causa.value || form.tambien.value;
  return { valor: { quedo: form.quedo.value, causa, tambien: form.tambien.value === causa ? "" : form.tambien.value, notas } };
}

// Completar o corregir las causas de una generación ya terminada, sin reabrirla.
function formularioAnotar(f) {
  return `<form class="editar-gen" data-form-anotar="${esc(f.id)}" data-bajo="${f.esperado > 0 && !f.sinCosechas && f.pct < RINDE_BAJO ? "1" : ""}">
    ${preguntasDeCausa(f, f, true)}
    <label>Observaciones</label>
    <input type="text" name="observaciones" value="${esc(f.notas)}" placeholder="Opcional">
    <div class="editar-gen-botones">
      <button class="principal">Guardar</button>
      <button type="button" class="secundario" data-cancelar-anotar>Cancelar</button>
    </div>
  </form>`;
}

function formularioCierre(x, d) {
  return `<form class="editar-gen" data-form-cierre="${esc(x.clave)}">
    <p class="nota">${d.esperado ? `De ${plural(x.camas, "bancal", "bancales")} se esperaban <b>${num(d.esperado)} kg</b>. ` : ""}${
      d.kg ? `En Cosechas hay <b>${num(d.kg, 1)} kg</b> de esta generación${d.repartido
        ? `; de esos, ${num(d.repartido, 1)} son de cosechas que no dicen de cuál son y se repartieron entre las que estaban en el campo` : ""}.`
        : "<b>No hay cosechas cargadas de esta generación.</b>"}
      Los kilos salen de ahí: si falta alguna, cargala en Cosechas y se suma sola, también después de terminar.</p>
    <label>¿Cómo terminó?</label>
    <select name="motivo">${MOTIVOS_CIERRE.map((m) => `<option>${esc(m)}</option>`).join("")}</select>
    <label>Fecha</label>
    <input type="date" name="fecha" value="${hoy()}" max="${hoy()}">
    ${CFG?.cierre_perdida ? `<div data-se-perdio hidden>
      <label>¿Cuándo se dio por perdida? <small>aproximado</small></label>
      <input type="date" name="perdida" max="${hoy()}"${x.enCampo || x.sembrada ? ` min="${esc(x.enCampo || x.sembrada)}"` : ""}>
      <p class="nota">Si se perdió antes de hoy. El bancal se suele limpiar después: con este día se sabe
        cuántos días de bancal alcanzó a usar. Vacío = la fecha de arriba.</p>
    </div>` : ""}
    ${preguntasDeCausa({}, x, !!x.enCampo)}
    <label>Observaciones</label>
    <input type="text" name="observaciones" placeholder="Opcional">
    <div class="calculo" data-nota-cierre data-kg="${d.kg}" data-esperado="${d.esperado || 0}" data-hasta="${esc(x.hasta)}"></div>
    <div class="editar-gen-botones">
      <button class="principal">Terminar la generación</button>
      <button type="button" class="secundario" data-cancelar-cierre>Cancelar</button>
    </div>
  </form>`;
}

// « · quedó la mitad sin cosechar · floreció, tamaño chico»
const textoDeCausas = (f) => (quedoEnElCampo(f.quedo) ? ` · quedó ${esc(f.quedo.toLowerCase())} sin cosechar` : "")
  + (f.causa && f.causa !== CAUSA_DEL_MOTIVO[f.motivo] ? ` · ${esc([f.causa, f.tambien].filter(Boolean).join(", ").toLowerCase())}` : "");

function tarjetaCierres() {
  if (!CFG?.cierres) return "";
  const gens = leer(LS.generaciones, []) || [];
  if (!gens.length) return "";
  const cierres = cierresVigentes();
  const reparto = repartoDeHoy(gens, cierres);
  const ventanas = ventanasDeCosecha(gens, CFG?.plan || []);
  const esperadoDe = (clave) => ventanas.filter((v) => claveGen(v.cultivo, v.generacion) === clave)
    .reduce((a, v) => a + v.kg, 0);
  const abiertas = generacionesAbiertas(gens, cierres);
  const rinde = rindeLogrado(ventanas, conKilosDeCosechas(cierres, reparto));

  // Una fila: el bancal primero, que es lo que se ve en el campo.
  const fila = (f) => {
    const x = f.x;
    const abierta = cierreAbierto === f.clave;
    const d = { esperado: esperadoDe(x.clave), kg: 0, repartido: 0, ...reparto.porGen.get(x.clave) };
    const pasada = x.hasta && x.hasta < hoy();
    const donde = f.bancales.length
      ? `<b>${f.bancales.length > 1 ? "Bancales" : "Bancal"} ${esc(tramosDeBancales(f.bancales))}</b> · ` : "";
    return `<div class="registro abre-cierre${abierta ? " editando" : ""}" role="button" tabindex="0" data-cerrar="${esc(f.clave)}">
      <div><div class="detalle">${donde}${esc(x.cultivo)} <span class="gen">G${x.generacion}</span></div>
        <div class="cuando">${x.enCampo ? `en el campo desde el ${fechaCorta(x.enCampo)}` : `en bandeja desde el ${fechaCorta(x.sembrada)}`}${
          f.plan ? ` · va a ${esc(f.plan)}` : ""}${
          d.kg ? ` · ${d.repartido ? "unos " : ""}${num(d.kg, 1)} kg cosechados` : ""}</div></div>
      ${x.hasta ? `<span class="etiqueta ${pasada ? "espera" : "ok"}">${pasada ? "ya pasó su cosecha" : `cosecha hasta ${diaMes(x.hasta)}`}</span>` : ""}
    </div>
    ${abierta ? formularioCierre(x, d) : ""}`;
  };
  // Un desplegable por sector; abierto el que tiene el formulario.
  const grupos = abiertasPorLugar(abiertas, gens);
  const grupo = (gr) => {
    const k = "cierres:" + gr.sector;
    const abierto = estaDesplegado(k) || gr.filas.some((f) => f.clave === cierreAbierto) || grupos.length === 1;
    return `<details class="gen-cultivo" data-recordar="${esc(k)}"${abierto ? " open" : ""}>
      <summary>${esc(gr.titulo)} <span>${plural(gr.filas.length, "generación", "generaciones")}</span></summary>
      ${gr.filas.map(fila).join("")}
    </details>`;
  };

  return `<details class="tarjeta desplegable" data-recordar="cierres"${estaDesplegado("cierres") || cierreAbierto ? " open" : ""}>
    <summary>
      <h2>&#127937; Terminar una generación <small>${abiertas.length} en marcha</small></h2>
      <span class="desplegable-resumen">${rinde.filas.length
        ? `<span class="etiqueta ok">${plural(rinde.filas.length, "terminada", "terminadas")}</span>` : ""}</span>
    </summary>
    <p class="nota">Cuando un bancal se terminó de cosechar, o se perdió, o hubo que levantarlo antes.
      Abrí el sector, tocá el bancal y decí cómo terminó. Los kilos salen de lo que se cargó
      en Cosechas: con eso se sabe cuánto rindió contra lo esperado.</p>
    ${abiertas.length ? grupos.map(grupo).join("")
      : `<p class="nota">No hay generaciones sembradas en marcha.</p>`}
    ${rinde.filas.length ? `<h3 class="subtitulo">Terminadas</h3>
      ${rinde.filas.some((f) => f.etapa !== "siembra" && !f.quedo) ? `<p class="nota">Con «Anotar» se completa qué pasó en las que ya
        estaban terminadas, sin reabrirlas.</p>` : ""}
      <div class="lista-scroll">${rinde.filas.map((f) => `<div class="registro">
        <div><div class="detalle">${esc(f.cultivo)} <span class="gen">G${f.generacion}</span></div>
          <div class="cuando">${fechaCorta(f.fecha)} · ${esc(f.motivo.toLowerCase())}${
            f.seFue !== f.fecha ? ` (se perdió el ${fechaCorta(f.seFue)})` : ""} · ${f.sinCosechas ? "sin cosechas a su nombre" : `${f.repartido ? "unos " : ""}${num(f.kg, 1)} kg`}${
            f.esperado && !f.sinCosechas ? ` de ${num(f.esperado)} esperados (${num(f.pct)}%)` : ""}${textoDeCausas(f)}</div></div>
        <div class="cierre-botones">${CFG?.corregir && f.etapa !== "siembra" ? `<button type="button" class="secundario chico" data-anotar="${esc(f.id)}">${f.quedo ? "Corregir" : "Anotar"}</button>` : ""}
        <button type="button" class="secundario chico" data-reabrir="${esc(f.id)}">Reabrir</button></div>
      </div>${anotandoCierre === String(f.id) ? formularioAnotar(f) : ""}`).join("")}</div>` : ""}
  </details>`;
}

/* Redibuja solo esta tarjeta. Con render() entero se perdería lo que la
   persona esté cargando en el formulario de cosecha, que está al lado. */
function redibujarCierres() {
  enMemoria(() => {
    const viva = document.querySelector('#vista [data-parte="cierres"]');
    if (!viva) { render(vistaActual === "stock" ? "stock" : "cosechas", true); return; }
    const t = document.createElement("template");
    t.innerHTML = parte("cierres", tarjetaCierres());
    const nueva = t.content.firstElementChild;
    viva.replaceWith(nueva);
    htmlDePartes.set("cierres", nueva.outerHTML);
    partesTocadas.delete("cierres");
    prepararCierres();
  });
}

function prepararCierres() {
  document.querySelectorAll("[data-cerrar]").forEach((fila) => {
    const abrir = () => {
      cierreAbierto = cierreAbierto === fila.dataset.cerrar ? "" : fila.dataset.cerrar;
      desplegablesAbiertos.add("cierres");
      redibujarCierres();
    };
    fila.onclick = abrir;
    fila.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); }
    };
  });
  document.querySelectorAll("[data-cancelar-cierre]").forEach((b) => {
    b.onclick = () => { cierreAbierto = ""; redibujarCierres(); };
  });

  document.querySelectorAll("[data-form-cierre]").forEach((form) => {
    // Lo que la app nota mientras se completa: cuánto rindió y si es antes
    // de lo previsto. Informa; no impide guardar.
    const nota = form.querySelector("[data-nota-cierre]");
    const esperado = Number(nota.dataset.esperado) || 0;
    const hasta = nota.dataset.hasta || "";
    const sePerdio = form.querySelector("[data-se-perdio]");
    const causas = form.querySelector("[data-causas]");
    const optativa = form.querySelector("[data-causa-optativa]");
    // Al campo llegó, así que las preguntas tienen sentido; si no germinó, no.
    const llego = !causas.hidden;
    let causaPuesta = "";
    const kg = Number(nota.dataset.kg) || 0;
    const rindioPoco = () => !!esperado && kg < esperado * (RINDE_BAJO / 100);
    const avisar = () => {
      causas.hidden = !llego || form.motivo.value === NO_GERMINO;
      optativa.hidden = rindioPoco();
      // «Se fue en flor» ya dice la causa: viene puesta, si no se eligió otra.
      if (form.causa.value === causaPuesta) form.causa.value = causaPuesta = CAUSA_DEL_MOTIVO[form.motivo.value] || "";
      // «¿Cuándo se dio por perdida?» solo si no fue una cosecha completa.
      if (sePerdio) sePerdio.hidden = form.motivo.value === COSECHA_COMPLETA;
      const partes = [];
      if (esperado) partes.push(`rindió el <b>${num((kg / esperado) * 100)}%</b> de lo esperado`);
      const dia = (sePerdio && !sePerdio.hidden && form.perdida.value) || form.fecha.value;
      const faltaban = hasta && dia ? diasEntre(dia, hasta) : 0;
      if (faltaban > 7) {
        partes.push(form.motivo.value === COSECHA_COMPLETA
          ? `<b class="texto-alerta">el plan esperaba cosecharla hasta el ${fechaCorta(hasta)}: faltaban ${faltaban} días.</b> Si hubo que levantarla antes, elegí por qué en «¿Cómo terminó?»`
          : `se terminó ${faltaban} días antes de lo previsto`);
      }
      nota.innerHTML = partes.join(" · ");
      nota.hidden = !partes.length;
    };
    form.addEventListener("input", avisar);
    form.addEventListener("change", avisar);
    avisar();

    form.onsubmit = (e) => {
      e.preventDefault();
      const [, generacion] = form.dataset.formCierre.split("|");
      const x = generacionesAbiertas(leer(LS.generaciones, []) || [], cierresVigentes())
        .find((g) => g.clave === form.dataset.formCierre);
      if (!x) return;
      if (!form.fecha.value || form.fecha.value > hoy()) return aviso("Revisá la fecha.", true);
      const perdida = sePerdio && !sePerdio.hidden ? form.perdida.value : "";
      if (perdida && perdida > form.fecha.value) {
        return aviso("El día en que se perdió no puede ser después de la fecha del cierre.", true);
      }
      const { valor, falta } = causasElegidas(form, rindioPoco());
      if (falta) return aviso(falta, true);
      if (!kg && form.motivo.value === COSECHA_COMPLETA
        && !confirm(`No hay ninguna cosecha cargada de ${x.cultivo} G${x.generacion}. ¿Terminarla igual como cosecha completa?`)) return;
      guardarRegistro("cierres", {
        fecha: form.fecha.value, cultivo: x.cultivo, generacion: Number(generacion) || 1,
        motivo: form.motivo.value,
        // Una foto para quien mire la planilla: el rinde no la lee.
        kg, perdida,
        observaciones: escribirCausas(valor), operador: leer(LS.nombre, ""),
      }, `${x.cultivo} G${x.generacion} terminada ✓`);
      cierreAbierto = "";
      redibujarCierres();
    };
  });

  document.querySelectorAll("[data-anotar]").forEach((b) => {
    b.onclick = () => {
      anotandoCierre = anotandoCierre === b.dataset.anotar ? "" : b.dataset.anotar;
      desplegablesAbiertos.add("cierres");
      redibujarCierres();
    };
  });
  document.querySelectorAll("[data-cancelar-anotar]").forEach((b) => {
    b.onclick = () => { anotandoCierre = ""; redibujarCierres(); };
  });
  document.querySelectorAll("[data-form-anotar]").forEach((form) => {
    form.querySelector("[data-causa-optativa]").hidden = !!form.dataset.bajo;
    form.onsubmit = (e) => {
      e.preventDefault();
      const id = form.dataset.formAnotar;
      const c = [...cierresVigentes().values()].find((x) => String(x.id) === id);
      if (!c) return aviso("Ese cierre ya no está: puede que se haya reabierto.", true);
      const { valor, falta } = causasElegidas(form, !!form.dataset.bajo);
      if (falta) return aviso(falta, true);
      const observaciones = escribirCausas(valor);
      const enCola = pendientes.find((r) => r.tipo === "cierres" && String(r.id) === id);
      if (enCola) {
        // Todavía no viajó: se arregla en la cola.
        enCola.datos.observaciones = observaciones;
        guardarCola();
        cierresMemo.cola = -1;
        aviso("Causa guardada ✓");
      } else {
        // El servicio rearma la fila entera: va todo lo que ya tenía.
        const fila = filasDe("cierres").find((x) => String(x.Id) === id);
        guardarRegistro("registro_editar", { hoja: "cierres", id, datos: { fecha: c.fecha, cultivo: c.cultivo,
          generacion: c.generacion, motivo: c.motivo, kg: c.kg, perdida: c.perdida || "", observaciones,
          operador: (fila && fila["Cerró"]) || leer(LS.nombre, "") } }, "Causa guardada ✓");
      }
      anotandoCierre = "";
      redibujarCierres();
    };
  });

  document.querySelectorAll("[data-reabrir]").forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.reabrir;
      if (!confirm("¿Reabrir esta generación? Vuelve a figurar en marcha y su cierre se borra.")) return;
      // Si el cierre todavía no viajó, alcanza con sacarlo de la cola.
      if (pendientes.some((r) => r.tipo === "cierres" && String(r.id) === id)) {
        pendientes = pendientes.filter((r) => String(r.id) !== id);
        guardarCola();
        refrescarEstado();
        aviso("Generación reabierta ✓");
      } else {
        guardarRegistro("registro_borrar", { hoja: "cierres", id }, "Generación reabierta ✓");
      }
      redibujarCierres();
    };
  });
}
