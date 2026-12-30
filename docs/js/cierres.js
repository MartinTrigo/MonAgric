// js/cierres.js       — AMA Producción
//
// Terminar una generación (12/11): se cosechó entera, o se perdió o se
// levantó antes (se fue en flor, plaga, malezas, no germinó…). El cierre
// guarda el motivo y LOS KILOS QUE DIO EN TOTAL, y de ahí sale el rinde
// logrado: kilos contra lo que se esperaba de esos bancales. Esa medida no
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

/* Una cosecha completa que dio menos de este % de lo esperado pide el motivo
   (30/12). Las diez primeras de Tica decían «Cosecha completa», también una
   que dio 10 kg de 120: la causa se perdía. Se guarda en las observaciones
   del cierre, con esta marca, y no cambiando «¿Cómo terminó?»: el bancal se
   usó el ciclo entero y tiene que pesar entero en el rinde. */
const RINDE_BAJO = 70;
const MARCA_POCO = "Rindió poco: ";
const CAUSAS_POCO = ["Pocas plantas o fallas", "Plaga o enfermedad", "Malezas", "Falta de fertilidad", "Falta de riego",
  "Helada o clima", "Quedó sin cosechar o sin vender", "Se esperaba demasiado", "No sé"];
const causaDePoco = (c) => {
  const t = String((c && c.observaciones) || "");
  return t.startsWith(MARCA_POCO) ? t.slice(MARCA_POCO.length).split(" · ")[0] : "";
};

// Qué generación se está terminando en la pantalla ("cultivo|generación").
let cierreAbierto = "";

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
  const mapa = new Map(), fallidas = [];
  delServicio.concat(locales).forEach((c) => {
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

/* Los kilos de un cultivo que no dicen de qué generación son y que ningún
   cierre reclamó todavía. Un cierre dice cuánto dio su generación en total:
   lo que supere a lo que esa generación ya tenía asignado salió de acá. */
function kgSinAsignar(cultivo, seg, cierres) {
  const k = claveArea(cultivo);
  const total = Number(((seg && seg.kg_sin_asignar) || {})[k]) || 0;
  let usados = 0;
  cierres.forEach((c) => {
    if (claveArea(c.cultivo) !== k) return;
    const suyos = Number(((seg && seg.kg_generacion) || {})[`${k}|${c.generacion}`]) || 0;
    usados += Math.max(0, (Number(c.kg) || 0) - suyos);
  });
  return Math.max(0, Math.round((total - usados) * 100) / 100);
}

/* Lo cosechado de cada cultivo en la temporada, con generación o sin ella:
   { clave: kg }. Suma la cola de este teléfono y lo enviado hace menos de
   diez minutos, que el servicio puede no tener todavía. null si el servicio
   no mandó nada: sin eso no se puede comparar. */
function kgCosechados(seg) {
  if (!seg || !seg.kg_sin_asignar) return null;
  const total = {};
  const sumar = (k, kg) => { total[k] = (total[k] || 0) + (Number(kg) || 0); };
  Object.entries(seg.kg_sin_asignar).forEach(([k, kg]) => sumar(k, kg));
  Object.entries(seg.kg_generacion || {}).forEach(([k, kg]) => sumar(k.split("|")[0], kg));
  const hace10 = Date.now() - 10 * 60000;
  pendientes.concat(enviados.filter((r) => Date.parse(r.enviado_en || "") > hace10))
    .filter((r) => r.tipo === "cosechas" && r.datos)
    .forEach((r) => sumar(claveArea(r.datos.cultivo), r.datos.kg));
  return total;
}

/* Cultivos cuyos cierres suman más kilos que los cosechados (30/12): los
   mismos kilos puestos en dos generaciones, o cosechas sin cargar. El nabo de
   Tica cerró con 129 y 127,5 kg cuando en toda la temporada se cosecharon
   129, y el rinde daba 71 % en vez de 60. Se perdona 1 kg o el 2 %: son
   redondeos de balanza. */
const margenKg = (kg) => Math.max(1, kg * 0.02);
function cierresExcedidos(cierres, cosechados) {
  if (!cosechados) return [];
  const porCultivo = new Map();
  cierres.forEach((c) => {
    const kg = Number(c.kg) || 0;
    if (!kg) return;
    const k = claveArea(c.cultivo);
    const x = porCultivo.get(k) || { cultivo: c.cultivo, cerrados: 0, cosechados: cosechados[k] || 0, generaciones: [] };
    x.cerrados = Math.round((x.cerrados + kg) * 100) / 100;
    x.generaciones.push(Number(c.generacion) || 1);
    porCultivo.set(k, x);
  });
  return [...porCultivo.values()].filter((x) => x.cerrados > x.cosechados + margenKg(x.cosechados));
}

// Los kilos que ya dicen ser de esa generación.
const kgAsignados = (cultivo, generacion, seg) =>
  Number(((seg && seg.kg_generacion) || {})[`${claveArea(cultivo)}|${Number(generacion) || 1}`]) || 0;

/* Las otras generaciones del cultivo de las que también pueden ser los kilos
   sin asignar (22/12): las abiertas que ya están en el campo y las terminadas
   que dieron algo. Devuelve sus números, en orden. */
function otrasQueCosecharon(x, abiertas, cierres) {
  const k = claveArea(x.cultivo);
  const otras = new Set();
  abiertas.forEach((o) => { if (claveArea(o.cultivo) === k && o.enCampo) otras.add(Number(o.generacion) || 1); });
  cierres.forEach((c) => { if (claveArea(c.cultivo) === k && Number(c.kg) > 0) otras.add(Number(c.generacion) || 1); });
  otras.delete(Number(x.generacion) || 1);
  return [...otras].sort((a, b) => a - b);
}

/* Los kilos que el formulario trae puestos (22/12). Si los sin asignar pueden
   ser de varias generaciones, ninguno: proponer el total hizo que Mix de hojas
   cerrara con los mismos 95 kg más de una vez. Los pone quien cosechó. */
const kgPropuestos = (d) => (d.sinAsignar && d.otras.length ? 0
  : Math.round((d.asignados + d.sinAsignar) * 10) / 10);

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
                 seFue, kg, esperado, bancales, pct: esperado ? (kg / esperado) * 100 : null,
                 faltaban: faltaban > 0 ? faltaban : 0, perdida: kg === 0,
                 etapa, usados, ciclo, peso, ponderado: esperado * peso,
                 causa: completa ? causaDePoco(c) : "" });
  });
  filas.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const conPlan = filas.filter((f) => f.esperado > 0);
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
    const x = cultivos.get(k) || { cultivo: f.cultivo, kg: 0, esperado: 0 };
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

