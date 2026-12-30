// js/que-viene.js     — AMA Producción
//
// «¿Qué se viene?» (30/12): lo único del tablero que mira para adelante. Los
// otros relojes cuentan lo que ya pasó; este junta, para las próximas
// semanas, tres cosas que se pueden decidir a tiempo:
//  - los bancales que se vacían sin nada detrás (siembra o abono verde);
//  - cuánto hay para sembrar y para llevar al bancal cada semana, y si se
//    junta todo en una;
//  - cuántos cultivos van a estar en cosecha, y qué semanas quedan flojas.
//
// No guarda ni pide nada: sale del plan con tramosDe y lugaresDe, las mismas
// cuentas del plan estratégico y del mapa.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos.

const VIENE = {
  semanas: 6,          // cuántas semanas muestra, contando esta
  libreHasta: 28,      // bancales que se vacían de acá a estos días
  hueco: 14,           // si lo que sigue llega antes de esto, no es un hueco
  pico: 1.5,           // una semana con 1,5 veces el promedio es un pico…
  picoDesde: 4,        // …si además son al menos estos bancales
  floja: 0.5,          // menos de la mitad de los cultivos de la mejor semana
};

/* Una generación con sus fechas de acá en adelante. Si lo próximo que le toca
   ya se pasó (sembrar o trasplantar), todo lo que sigue se corre esos días:
   lo que no se plantó no se va a cosechar en la fecha del plan. */
function haciaAdelante(g, hoyISO) {
  const t = tramosDe(g);
  if (!t) return null;
  const falta = !t.real.siembra ? "siembra" : !t.real.campo ? "campo" : "";
  const toca = t.cerrada ? "" : falta === "siembra" ? t.inicio : falta === "campo" ? t.campo : "";
  const atraso = toca && toca < hoyISO ? diasEntre(toca, hoyISO) : 0;
  return { t, falta: t.cerrada ? "" : falta, toca, atraso,
           inicio: t.inicio, campo: masDias(t.campo, atraso),
           inicioCosecha: masDias(t.inicioCosecha, atraso), fin: masDias(t.fin, atraso) };
}

/* Qué se viene, sin pantalla (probado en pruebas.html).
   semanas: [{ desde, hasta, sembrar, bancales, cultivos: [..], pico, floja }]
   atrasado: { sembrar, bancales } — lo que ya tocaba; no entra en ninguna
     semana, para no inventar cuándo se va a hacer.
   libres: [{ sector, bancal, desde, sigue }] — bancales ya vacíos o que se
     vacían pronto y no tienen a nadie detrás en dos semanas. `sigue` es
     cuándo llega el próximo, o vacío. Solo los que tuvieron algo en el plan:
     un sector que no está en el plan (el frutillar) no es un hueco.
   `cosechandose`: claves de los cultivos con cosecha cargada en las últimas
     dos semanas. El catálogo puede esperarlos para más tarde, o haberlos dado
     por terminados: el hecho gana, y su generación más vieja en el campo
     cuenta en cosecha desde hoy. */
