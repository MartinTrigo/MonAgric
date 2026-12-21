// js/plan-catalogo.js — AMA Producción
//
// Plan → Catálogo (21/12, idea de la biblioteca de cultivos de Heirloom): todos
// los cultivos para mirar, con filtros, y desde cada uno su ficha o
// «Planificar». Y las semillas que hacen falta para lo que falta sembrar.
//
// Los datos son los de siempre: los días y el marco salen del catálogo
// (`perfil`), la familia, la helada, la exigencia y las semillas por gramo de
// las fichas (`FICHAS`, que se piden al abrir esta pantalla).

let filtrosCatalogo = { texto: "", familia: "", siembra: "", helada: "", exigencia: "", plan: "" };
// El cultivo que se eligió en el catálogo para planificar: lo toma el
// formulario de Plan → Cultivos al prepararse, y lo borra.
let cultivoParaPlanificar = "";

const TEXTO_HELADA = { sensible: "No aguanta la helada", tolera: "Aguanta las ligeras",
                       resiste: "Resiste heladas fuertes" };
const TEXTO_EXIGENCIA = { alta: "Muy exigente", media: "Exigencia media", baja: "Poco exigente",
                          mejora: "Mejora el suelo" };

const fichaDe = (cultivo) => FICHAS?.fichas?.[cultivo] || null;
// Cómo se siembra según el catálogo: "almacigo", "directa" o "" si no lo dice.
const comoSeSiembra = (cultivo) => {
  const t = perfil(cultivo)?.tipo_siembra || "";
  return /almácigo|almacigo/i.test(t) ? "almacigo" : t ? "directa" : "";
};
const esDirecta = (cultivo) => comoSeSiembra(cultivo) === "directa";

// Todo lo que se puede filtrar de un cultivo, junto.
function datosDeCatalogo(cultivo, gens) {
  const p = perfil(cultivo) || {};
  const f = fichaDe(cultivo) || {};
  const suyas = gens.filter((g) => claveArea(g.cultivo) === claveArea(cultivo));
  return {
    cultivo, p, f,
    familia: f.familia || "",
    siembra: comoSeSiembra(cultivo),
    helada: f.helada || "",
    exigencia: f.exigencia || "",
    enPlan: !!enPlan(cultivo) || suyas.length > 0,
    generaciones: suyas.length,
  };
}

function cultivosDelCatalogo() {
  const gens = leer(LS.generaciones, []) || [];
  return cultivosDisponibles().map((c) => datosDeCatalogo(c, gens));
}

function filtrarCatalogo(lista, fl = filtrosCatalogo) {
  const plano = (s) => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const t = plano(fl.texto.trim());
  return lista.filter((d) =>
    (!t || plano(`${d.cultivo} ${d.familia} ${d.f.especie || ""}`).includes(t))
    && (!fl.familia || d.familia === fl.familia)
    && (!fl.siembra || d.siembra === fl.siembra)
    && (!fl.helada || d.helada === fl.helada)
    && (!fl.exigencia || d.exigencia === fl.exigencia)
    && (!fl.plan || (fl.plan === "si") === d.enPlan));
}

function tarjetaDeCatalogo(d) {
  const { p, f } = d;
  const aCosecha = d.siembra === "directa" ? p.dias_a_cosecha : p.dias_trasplante_cosecha;
  const datos = [
    { directa: "Siembra directa", almacigo: "Almácigo" }[d.siembra] || "",
    aCosecha ? `${aCosecha} días a cosecha${d.siembra === "directa" ? "" : " del trasplante"}` : "",
    p.lineas_bancal ? `${p.lineas_bancal} líneas a ${num(p.distancia_cm)} cm` : "",
    p.rinde_ref_kg_m2 ? `${num(p.rinde_ref_kg_m2, 1)} kg/m²` : "",
  ].filter(Boolean);
  const marcas = [
    d.helada ? `<span class="marca-cat helada-${d.helada}">${TEXTO_HELADA[d.helada]}</span>` : "",
    d.exigencia ? `<span class="marca-cat">${TEXTO_EXIGENCIA[d.exigencia] || esc(d.exigencia)}</span>` : "",
  ].join("");
  return `<div class="cat-cultivo${d.enPlan ? " en-plan" : ""}">
    <div class="cat-cab">
      <span class="cat-emoji" style="background:${colorEtapa(d.cultivo, "almacigo")}">${f.emoji || "🌱"}</span>
      <div>
        <b>${esc(d.cultivo)}</b>
        <small>${esc(d.familia || "")}${d.enPlan
          ? ` · <span class="cat-en-plan">${d.generaciones ? `${d.generaciones} gen. en el plan` : "en el plan"}</span>` : ""}</small>
      </div>
    </div>
    <div class="cat-datos">${datos.map(esc).join(" · ")}</div>
    ${marcas ? `<div class="cat-marcas">${marcas}</div>` : ""}
    <div class="cat-botones">
      <button type="button" class="secundario" data-ficha="${esc(d.cultivo)}">Ficha</button>
      <button type="button" class="principal" data-planificar-cultivo="${esc(d.cultivo)}">Planificar</button>
    </div>
  </div>`;
}