function formularioCierre(x, d) {
  const sugerido = kgPropuestos(d);
  return `<form class="editar-gen" data-form-cierre="${esc(x.clave)}">
    <p class="nota">${d.esperado ? `De ${plural(x.camas, "bancal", "bancales")} se esperaban <b>${num(d.esperado)} kg</b>. ` : ""}${
      d.asignados ? `Ya tiene ${num(d.asignados, 1)} kg cosechados a su nombre. ` : ""}${
      d.sinAsignar ? `Hay <b>${num(d.sinAsignar, 1)} kg</b> de ${esc(x.cultivo)} cosechados sin decir de qué generación${
        d.otras.length ? `, y también pueden ser de la G${d.otras.join(", G")}` : ""}: poné cuántos fueron de esta${
        d.asignados ? `, sumando los ${num(d.asignados, 1)} kg que ya tiene` : ""}.` : ""}</p>
    <label>¿Cómo terminó?</label>
    <select name="motivo">${MOTIVOS_CIERRE.map((m) => `<option>${esc(m)}</option>`).join("")}</select>
    <div class="fila">
      <div><label>Kilos que dio en total</label>
        <input type="text" name="kg" inputmode="decimal" autocomplete="off"
               value="${sugerido ? esc(String(sugerido).replace(".", ",")) : ""}" placeholder="0 si nada"></div>
      <div><label>Fecha</label><input type="date" name="fecha" value="${hoy()}" max="${hoy()}"></div>
    </div>
    ${CFG?.cierre_perdida ? `<div data-se-perdio hidden>
      <label>¿Cuándo se dio por perdida? <small>aproximado</small></label>
      <input type="date" name="perdida" max="${hoy()}"${x.enCampo || x.sembrada ? ` min="${esc(x.enCampo || x.sembrada)}"` : ""}>
      <p class="nota">Si se perdió antes de hoy. El bancal se suele limpiar después: con este día se sabe
        cuántos días de bancal alcanzó a usar. Vacío = la fecha de arriba.</p>
    </div>` : ""}
    <div data-rindio-poco hidden>
      <label>¿Por qué dio menos de lo esperado?</label>
      <select name="causa"><option value="">Elegí…</option>${CAUSAS_POCO.map((m) => `<option>${esc(m)}</option>`).join("")}</select>
    </div>
    <label>Observaciones</label>
    <input type="text" name="observaciones" placeholder="Opcional">
    <div class="calculo" data-nota-cierre data-esperado="${d.esperado || 0}" data-hasta="${esc(x.hasta)}"></div>
    <div class="editar-gen-botones">
      <button class="principal">Terminar la generación</button>
      <button type="button" class="secundario" data-cancelar-cierre>Cancelar</button>
    </div>
  </form>`;
}

