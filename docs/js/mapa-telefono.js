// js/mapa-telefono.js — AMA Producción
//
// El mapa de cultivos en el teléfono (22/12): los sectores uno debajo del otro,
// a lo ancho de la pantalla, para mirar en el campo. No edita nada: ubicar,
// mover y verificar sigue siendo en la computadora (plan-mapa.js).
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos.

// La generación tocada, con su detalle abierto abajo.
let genMapaTelefono = "";

// Menos de esto por bancal y no se lee ni se acierta con el dedo.
const MIN_BANCAL_TELEFONO = 20;

/* Un sector de 27 bancales no entra en un teléfono: se parte en franjas
   parejas, una debajo de la otra (1 a 14 y 15 a 27), en vez de achicarlo o de
   obligar a correrlo de costado. Devuelve [[desde, hasta], …]. */
function franjasDeSector(n, entran) {
  const cuantas = Math.ceil(n / Math.max(1, entran));
  const largo = Math.ceil(n / cuantas);
  return Array.from({ length: cuantas }, (_, i) => [i * largo + 1, Math.min(n, (i + 1) * largo)]);
}

// Bancales sueltos en tramos seguidos: [1, 2, 5] → [[1, 2], [5, 5]].
function tramosSeguidos(bancales) {
  const tramos = [];
  bancales.slice().sort((a, b) => a - b).forEach((b) => {
    const t = tramos[tramos.length - 1];
    if (t && b <= t[1] + 1) t[1] = b; else tramos.push([b, b]);
  });
  return tramos;
}

function mapaTelefono() {
  const todas = leer(LS.generaciones, []) || [];
  const plantadas = plantadasDe(todas);
  const lista = sectores().filter((s) => Number(s.bancales) > 0);
  const e = escalaTemporada();
  const pct = (y) => (y * 100) / e.alto;

  if (!lista.length) {
    return `<div class="tarjeta"><h2>Mapa de cultivos</h2>${barraDePlan("mapa")}
      <p class="nota">Todavía no hay sectores. Cargalos en Configuración.</p></div>`;
  }

  const meses = [];
  for (const cur = new Date(e.d0); cur < e.d1; cur.setMonth(cur.getMonth() + 1)) {
    meses.push({ nombre: MESES_CORTOS[cur.getMonth()], top: pct(e.y(isoDe(cur))) });
  }
  const hoyY = pct(e.y(hoy()));
  // Lo que se come el margen de la página, la tarjeta y la columna de meses.
  const entran = Math.max(8, Math.floor((window.innerWidth - 92) / MIN_BANCAL_TELEFONO));

  const mitades = mitadesDe(todas);

  const bloques = (g, sector, desde, hasta, columnas, anchoBancal) => {
    const o = ocupacionDe(g);
    if (!o) return "";
    const top = Math.max(0, pct(e.y(o.desde))), fin = Math.min(100, pct(e.y(o.hasta)));
    if (fin <= top) return "";
    const bs = lugaresDe(g, todas)
      .filter((l) => claveArea(l.sector) === claveArea(sector) && l.bancal >= desde && l.bancal <= hasta)
      .map((l) => l.bancal);
    const real = plantadas.has(g.id);
    // Acostado solo si la palabra más larga entra sin cortarse (unos 6 px por letra).
    const palabra = Math.max(...String(g.cultivo).split(/\s+/).map((p) => p.length));
    // Medio bancal: media columna, al lado de la que lo comparte.
    const mitad = mitades.get(g.id), media = mitad !== undefined;
    const entra = (n) => (media ? 0.5 : n) * anchoBancal >= palabra * 6 + 7;
    return tramosSeguidos(bs).map(([a, z]) => `<div data-mapa-gen="${esc(g.id)}"
      class="mt-puesta${media ? " media" : ""}${real ? " real" : " plan"}${entra(z - a + 1) ? " acostada" : ""}${g.id === genMapaTelefono ? " elegida" : ""}"
      style="--c:${colorEtapa(g.cultivo, "cosecha")};left:${((a - desde + (media ? mitad / 2 : 0)) * 100) / columnas}%;width:${
        ((media ? 0.5 : z - a + 1) * 100) / columnas}%;top:${top}%;height:${fin - top}%"><span>${
        esc(g.cultivo)} ${nombreGen(g)}</span></div>`).join("");
  };

  const sectorHtml = (s, i) => {
    const n = Number(s.bancales);
    const aca = todas.filter((g) => ocupacionDe(g)
      && lugaresDe(g, todas).some((l) => claveArea(l.sector) === claveArea(s.sector)))
      // La que arranca después va encima: si dos comparten bancal, de la de
      // abajo se sigue viendo la punta.
      .sort((a, b) => ocupacionDe(a).desde.localeCompare(ocupacionDe(b).desde));
    const franjas = franjasDeSector(n, entran);
    const columnas = franjas[0][1];
    return `<section class="mt-sector" id="mt-sector-${i}">
      <h3>${esc(s.sector)} <small>${n} bancales${aca.length ? ` · ${aca.length} ${
        aca.length === 1 ? "generación" : "generaciones"}` : ""}</small></h3>
      ${!aca.length ? `<p class="nota">Nada planificado ni plantado.</p>` : franjas.map(([a, z]) => `
      <div class="mt-franja">
        <div class="mt-numeros">${Array.from({ length: columnas }, (_, k) =>
          `<span>${a + k <= z ? a + k : ""}</span>`).join("")}</div>
        <div class="mt-meses">${meses.map((m) => `<span style="top:${m.top}%">${m.nombre}</span>`).join("")}</div>
        <div class="mt-grilla" style="width:${((z - a + 1) * 100) / columnas}%;--n:${z - a + 1}">
          ${meses.slice(1).map((m) => `<i class="mt-linea" style="top:${m.top}%"></i>`).join("")}
          ${aca.map((g) => bloques(g, s.sector, a, z, z - a + 1, (window.innerWidth - 92) / columnas)).join("")}
          ${hoyY >= 0 && hoyY <= 100 ? `<i class="mt-hoy" style="top:${hoyY}%"></i>` : ""}
        </div>
      </div>`).join("")}
    </section>`;
  };

  const sinLugar = todas.filter((g) => !estaUbicada(g) && !plantadas.has(g.id)).length;
  const sel = todas.find((g) => g.id === genMapaTelefono);
  return `<div class="tarjeta">
    <h2>Mapa de cultivos <small>solo para ver</small></h2>
    ${barraDePlan("mapa")}
    <div class="mt-indice">${lista.map((s, i) =>
      `<button type="button" class="chip-cultivo" data-ir-sector="${i}">${esc(s.sector)}</button>`).join("")}</div>
    <p class="nota">Los números de arriba son los bancales; hacia abajo, los meses. Tocá un cultivo
      para ver su detalle.${sinLugar ? ` ${sinLugar === 1 ? "Hay 1 generación" : `Hay ${sinLugar} generaciones`} sin
      lugar: se ubican desde la computadora.` : ""}</p>
    <div class="mt-leyenda"><span><i class="real"></i>plantado</span><span><i class="plan"></i>planificado</span>
      <span><i class="hoy"></i>hoy</span></div>
    ${lista.map(sectorHtml).join("")}
  </div>
  ${sel ? detalleMapaTelefono(sel, todas) : ""}`;
}