function queSeViene(gens, hoyISO, cosechandose = new Set()) {
  const lunes = lunesDe(hoyISO);
  const semanas = Array.from({ length: VIENE.semanas }, (_, i) => ({
    desde: masDias(lunes, i * 7), hasta: masDias(lunes, i * 7 + 6),
    sembrar: 0, bancales: 0, cultivos: new Map() }));
  const atrasado = { sembrar: 0, bancales: 0 };
  const semanaDe = (f) => semanas.find((s) => f >= s.desde && f <= s.hasta);
  const contadas = new Set();                  // una generación partida se siembra una vez
  const porBancal = new Map();

  const primera = new Map();                   // cultivo → su generación abierta más vieja en el campo
  const conFechas = gens.map((g) => ({ g, x: haciaAdelante(g, hoyISO) })).filter((p) => p.x);
  conFechas.forEach(({ g, x }) => {
    const k = claveArea(g.cultivo);
    if (!cosechandose.has(k) || x.t.cerrada || x.falta) return;
    if (!primera.has(k) || x.campo < primera.get(k).campo) primera.set(k, x);
  });

  conFechas.forEach(({ g, x }) => {
    const { t } = x;
    const camas = Number(g.camas) || 0;
    if (x.falta === "siembra") {
      const k = claveGen(g.cultivo, g.generacion);
      if (!contadas.has(k)) {
        contadas.add(k);
        const s = x.atraso ? atrasado : semanaDe(t.inicio);
        if (s) s.sembrar++;
      }
    }
    // Al bancal: trasplantes y siembras directas. Si lo que está atrasado es
    // la siembra en bandeja, el trasplante todavía no: cae en su semana corrida.
    if (x.falta) {
      const s = x.atraso && (x.falta === "campo" || t.directa) ? atrasado : semanaDe(x.campo);
      if (s) s.bancales += camas;
    }
    if (!t.cerrada) {
      const ya = primera.get(claveArea(g.cultivo)) === x;
      const desde = ya && x.inicioCosecha > hoyISO ? hoyISO : x.inicioCosecha;
      const fin = ya && x.fin < hoyISO ? hoyISO : x.fin;
      semanas.forEach((s) => {
        if (desde <= s.hasta && fin >= s.desde) s.cultivos.set(claveArea(g.cultivo), g.cultivo);
      });
    }
    if (terminadaEnBandeja(t, g)) return;
    // Plantada, con la cosecha pasada y sin terminar: sigue ahí, hasta hoy.
    const hasta = !t.cerrada && !x.falta && x.fin < hoyISO ? hoyISO : x.fin;
    lugaresDe(g, gens).forEach((l) => {
      const k = `${claveArea(l.sector)}|${l.bancal}`;
      const b = porBancal.get(k) || { sector: l.sector, bancal: Number(l.bancal), usos: [] };
      b.usos.push({ desde: x.campo, hasta });
      porBancal.set(k, b);
    });
  });

  const tope = masDias(hoyISO, VIENE.libreHasta);
  const libres = [];
  porBancal.forEach((b) => {
    b.usos.sort((p, q) => p.desde.localeCompare(q.desde));
    const empezados = b.usos.filter((u) => u.desde < hoyISO);
    if (!empezados.length) return;             // todavía no se usó esta temporada
    let fin = empezados.map((u) => u.hasta).sort().pop();
    let sigue = "";
    for (const u of b.usos.filter((v) => v.desde >= hoyISO)) {
      // El hueco se mide desde que se vacía o, si ya está vacío, desde hoy.
      if (u.desde > masDias(fin < hoyISO ? hoyISO : fin, VIENE.hueco)) { sigue = u.desde; break; }
      if (u.hasta > fin) fin = u.hasta;
    }
    if (fin <= tope) libres.push({ sector: b.sector, bancal: b.bancal, desde: fin, sigue });
  });
  libres.sort((a, b) => a.sector.localeCompare(b.sector, "es", { numeric: true }) || a.bancal - b.bancal);

  const promedio = semanas.reduce((a, s) => a + s.bancales, 0) / semanas.length;
  const mejor = Math.max(...semanas.map((s) => s.cultivos.size));
  return {
    atrasado, libres,
    semanas: semanas.map((s) => ({ ...s, cultivos: [...s.cultivos.values()].sort((a, b) => a.localeCompare(b, "es")),
      pico: s.bancales >= VIENE.picoDesde && s.bancales >= promedio * VIENE.pico,
      floja: mejor > 1 && s.cultivos.size < mejor * VIENE.floja })),
  };
}

// ==========================================================
// EL DIBUJO
// ==========================================================