function grillaDelCatalogo() {
  const todos = cultivosDelCatalogo();
  const vistos = filtrarCatalogo(todos);
  return `<p class="nota">${vistos.length === todos.length
      ? `${todos.length} cultivos` : `${vistos.length} de ${todos.length} cultivos`}</p>
    ${vistos.length ? `<div class="cat-grilla">${vistos.map(tarjetaDeCatalogo).join("")}</div>`
      : `<p class="nota">Ningún cultivo cumple todo eso. <button type="button" class="enlace" data-limpiar-catalogo>Sacar los filtros</button></p>`}`;
}

function pantallaCatalogo() {
  const todos = cultivosDelCatalogo();
  const familias = [...new Set(todos.map((d) => d.familia).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es"));
  const fl = filtrosCatalogo;
  const opciones = (nombre, pares) => `<select data-filtro-catalogo="${nombre}">
    ${pares.map(([v, t]) => `<option value="${esc(v)}"${fl[nombre] === v ? " selected" : ""}>${esc(t)}</option>`).join("")}
  </select>`;
  return `
  <div class="tarjeta">
    <h2>Catálogo de cultivos</h2>
    ${barraDePlan("catalogo")}
    <p class="nota">Los cultivos que conoce la app, para mirar y elegir. Los días
    y el marco son del catálogo, comunes a las seis chacras; lo que pasa en tu
    chacra lo dice la ficha de cada uno.</p>
    <div class="cat-filtros">
      <input type="search" data-filtro-catalogo="texto" value="${esc(fl.texto)}"
             placeholder="Buscar (nombre, familia, especie)…" autocomplete="off">
      ${opciones("plan", [["", "En el plan o no"], ["si", "En el plan"], ["no", "Fuera del plan"]])}
      ${opciones("familia", [["", "Todas las familias"], ...familias.map((x) => [x, x])])}
      ${opciones("siembra", [["", "Almácigo o directa"], ["almacigo", "Almácigo"], ["directa", "Siembra directa"]])}
      ${opciones("helada", [["", "Con o sin helada"], ...Object.entries(TEXTO_HELADA)])}
      ${opciones("exigencia", [["", "Cualquier exigencia"], ...Object.entries(TEXTO_EXIGENCIA)])}
    </div>
    ${FICHAS ? "" : `<p class="nota">Trayendo las fichas (familia, helada, exigencia)…</p>`}
    <div id="grilla-catalogo">${grillaDelCatalogo()}</div>
  </div>`;
}

// «Planificar» lleva a Plan → Cultivos con ese cultivo elegido (desde el
// catálogo y desde la ficha).
function engancharPlanificar(donde = document) {
  donde.querySelectorAll("[data-planificar-cultivo]").forEach((b) => {
    b.onclick = () => {
      cultivoParaPlanificar = b.dataset.planificarCultivo;
      vistaPlan = "planificar";
      cultivoAbierto = "";
      render("plan");
      window.scrollTo(0, 0);
    };
  });
}

function prepararCatalogo() {
  engancharPlanificar();
  const grilla = $("#grilla-catalogo");
  if (!grilla) return;
  if (!FICHAS) traerFichasTexto();
  // Filtrar cambia solo la grilla: así el buscador no pierde el foco.
  const enganchar = () => {
    engancharPlanificar(grilla);
    grilla.querySelectorAll("[data-ficha]").forEach((b) => {
      b.onclick = () => { cultivoAbierto = b.dataset.ficha; render("plan"); window.scrollTo(0, 0); };
    });
    const limpiar = grilla.querySelector("[data-limpiar-catalogo]");
    if (limpiar) limpiar.onclick = () => {
      filtrosCatalogo = { texto: "", familia: "", siembra: "", helada: "", exigencia: "", plan: "" };
      render("plan", true);
    };
  };
  document.querySelectorAll("[data-filtro-catalogo]").forEach((el) => {
    el.addEventListener(el.tagName === "INPUT" ? "input" : "change", () => {
      filtrosCatalogo = { ...filtrosCatalogo, [el.dataset.filtroCatalogo]: el.value };
      grilla.innerHTML = grillaDelCatalogo();
      enganchar();
    });
  });
  enganchar();
}

/* ---- Semillas de la temporada (21/12) ----
   Para las generaciones del plan que todavía no se sembraron: cuántas plantas
   van (el marco de la chacra o el del catálogo, con el largo de bancal de su
   sector), cuántas semillas con lo de más por las que no nacen, y cuántos
   gramos con las semillas por gramo de la ficha. Una semilla por alvéolo en
   almácigo; en siembra directa se tira más. */
const MARGEN_SEMILLA = { almacigo: 0.2, directa: 0.5 };

function semillasDeLaTemporada(gens = leer(LS.generaciones, []) || []) {
  const porCultivo = new Map();
  gens.filter((g) => !esSembrada(g)).forEach((g) => {
    const k = claveArea(g.cultivo);
    if (!porCultivo.has(k)) porCultivo.set(k, { cultivo: g.cultivo, gens: new Set(), plantas: 0 });
    const fila = porCultivo.get(k);
    const ya = enPlan(g.cultivo) || {};
    const p = perfil(g.cultivo) || {};
    fila.gens.add(Number(g.generacion) || 0);
    fila.plantas += plantasDe({
      bancales: aNumero(g.camas) || 0, sector: g.sector || "",
      lineas: Number(ya.lineas || p.lineas_bancal) || 0,
      distancia_cm: aNumero(ya.distancia_cm || p.distancia_cm) || 0,
    });
  });
  return [...porCultivo.values()].map((f) => {
    const directa = esDirecta(f.cultivo);
    const semillas = Math.ceil(f.plantas * (1 + MARGEN_SEMILLA[directa ? "directa" : "almacigo"]));
    const porGramo = Number(fichaDe(f.cultivo)?.semillas_g) || 0;
    return { cultivo: f.cultivo, generaciones: f.gens.size, plantas: f.plantas, directa,
             semillas, gramos: porGramo && semillas ? semillas / porGramo : null };
  }).sort((a, b) => a.cultivo.localeCompare(b.cultivo, "es"));
}

// Los gramos como se compran: con decimales solo si son pocos.
const textoGramos = (g) => (g == null ? "—" : g < 1 ? "menos de 1 g"
  : g < 10 ? `${num(g, 1)} g` : g < 1000 ? `${num(Math.ceil(g))} g` : `${num(g / 1000, 2)} kg`);

function tarjetaSemillas() {
  const filas = semillasDeLaTemporada();
  if (!filas.length) return "";
  if (!FICHAS) traerFichasTexto();
  return `<div class="tarjeta" data-parte="semillas">
    <h2>Semillas para lo que falta sembrar <small>${filas.length} cultivos</small></h2>
    <p class="nota">De las generaciones del plan que todavía no se sembraron.
    Lleva un ${Math.round(MARGEN_SEMILLA.almacigo * 100)} % de más en almácigo y un
    ${Math.round(MARGEN_SEMILLA.directa * 100)} % en siembra directa, por las que no nacen.
    Los gramos son aproximados: las semillas por gramo cambian con la variedad.</p>
    <table class="tabla-semillas">
      <thead><tr><th>Cultivo</th><th>Gen.</th><th>Plantas</th><th>Semillas</th><th>Gramos</th></tr></thead>
      <tbody>${filas.map((f) => `<tr>
        <td>${esc(f.cultivo)}${f.directa ? " <small>directa</small>" : ""}</td>
        <td>${f.generaciones}</td>
        <td>${f.plantas ? num(f.plantas) : "—"}</td>
        <td>${f.semillas ? num(f.semillas) : "—"}</td>
        <td>${f.plantas ? textoGramos(f.gramos) : "—"}</td>
      </tr>`).join("")}</tbody>
    </table>
    ${filas.some((f) => !f.plantas) ? `<p class="nota">«—» en plantas: a esa generación le faltan
      los bancales o el marco.</p>` : ""}
  </div>`;
}