function tarjetaCierres() {
  if (!CFG?.cierres) return "";
  const gens = leer(LS.generaciones, []) || [];
  if (!gens.length) return "";
  const seg = seguimiento();
  const cierres = cierresVigentes();
  const ventanas = ventanasDeCosecha(gens, CFG?.plan || []);
  const esperadoDe = (clave) => ventanas.filter((v) => claveGen(v.cultivo, v.generacion) === clave)
    .reduce((a, v) => a + v.kg, 0);
  const abiertas = generacionesAbiertas(gens, cierres);
  const rinde = rindeLogrado(ventanas, cierres);
  const TOPE = 8;

  // Una fila: el bancal primero, que es lo que se ve en el campo.
  const fila = (f) => {
    const x = f.x;
    const abierta = cierreAbierto === f.clave;
    const d = { esperado: esperadoDe(x.clave), asignados: kgAsignados(x.cultivo, x.generacion, seg),
                sinAsignar: kgSinAsignar(x.cultivo, seg, cierres),
                otras: otrasQueCosecharon(x, abiertas, cierres) };
    const pasada = x.hasta && x.hasta < hoy();
    const donde = f.bancales.length
      ? `<b>${f.bancales.length > 1 ? "Bancales" : "Bancal"} ${esc(tramosDeBancales(f.bancales))}</b> · ` : "";
    return `<div class="registro abre-cierre${abierta ? " editando" : ""}" role="button" tabindex="0" data-cerrar="${esc(f.clave)}">
      <div><div class="detalle">${donde}${esc(x.cultivo)} <span class="gen">G${x.generacion}</span></div>
        <div class="cuando">${x.enCampo ? `en el campo desde el ${fechaCorta(x.enCampo)}` : `en bandeja desde el ${fechaCorta(x.sembrada)}`}${
          f.plan ? ` · va a ${esc(f.plan)}` : ""}${
          d.asignados ? ` · ${num(d.asignados, 1)} kg cosechados` : ""}</div></div>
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
      Abrí el sector, tocá el bancal y decí cómo terminó y cuántos kilos dio: con eso se sabe cuánto
      rindió contra lo esperado, y deja de aparecer como pendiente.</p>
    ${abiertas.length ? grupos.map(grupo).join("")
      : `<p class="nota">No hay generaciones sembradas en marcha.</p>`}
    ${rinde.filas.length ? `<h3 class="subtitulo">Terminadas</h3>
      ${rinde.filas.slice(0, TOPE).map((f) => `<div class="registro">
        <div><div class="detalle">${esc(f.cultivo)} <span class="gen">G${f.generacion}</span></div>
          <div class="cuando">${fechaCorta(f.fecha)} · ${esc(f.motivo.toLowerCase())}${
            f.seFue !== f.fecha ? ` (se perdió el ${fechaCorta(f.seFue)})` : ""} · ${num(f.kg, 1)} kg${
            f.esperado ? ` de ${num(f.esperado)} esperados (${num(f.pct)}%)` : ""}</div></div>
        <button type="button" class="secundario chico" data-reabrir="${esc(f.id)}">Reabrir</button>
      </div>`).join("")}${tantosMas(rinde.filas, TOPE)}` : ""}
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
    const poco = form.querySelector("[data-rindio-poco]");
    const rindioPoco = () => {
      const kg = form.kg.value.trim() === "" ? NaN : aNumero(form.kg.value);
      return !!esperado && kg >= 0 && kg < esperado * (RINDE_BAJO / 100) && form.motivo.value === COSECHA_COMPLETA;
    };
    // ¿Con estos kilos los cierres suman más de lo cosechado del cultivo?
    const seExcede = () => {
      const kg = aNumero(form.kg.value);
      if (!(kg > 0)) return null;
      const [k, n] = form.dataset.formCierre.split("|");
      const con = new Map(cierresVigentes()).set(form.dataset.formCierre, { cultivo: k, generacion: Number(n), kg });
      return cierresExcedidos(con, kgCosechados(seguimiento())).find((x) => claveArea(x.cultivo) === k) || null;
    };
    const avisar = () => {
      poco.hidden = !rindioPoco();
      // «¿Cuándo se dio por perdida?» solo si no fue una cosecha completa.
      if (sePerdio) sePerdio.hidden = form.motivo.value === COSECHA_COMPLETA;
      const kg = aNumero(form.kg.value);
      const partes = [];
      if (esperado && kg >= 0) partes.push(`rindió el <b>${num((kg / esperado) * 100)}%</b> de lo esperado`);
      const dia = (sePerdio && !sePerdio.hidden && form.perdida.value) || form.fecha.value;
      const faltaban = hasta && dia ? diasEntre(dia, hasta) : 0;
      if (faltaban > 7) {
        partes.push(form.motivo.value === COSECHA_COMPLETA
          ? `<b class="texto-alerta">el plan esperaba cosecharla hasta el ${fechaCorta(hasta)}: faltaban ${faltaban} días.</b> Si hubo que levantarla antes, elegí por qué en «¿Cómo terminó?»`
          : `se terminó ${faltaban} días antes de lo previsto`);
      }
      const deMas = seExcede();
      if (deMas) {
        partes.push(`<b class="texto-alerta">con esto las generaciones terminadas suman ${num(deMas.cerrados, 1)} kg y se cosecharon ${num(deMas.cosechados, 1)}</b>`);
      }
      nota.innerHTML = partes.length ? partes.join(" · ") : "Poné los kilos que dio en total, 0 si no se cosechó nada.";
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
      const kg = form.kg.value.trim() === "" ? NaN : aNumero(form.kg.value);
      if (!(kg >= 0)) return aviso("Poné los kilos que dio en total; 0 si no se cosechó nada.", true);
      if (!form.fecha.value || form.fecha.value > hoy()) return aviso("Revisá la fecha.", true);
      const perdida = sePerdio && !sePerdio.hidden ? form.perdida.value : "";
      if (perdida && perdida > form.fecha.value) {
        return aviso("El día en que se perdió no puede ser después de la fecha del cierre.", true);
      }
      if (rindioPoco() && !form.causa.value) {
        return aviso("Dio bastante menos de lo esperado: elegí por qué. Si no se sabe, «No sé».", true);
      }
      const deMas = seExcede();
      if (deMas && !confirm(`Con estos kilos, lo terminado de ${x.cultivo} suma ${num(deMas.cerrados, 1)} kg y en la temporada se cosecharon ${
        num(deMas.cosechados, 1)}.\nPuede que estén contados en otra generación, o que falte cargar cosechas.\n¿Guardar igual?`)) return;
      const notas = form.observaciones.value.trim();
      guardarRegistro("cierres", {
        fecha: form.fecha.value, cultivo: x.cultivo, generacion: Number(generacion) || 1,
        motivo: form.motivo.value, kg: Math.round(kg * 100) / 100, perdida,
        observaciones: rindioPoco() ? [MARCA_POCO + form.causa.value, notas].filter(Boolean).join(" · ") : notas, operador: leer(LS.nombre, ""),
      }, `${x.cultivo} G${x.generacion} terminada ✓`);
      cierreAbierto = "";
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