// El cuadro del Inicio: en lugar del medio círculo, una barrita por semana
// con los bancales a plantar. No es un porcentaje: no hay "bien" ni "mal".
function relojQueViene(v) {
  const maximo = Math.max(1, ...v.semanas.map((s) => s.bancales));
  const barras = v.semanas.map((s, i) => {
    const alto = Math.max(2, (s.bancales / maximo) * 30);
    return `<rect class="viene-barra${s.pico ? " pico" : ""}" x="${13 + i * 16}" y="${(33 - alto).toFixed(1)}" width="12" height="${alto.toFixed(1)}" rx="2"/>`;
  }).join("");
  const picos = v.semanas.filter((s) => s.pico).length;
  const flojas = v.semanas.filter((s) => s.floja).length;
  const n = v.libres.length;
  return `<button type="button" class="reloj viene${n ? " tono-ojo" : ""}${relojAbierto === "viene" ? " abierto" : ""}"
      data-reloj="viene" aria-expanded="${relojAbierto === "viene"}">
    <svg viewBox="0 0 120 35" aria-hidden="true">${barras}</svg>
    <b>${num(n)}<small> ${n === 1 ? "bancal" : "bancales"}</small></b>
    <span class="reloj-titulo">¿Qué se viene?</span>
    <span class="reloj-detalle">${n ? "sin nada detrás en 4 semanas" : "sin huecos en 4 semanas"}${
      picos ? ` · ${plural(picos, "pico", "picos")} de plantación` : ""}${
      flojas ? ` · ${plural(flojas, "semana", "semanas")} con poca oferta` : ""}</span>
  </button>`;
}

// Medio bancal se escribe con decimal; los enteros, no.
const cuantosBancales = (n) => num(n, Number.isInteger(n) ? 0 : 1);

function detalleViene(d) {
  const v = d.viene;
  const porSector = new Map();
  v.libres.forEach((l) => {
    const k = `${l.sector}|${l.desde < d.hoyISO ? "" : l.desde}|${l.sigue}`;
    const x = porSector.get(k) || { sector: l.sector, desde: l.desde, sigue: l.sigue, bancales: [] };
    x.bancales.push(l.bancal);
    porSector.set(k, x);
  });
  const grupos = [...porSector.values()].sort((a, b) => a.desde.localeCompare(b.desde));
  const TOPE = 12;
  const a = v.atrasado;
  return `<div class="reloj-panel">
    <h3 class="subtitulo">Bancales sin nada detrás</h3>
    <p class="nota">Vacíos ahora o que se vacían en ${VIENE.libreHasta} días, y sin otro cultivo en las dos
      semanas siguientes. Sirve para decidir una siembra más o un abono verde antes de que quede el suelo descubierto.</p>
    ${grupos.length ? grupos.slice(0, TOPE).map((x) => `<div class="registro">
        <div><div class="detalle">${esc(x.sector)} ${esc(tramosDeBancales(x.bancales))}</div>
          <div class="cuando">${x.sigue ? `lo próximo llega el ${fechaCorta(x.sigue)}` : "sin nada más en el plan"}</div></div>
        <span class="etiqueta ${x.desde <= d.hoyISO ? "alerta" : "espera"}">${
          x.desde < d.hoyISO ? "vacío" : x.desde === d.hoyISO ? "hoy" : `desde el ${diaMes(x.desde)}`}</span>
      </div>`).join("") + tantosMas(grupos, TOPE)
      : `<p class="nota"><b>Ningún bancal queda sin nada detrás.</b></p>`}
    <h3 class="subtitulo">Semana por semana</h3>
    <div class="viene-tabla"><table>
      <thead><tr><th>Semana</th><th>Sembrar</th><th>Al bancal</th><th>En cosecha</th></tr></thead>
      <tbody>
        ${a.sembrar || a.bancales ? `<tr class="atrasado"><td>Atrasado</td><td>${a.sembrar || "—"}</td>
          <td>${a.bancales ? cuantosBancales(a.bancales) : "—"}</td><td></td></tr>` : ""}
        ${v.semanas.map((s, i) => `<tr><td>${i === 0 ? "Esta" : diaMes(s.desde)}</td>
          <td>${s.sembrar || "—"}</td>
          <td>${s.bancales ? cuantosBancales(s.bancales) : "—"}${s.pico ? ` <span class="etiqueta espera">pico</span>` : ""}</td>
          <td title="${esc(s.cultivos.join(", "))}">${plural(s.cultivos.length, "cultivo", "cultivos")}${
            s.floja ? ` <span class="etiqueta espera">poca</span>` : ""}</td></tr>`).join("")}
      </tbody></table></div>
    <p class="nota">Sembrar: generaciones. Al bancal: bancales a trasplantar o sembrar directo. Lo que está
      atrasado se cuenta aparte y corre su cosecha los mismos días. «Pico» es una semana con vez y media el
      promedio; «poca», con menos de la mitad de los cultivos de la mejor semana.</p>
  </div>`;
}