function detalleMapaTelefono(g, todas) {
  const o = ocupacionDe(g);
  const plantada = plantadasDe(todas).has(g.id);
  const lugares = lugaresDe(g, todas);
  // Con quién comparte el bancal, entren juntas o no.
  const juntas = [...new Set(lugares.flatMap((l) => coincidenCon(g, l.sector, [l.bancal], todas)))];
  return `<aside class="mt-detalle" role="dialog" aria-label="${esc(g.cultivo)} ${nombreGen(g)}">
    <button type="button" class="cerrar-panel" id="cerrar-mapa-gen" aria-label="Cerrar">&times;</button>
    <b>${esc(g.cultivo)} ${nombreGen(g)}</b>
    <span>${plantada ? "Plantada" : "Planificada"} en ${esMedioBancal(g) && lugares.length === 1 ? "medio bancal de " : ""}${esc(textoDeLugares(lugares))}${
      o ? ` · ${fechaCorta(o.desde)} a ${fechaCorta(o.hasta)}` : ""}</span>
    ${plantada && !g.lugar_verificado ? `<span class="lz-perdida">Lugar según el registro, sin verificar en el campo.</span>` : ""}
    ${comparacionDeLaElegida(g, todas)}
    ${juntas.length ? `<span>Comparte bancal en esas fechas con ${
      juntas.map((x) => `${esc(x.cultivo)} ${nombreGen(x)}`).join(", ")}.</span>` : ""}
  </aside>`;
}

function prepararMapaTelefono() {
  document.querySelectorAll("[data-ir-sector]").forEach((b) => {
    b.onclick = () => $(`#mt-sector-${b.dataset.irSector}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  document.querySelectorAll("[data-mapa-gen]").forEach((el) => {
    el.onclick = () => {
      genMapaTelefono = genMapaTelefono === el.dataset.mapaGen ? "" : el.dataset.mapaGen;
      render("plan", true);
    };
  });
  const cerrar = $("#cerrar-mapa-gen");
  if (cerrar) cerrar.onclick = () => { genMapaTelefono = ""; render("plan", true); };
}
