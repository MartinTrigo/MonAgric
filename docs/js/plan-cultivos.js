// js/plan-cultivos.js — AMA Producción
//
// Plan → Cultivos: alta de series de generaciones, edición de cada una
// (fechas, bancales, variedad, partir), marco y rinde por cultivo.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos. Se partió app.js el 30/09/2026 sin cambiar código.

// ---- Planificar generaciones desde la app ----
// Escalonar un cultivo es la decisión central de la temporada: nueve
// generaciones de brócoli cada dos semanas dan cosecha continua, y una sola
// grande da un pico y después nada. Se carga así, como serie, porque es como
// se piensa; cargar nueve fechas a mano invita a equivocarse.
// ---- Editar lo planificado ----
// Qué cultivo está desplegado en la lista, qué generación se está editando y
// de qué cultivo se está cambiando el marco. Fuera del render para que un
// redibujado no cierre lo que se estaba mirando.
let cultivoEditando = "";
let genEditando = "";
let marcoEditando = "";

// El día en que arranca una generación: la bandeja, o el bancal si es directa.
const arranqueDe = (g) => g.fecha_almacigo || g.fecha_campo || "";
const esSembrada = (g) => (("sembrada" in g) ? g.sembrada : g.estado === "Sembrado");

/* Por qué una generación sembrada no se puede sacar del plan (17/12, pedido
   de Martín: la ✕ no aparecía y no se entendía por qué). Una siembra es algo
   que pasó: si se borra la generación, sus siembras quedan sueltas y el
   tablero las sigue contando. Lo que se hace en cambio depende del caso. */
/* Sacar una generación del plan, con 5 segundos para deshacer (21/12, idea
   de Heirloom; antes era una pregunta). Desaparece al instante de la
   pantalla, pero el pedido al servicio y el plan del cultivo se mandan
   recién al pasar los 5 segundos: deshacer no tiene que mandar nada. Si la
   app se cierra antes, se manda en ese momento. */
let sacadaPendiente = null;
function sacarDelPlanConDeshacer(g, despues = () => {}) {
  confirmarSacada();                       // la anterior, si quedaba en espera
  const sinEsta = () => (leer(LS.generaciones, []) || []).filter((x) => x.id !== g.id);
  escribir(LS.generaciones, sinEsta());
  despues();
  render("plan", true);
  const pendiente = {
    g,
    confirmar: () => {
      guardarRegistro("generacion_borrar", { generacion_id: g.id }, "");
      // Si una sincronización la trajo de vuelta en esos segundos, se saca otra vez.
      const quedan = sinEsta();
      escribir(LS.generaciones, quedan);
      replanearCultivo(g.cultivo, quedan);
    },
  };
  pendiente.t = setTimeout(confirmarSacada, 5000);
  sacadaPendiente = pendiente;
  mostrarDeshacer(`${g.cultivo} ${nombreGen(g)} sacada del plan`, () => {
    clearTimeout(pendiente.t);
    sacadaPendiente = null;
    const todas = leer(LS.generaciones, []) || [];
    if (!todas.some((x) => x.id === g.id)) escribir(LS.generaciones, [...todas, g]);
    render("plan", true);
    aviso(`${g.cultivo} ${nombreGen(g)} vuelve al plan`);
  });
}
function confirmarSacada() {
  const p = sacadaPendiente;
  if (!p) return;
  sacadaPendiente = null;
  clearTimeout(p.t);
  p.confirmar();
  $("#deshacer")?.classList.add("oculto");
}
// Cerrar la app o pasarla al fondo no puede dejar el pedido sin mandar.
window.addEventListener("pagehide", confirmarSacada);
document.addEventListener("visibilitychange", () => { if (document.hidden) confirmarSacada(); });

function mostrarDeshacer(texto, alDeshacer) {
  let el = $("#deshacer");
  if (!el) {
    el = document.createElement("div");
    el.id = "deshacer";
    el.className = "aviso deshacer oculto";
    document.body.appendChild(el);
  }
  el.innerHTML = `<span>${esc(texto)}</span> <button type="button">Deshacer</button>`;
  el.querySelector("button").onclick = () => { el.classList.add("oculto"); alDeshacer(); };
  el.classList.remove("oculto");
  clearTimeout(mostrarDeshacer._t);
  mostrarDeshacer._t = setTimeout(() => el.classList.add("oculto"), 5000);
}

function porQueNoSeBorra(g) {
  const terminada = typeof cierreDe === "function" && cierreDe(g);
  return `<b>No se puede sacar del plan: ya tiene siembra cargada${
    g.sembrada_el ? ` (el ${fechaCorta(g.sembrada_el)})` : ""}.</b> Según el caso:
    <br>· <b>Si se cargó con el número equivocado</b> (era de otra generación): corregí la siembra en
    Siembras → Últimos movimientos → Corregir. Sin siembras, la ✕ aparece y se puede sacar.
    ${terminada ? `<br>· Ya está terminada: no ocupa bancal ni cuenta como pendiente.`
      : `<br>· <b>Si se perdió o se decidió no plantarla</b>: terminala en Cosechas → «Terminar una generación».
    Deja de figurar como pendiente y libera el bancal.`}`;
}

/* Cuántos días pasa en bandeja este cultivo EN ESTE PLAN: los que ya tienen
   sus generaciones con fecha a campo. Si todas dicen lo mismo, ese es el dato;
   si no coinciden, se toma el que más se repite. Sirve para que las
   generaciones nuevas salgan iguales a las que ya estaban: antes las nuevas
   se calculaban con el catálogo por estación (30 días en primavera) y las
   que venían del plan tenían 40, así que el mismo repollo trasplantaba en
   fechas distintas según cuándo se lo había cargado (28/09). */
function diasBandejaDelCultivo(cultivo, gens = leer(LS.generaciones, []) || []) {
  const cuenta = {};
  gens.filter((g) => claveArea(g.cultivo) === claveArea(cultivo) && g.fecha_almacigo && g.fecha_campo)
    .forEach((g) => {
      const d = diaDe(g.fecha_campo) - diaDe(g.fecha_almacigo);
      if (d > 0) cuenta[d] = (cuenta[d] || 0) + 1;
    });
  const [dias] = Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0] || [];
  return dias ? Number(dias) : 0;
}

// En cuántas partes iguales se puede partir: las que dejan bancales enteros.
function partesPosibles(g) {
  const c = Number(g.camas) || 0;
  if (c < 2 || !Number.isInteger(c)) return [];
  return Array.from({ length: c - 1 }, (_, i) => i + 2).filter((k) => c % k === 0);
}

function formularioGeneracion(g) {
  const sembrada = esSembrada(g);
  const directa = g.metodo === "Siembra directa" || (!g.fecha_almacigo && g.fecha_campo);
  const bloqueo = sembrada ? " disabled" : "";
  return `<form class="editar-gen" data-form-gen="${esc(g.id)}">
    <div class="fila">
      <div>
        <label>¿Cómo se siembra?</label>
        <select name="metodo"${bloqueo}>
          <option value="Trasplante"${directa ? "" : " selected"}>En almácigo</option>
          <option value="Siembra directa"${directa ? " selected" : ""}>Siembra directa</option>
        </select>
      </div>
      <div>
        <label>Bancales</label>
        <input type="text" name="camas" inputmode="decimal" value="${esc(String(g.camas || ""))}">
      </div>
    </div>
    <label>Variedad</label>
    <input type="text" name="variedad" maxlength="40" value="${esc(g.variedad || "")}">
    <div class="fila">
      <div class="solo-almacigo"${directa ? " hidden" : ""}>
        <label>Siembra en bandeja</label>
        <input type="date" name="almacigo" value="${esc(g.fecha_almacigo || "")}"${bloqueo}>
      </div>
      <div>
        <label class="rotulo-campo">${directa ? "Siembra en el bancal" : "A campo <small>(opcional)</small>"}</label>
        <input type="date" name="campo" value="${esc(g.fecha_campo || "")}"${bloqueo}>
      </div>
    </div>
    <!-- Dónde va. Antes solo se podía elegir en el mapa, que en el teléfono no
         está: una generación cargada sin sector no tenía cómo recibirlo y había
         que borrarla y cargarla de nuevo (03/10, un productor). -->
    <div class="fila">
      <div>
        <label>Sector</label>
        <select name="sector">
          <option value="">Sin asignar</option>
          ${sectores().map((s) => `<option${claveArea(s.sector) === claveArea(g.sector) ? " selected" : ""}>${esc(s.sector)}</option>`).join("")}
        </select>
      </div>
      <div>
        <label>Desde el bancal <small>(opcional)</small></label>
        <input type="text" name="desde" inputmode="numeric" value="${bancalesDe(g).length ? Math.min(...bancalesDe(g)) : ""}">
      </div>
    </div>
    ${sembrada ? `<p class="nota">Ya se sembró${g.sembrada_el ? ` el ${fechaCorta(g.sembrada_el)}` : ""}:
      las fechas planificadas quedan como línea de base para comparar, y lo que
      sigue se calcula con lo que se registra. Si la fecha de siembra está mal,
      se arregla con Corregir en Siembras → Últimos movimientos.</p>` : ""}
    <div class="editar-gen-botones">
      <button class="principal">Guardar</button>
      <button type="button" class="secundario" data-cancelar-gen>Cancelar</button>
    </div>
    ${partesPosibles(g).length ? `<div class="partir">
      <span>Partir para ubicarla en bancales separados:</span>
      ${partesPosibles(g).map((k) => `<button type="button" class="secundario"
        data-partir="${esc(g.id)}" data-partes="${k}">${k} de ${(Number(g.camas) || 0) / k}</button>`).join("")}
    </div>` : ""}
  </form>`;
}

function cultivoEditable(cultivo, lista, todas) {
  const bancales = lista.reduce((a, g) => a + (Number(g.camas) || 0), 0);
  const ya = enPlan(cultivo) || {};
  const p = perfil(cultivo) || {};
  const abierto = claveArea(cultivoEditando) === claveArea(cultivo) || estaDesplegado("cultivo:" + claveArea(cultivo));
  return `<details class="gen-cultivo" data-cultivo-lista="${esc(cultivo)}"
    data-recordar="${esc("cultivo:" + claveArea(cultivo))}"${abierto ? " open" : ""}>
    <summary><i class="lz-color" style="background:${colorEtapa(cultivo, "campo")}"></i>${
      esc(cultivo)} <span>${lista.length} generación(es) · ${num(bancales, 1)} bancales${
      ya.cosecha_esperada_kg ? ` · ${num(ya.cosecha_esperada_kg)} kg` : ""}</span></summary>
    <div class="cultivo-acciones">
      <button type="button" class="secundario" data-sumar-a="${esc(cultivo)}">+ Generaciones</button>
      <button type="button" class="secundario" data-marco="${esc(cultivo)}">Marco y rinde</button>
      <button type="button" class="secundario" data-ficha="${esc(cultivo)}">Ficha</button>
    </div>
    ${claveArea(marcoEditando) === claveArea(cultivo) ? `<form class="editar-gen" data-form-marco="${esc(cultivo)}">
      <div class="fila">
        <div><label>Líneas por bancal</label>
          <input type="text" name="lineas" inputmode="numeric" value="${esc(String(ya.lineas || p.lineas_bancal || ""))}"></div>
        <div><label>Distancia (cm)</label>
          <input type="text" name="distancia" inputmode="numeric" value="${esc(String(ya.distancia_cm || p.distancia_cm || ""))}"></div>
      </div>
      <label>Rinde esperado (kg/m²)</label>
      <input type="text" name="rinde" inputmode="decimal" value="${esc(String(ya.rinde_kg_m2 || p.rinde_ref_kg_m2 || ""))}">
      ${lista.some((g) => g.fecha_almacigo) ? `
      <label>Días en almácigo <small>(todas las generaciones sin sembrar)</small></label>
      <input type="text" name="bandeja" inputmode="numeric" value="${
        diasBandejaDelCultivo(cultivo, todas) || diasAlmacigo(cultivo, arranqueDe(lista[0])) || ""}">
      <p class="nota">De la siembra en bandeja al bancal. Se escribe la fecha a campo de
      cada generación, así todas trasplantan igual. De ahí a la cosecha van
      ${p.dias_trasplante_cosecha ? `${p.dias_trasplante_cosecha} días` : "los días"} del catálogo.</p>` : ""}
      <div class="editar-gen-botones">
        <button class="principal">Guardar</button>
        <button type="button" class="secundario" data-cancelar-marco>Cancelar</button>
      </div>
    </form>` : ""}
    ${lista.map((g) => {
      const sembrada = esSembrada(g);
      const directa = !g.fecha_almacigo;
      return `<div class="registro${g.id === genEditando ? " editando" : ""}" data-fila-gen="${esc(g.id)}">
        <div>
          <div class="detalle">${nombreGen(g, todas)}${
            sembrada ? ` <span class="etiqueta ok">sembrada</span>` : ""}</div>
          <div class="cuando">${(() => {
            // Lo real si ya pasó, lo previsto si no: lo mismo que dibuja la barra.
            const t = tramosDe(g);
            const arranque = fechaCorta((sembrada && g.sembrada_el) || arranqueDe(g));
            return directa ? `${arranque} · directa`
              : `${arranque} · en bandeja${t?.campo ? `, a campo ${fechaCorta(t.campo)}` : ""}`;
          })()}${
            g.camas ? ` · ${num(g.camas, 1)} bancal(es)` : ""}${
            g.sector ? ` · ${esc(g.sector)}${bancalesDe(g).length ? " " + bancalesDe(g).join(", ") : ""}` : ""}</div>
        </div>
        <button type="button" class="quitar editar" data-editar-gen="${esc(g.id)}"
          aria-label="Editar" title="Editar">✎</button>
        ${sembrada ? `<button type="button" class="quitar bloqueada" data-no-borrar="${esc(g.id)}"
            aria-label="¿Por qué no se puede sacar?" title="¿Por qué no se puede sacar?">&times;</button>`
          : `<button type="button" class="quitar"
          data-borrar-gen="${esc(g.id)}" aria-label="Quitar del plan" title="Quitar del plan">&times;</button>`}
      </div>
      ${sembrada ? `<p class="nota no-borrar" data-por-que="${esc(g.id)}" hidden>${porQueNoSeBorra(g)}</p>` : ""}
      ${g.id === genEditando ? formularioGeneracion(g) : ""}`;
    }).join("")}
  </details>`;
}

/* Los cultivos de esta chacra, como botones arriba del buscador (21/12,
   idea de Heirloom): los que ya están en el plan de la temporada, los que
   más generaciones tienen primero. Un toque los elige; el buscador queda
   para los demás del catálogo. */
function chipsCultivosDeLaChacra(gens) {
  const cuenta = new Map();
  gens.forEach((g) => cuenta.set(g.cultivo, (cuenta.get(g.cultivo) || 0) + 1));
  (CFG?.plan || []).forEach((p) => { if (p.cultivo && !cuenta.has(p.cultivo)) cuenta.set(p.cultivo, 0); });
  const lista = [...cuenta].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 16);
  if (!lista.length) return "";
  return `<div class="chips-cultivo">${lista.map(([c]) =>
    `<button type="button" class="chip-cultivo" data-elegir-cultivo="${esc(c)}">
       <i style="background:${colorEtapa(c, "campo")}"></i>${esc(c)}</button>`).join("")}</div>`;
}

/* La serie dibujada antes de guardarla (21/12, idea de Heirloom): una barra
   por generación con almácigo, bancal y cosecha, sobre la franja de heladas,
   y en gris las que ya hay de ese cultivo. Así se ve si la serie entra en la
   temporada y si se encima con lo que ya está. */
function vistaPreviaSerie(cultivo, nuevas, ya = []) {
  if (!nuevas.length || !nuevas[0].inicio) return "";
  const previas = ya.map((g) => {
    const t = tramosDe(g) || {};
    return { nombre: `G${g.generacion}`, inicio: t.inicio, fin: t.fin, previa: true };
  }).filter((t) => t.inicio && t.fin);
  const todas = [...previas, ...nuevas];
  const desdes = todas.map((t) => t.inicio).filter(Boolean).sort();
  const hastas = todas.map((t) => t.fin || t.inicio).filter(Boolean).sort();
  const d0 = sumarDias(desdes[0], -7), d1 = sumarDias(hastas[hastas.length - 1], 7);
  const total = Math.max(1, diasEntre(d0, d1));
  const x = (iso) => Math.min(100, Math.max(0, diasEntre(d0, iso) / total * 100));
  const tramo = (a, b, color, titulo = "") => (a && b && b > a
    ? `<i style="left:${x(a)}%;width:${x(b) - x(a)}%;background:${color}" title="${esc(titulo)}"></i>` : "");
  // Los meses: una marca el día 1 de cada uno.
  const meses = [];
  for (let m = new Date(`${d0.slice(0, 7)}-01T12:00`); isoDe(m) <= d1; m.setMonth(m.getMonth() + 1)) {
    if (isoDe(m) >= d0) meses.push(`<span style="left:${x(isoDe(m))}%">${MESES_CORTOS[m.getMonth()]}</span>`);
  }
  const heladas = periodosDeHelada(d0, d1).map((p) =>
    `<i class="helada-${p.tipo}" style="left:${x(p.desde)}%;width:${x(p.hasta) - x(p.desde)}%"></i>`).join("");
  const fila = (t) => `<div class="serie-fila${t.previa ? " previa" : ""}">
      <span>${esc(t.nombre)}</span>
      <div class="serie-pista">${t.previa
        ? tramo(t.inicio, t.fin, "var(--sage-light)", "ya en el plan")
        : tramo(t.inicio, t.campo, colorEtapa(cultivo, "almacigo"), "en almácigo")
          + tramo(t.campo, t.inicioCosecha || t.fin, colorEtapa(cultivo, "campo"), "en el bancal")
          + tramo(t.inicioCosecha, t.fin, colorEtapa(cultivo, "cosecha"), "en cosecha")}</div>
    </div>`;
  return `<div class="serie-vista">
    <div class="serie-fila serie-meses"><span></span><div class="serie-pista">${meses.join("")}</div></div>
    ${heladas ? `<div class="serie-fila serie-heladas"><span>heladas</span><div class="serie-pista">${heladas}</div></div>` : ""}
    ${todas.map(fila).join("")}
  </div>`;
}

function pantallaPlanificar() {
  // Dentro de cada cultivo, por número de generación (G1, G2, G3…), igual
  // que el gráfico (09/10); las partes de una generación partida, por fecha.
  const gens = (leer(LS.generaciones, []) || [])
    .slice()
    .sort((a, b) => a.cultivo.localeCompare(b.cultivo)
      || (Number(a.generacion) || 0) - (Number(b.generacion) || 0)
      || arranqueDe(a).localeCompare(arranqueDe(b)));

  const porCultivo = new Map();
  gens.forEach((g) => {
    if (!porCultivo.has(g.cultivo)) porCultivo.set(g.cultivo, []);
    porCultivo.get(g.cultivo).push(g);
  });

  return `
  <div class="tarjeta">
    <h2>Cultivos de la temporada</h2>
    ${barraDePlan("planificar")}

    <!-- El formulario a la izquierda y lo planificado a la derecha, cada uno
         con su scroll: se carga una serie mirando qué hay. En el teléfono se
         apilan. -->
    <div class="planificar-dos">
    <div class="planificar-form">
    <p class="nota">Todo lo de un cultivo se decide acá: el marco de plantación,
    cuántas generaciones y cada cuánto. La superficie, las plantas y los kilos
    esperados salen de esos números, no se cargan aparte.</p>

    <form id="form-generaciones">
      <label>Cultivo</label>
      ${chipsCultivosDeLaChacra(gens)}
      ${buscadorCultivo("", "cultivo")}
      <p class="nota" id="tiempos-cultivo"></p>
      <label>Variedad <small>(opcional)</small></label>
      <input type="text" name="variedad" maxlength="40" autocomplete="off" placeholder="Ej: Corazón de buey">

      <h3 class="sub">Marco de plantación</h3>
      <p class="nota">Viene del catálogo. Si acá se hace distinto, cambialo:
      queda para esta chacra y de acá salen las plantas y los kilos.</p>
      <div class="fila">
        <div>
          <label>Líneas por bancal</label>
          <input type="text" name="lineas" inputmode="numeric">
        </div>
        <div>
          <label>Distancia (cm)</label>
          <input type="text" name="distancia" inputmode="numeric">
        </div>
      </div>
      <label>Rinde esperado (kg/m²)</label>
      <input type="text" name="rinde" inputmode="decimal">

      <h3 class="sub">Generaciones</h3>
      <label>¿Cómo se siembra?</label>
      <select name="metodo">
        <option value="Trasplante">En almácigo, para trasplantar</option>
        <option value="Siembra directa">Siembra directa</option>
      </select>

      <!-- Planificar desde la cosecha (21/12, idea de Heirloom): para el bolsón
           importa cuándo hay que tener lechuga, no cuándo sembrarla. -->
      <label>¿Qué fecha sabés?</label>
      <select name="desde_que">
        <option value="siembra">Cuándo sembrar</option>
        <option value="cosecha">Desde cuándo quiero cosechar</option>
      </select>
      <div class="fila">
        <div>
          <label id="etiqueta-desde">Primera siembra</label>
          <input type="date" name="desde" value="${hoy()}" required>
        </div>
        <div>
          <label>Generaciones</label>
          <input type="number" name="cuantas" value="1" min="1" max="30"
                 inputmode="numeric" required>
        </div>
      </div>

      <div class="fila">
        <div>
          <label>Cada cuántos días</label>
          <input type="number" name="cada" value="14" min="1" max="120"
                 inputmode="numeric">
        </div>
        <div>
          <label>Camas por generación</label>
          <input type="text" name="camas" inputmode="decimal" value="1">
        </div>
      </div>

      <div class="fila" id="bloque-bandeja">
        <div>
          <label>Bandeja de</label>
          <select name="alveolos">
            ${tiposBandeja().map((a) => `<option value="${a}">${a} alvéolos</option>`).join("")}
          </select>
        </div>
        <div>
          <label>De más, por las que fallan</label>
          <select name="margen">
            ${[0, 10, 20, 30, 50].map((m) => `<option value="${m}"${m === 20 ? " selected" : ""}>${m} %</option>`).join("")}
          </select>
        </div>
      </div>

      <label>Sector <small>(opcional, se ubica después en el mapa)</small></label>
      <select name="sector" data-parte="plan-op-sector" data-parte-modo="opciones">
        <option value="">Sin asignar</option>
        ${sectores().map((s) => `<option>${esc(s.sector)}</option>`).join("")}
      </select>

      <div class="calculo" id="calculo-generaciones"></div>
      <div id="vista-serie"></div>

      <button class="principal">Agregar al plan</button>
    </form>
    ${tarjetaCultivoNuevo()}
    </div>

    <div class="planificar-lista">
    <h3 class="sub">En el plan <small data-parte="plan-cuenta">${gens.length} generaciones</small></h3>
    <!-- Parte de contenido: al llegar datos cambia la lista y la caja queda, con
         su scroll. El formulario de la izquierda no se toca (ver actualizarPartes). -->
    <div class="lista-scroll" data-parte="plan-lista" data-parte-modo="contenido">
    ${porCultivo.size ? [...porCultivo.entries()].map(([cultivo, lista]) =>
        cultivoEditable(cultivo, lista, gens)).join("")
      : `<p class="nota">Todavía no hay generaciones planificadas.</p>`}
    </div>
    <p class="nota">✎ edita una generación: método, fechas, bancales, o partirla
    para ubicar sus bancales por separado. De las ya sembradas solo se cambian
    los bancales: la siembra es un hecho.</p>
    </div>
    </div>
  </div>`;
}

// Ir a Cultivos con un cultivo desplegado (y una generación abierta para
// editar). Es el único lugar donde se edita: el panel del gráfico y la ficha
// llevan acá, en vez de tener cada uno su propio formulario.
function irAEditar(cultivo, genId = "") {
  vistaPlan = "planificar";
  cultivoAbierto = "";
  genPanel = "";
  cultivoEditando = cultivo;
  genEditando = genId;
  marcoEditando = "";
  render("plan");
  const destino = document.querySelector(genId
    ? `[data-fila-gen="${CSS.escape(genId)}"]`
    : `[data-cultivo-lista="${CSS.escape(cultivo)}"]`);
  if (destino) destino.scrollIntoView({ block: "center" });
}

function prepararEdicionCultivos() {
  const todas = () => leer(LS.generaciones, []) || [];

  // Desde el panel del gráfico, desde la ficha y desde la misma lista.
  document.querySelectorAll("[data-editar-gen]").forEach((b) => {
    b.onclick = (e) => {
      e.preventDefault();
      const g = todas().find((x) => x.id === b.dataset.editarGen);
      if (!g) return;
      if (vistaPlan === "planificar" && !cultivoAbierto) {
        genEditando = genEditando === g.id ? "" : g.id;
        cultivoEditando = g.cultivo;
        render("plan", true);
      } else {
        irAEditar(g.cultivo, g.id);
      }
    };
  });
  document.querySelectorAll("[data-editar-cultivo]").forEach((b) => {
    b.onclick = () => irAEditar(b.dataset.editarCultivo);
  });

  // Qué cultivos quedan desplegados: lo recuerda el escucha de "toggle" de
  // render.js (data-recordar y data-cultivo-lista), una sola vez para todos.

  // "+ Generaciones": el formulario de arriba, con el cultivo ya elegido.
  document.querySelectorAll("[data-sumar-a]").forEach((b) => {
    b.onclick = () => {
      const f = $("#form-generaciones");
      if (!f) return;
      const cultivo = b.dataset.sumarA;
      const caja = f.querySelector('[data-buscador="cultivo"]');
      if (caja) {
        caja.querySelector(".buscador-texto").value = cultivo;
        caja.querySelector('input[type="hidden"]').value = cultivo;
      }
      f.dispatchEvent(new Event("change"));
      f.scrollIntoView({ block: "start", behavior: "smooth" });
      f.desde.focus({ preventScroll: true });
    };
  });

  // Marco y rinde: son del cultivo, no de cada generación.
  document.querySelectorAll("[data-marco]").forEach((b) => {
    b.onclick = () => {
      marcoEditando = claveArea(marcoEditando) === claveArea(b.dataset.marco) ? "" : b.dataset.marco;
      cultivoEditando = b.dataset.marco;
      render("plan", true);
    };
  });
  document.querySelectorAll("[data-cancelar-marco]").forEach((b) => {
    b.onclick = () => { marcoEditando = ""; render("plan", true); };
  });
  document.querySelectorAll("[data-form-marco]").forEach((f) => {
    f.onsubmit = (e) => {
      e.preventDefault();
      const cultivo = f.dataset.formMarco;
      const rinde = aNumero(f.rinde.value) || 0;
      const lineas = parseInt(f.lineas.value, 10) || 0;
      const distancia = aNumero(f.distancia.value) || 0;
      // Se escribe en el plan y se recalcula con sus generaciones: los kilos
      // salen de la superficie por el rinde, no se cargan.
      const k = claveArea(cultivo);
      const plan = (CFG.plan || []).slice();
      const i = plan.findIndex((p) => claveArea(p.cultivo) === k);
      const nuevo = { ...(i >= 0 ? plan[i] : { cultivo }), rinde_kg_m2: rinde, lineas, distancia_cm: distancia };
      if (i >= 0) plan[i] = nuevo; else plan.push(nuevo);
      CFG = { ...CFG, plan };
      replanearCultivo(cultivo, todas());
      // Los días en bandeja se aplican a todas las generaciones sin sembrar:
      // su fecha a campo pasa a ser la de bandeja más esos días. Las ya
      // sembradas no se tocan: lo que pasó con ellas es un hecho.
      const bandeja = f.bandeja ? parseInt(f.bandeja.value, 10) || 0 : 0;
      let corridas = 0;
      if (bandeja > 0) {
        todas().filter((g) => claveArea(g.cultivo) === k && g.fecha_almacigo && !esSembrada(g))
          .forEach((g) => {
            const campo = sumarDias(g.fecha_almacigo, bandeja);
            if (campo && campo !== g.fecha_campo) {
              guardarGeneracion({ ...g, fecha_campo: campo }, "");
              corridas++;
            }
          });
      }
      marcoEditando = "";
      aviso(`${cultivo}: guardado ✓${corridas ? ` · ${corridas} generación(es) con ${bandeja} días en almácigo` : ""}`);
      render("plan", true);
    };
  });

  // Sacar una del plan. Va acá y no con el formulario: está dentro de la
  // lista, que se reemplaza por partes y se vuelve a enganchar con esto.
  // La ✕ de una sembrada no borra: muestra por qué y qué hacer.
  document.querySelectorAll("[data-no-borrar]").forEach((b) => {
    b.onclick = () => {
      const p = document.querySelector(`[data-por-que="${CSS.escape(b.dataset.noBorrar)}"]`);
      if (p) p.hidden = !p.hidden;
    };
  });
  document.querySelectorAll("[data-borrar-gen]").forEach((b) => {
    b.onclick = () => {
      const sacada = (leer(LS.generaciones, []) || []).find((g) => g.id === b.dataset.borrarGen);
      if (sacada) sacarDelPlanConDeshacer(sacada);
    };
  });

  // Editar una generación.
  document.querySelectorAll("[data-cancelar-gen]").forEach((b) => {
    b.onclick = () => { genEditando = ""; render("plan", true); };
  });
  document.querySelectorAll("[data-form-gen]").forEach((f) => {
    const g = todas().find((x) => x.id === f.dataset.formGen);
    if (!g) return;
    // Con siembra directa no hay bandeja: el campo se esconde y la fecha que
    // queda es la de siembra en el bancal.
    f.metodo.onchange = () => {
      const directa = f.metodo.value === "Siembra directa";
      f.querySelector(".solo-almacigo").hidden = directa;
      f.querySelector(".rotulo-campo").innerHTML = directa
        ? "Siembra en el bancal" : "A campo <small>(opcional)</small>";
    };
    f.onsubmit = (e) => {
      e.preventDefault();
      const camas = aNumero(f.camas.value);
      if (!(camas > 0)) return aviso("Poné cuántos bancales ocupa.", true);
      let metodo = g.metodo, almacigo = g.fecha_almacigo || "", campo = g.fecha_campo || "";
      if (!esSembrada(g)) {
        metodo = f.metodo.value;
        const directa = metodo === "Siembra directa";
        almacigo = directa ? "" : f.almacigo.value;
        campo = f.campo.value;
        if (directa && !campo) return aviso("Falta la fecha de siembra en el bancal.", true);
        if (!directa && !almacigo) return aviso("Falta la fecha de siembra en bandeja.", true);
      }
      // Dónde va: el sector elegido y, si se dice, desde qué bancal. Si sigue
      // en el mismo sector sin decir bancal, conserva los suyos (corridos si
      // cambió la cantidad). Un sector sin bancal es válido: se ubica después.
      const sector = f.sector.value;
      const desde = parseInt(f.desde.value, 10) || 0;
      if (desde && !sector) return aviso("Elegí el sector de ese bancal.", true);
      const antes = bancalesDe(g);
      const n = Number((sectores().find((s) => claveArea(s.sector) === claveArea(sector)) || {}).bancales) || 0;
      const mismoSector = claveArea(sector) === claveArea(g.sector || "");
      let bancales = [];
      if (sector && n) {
        if (desde) bancales = bancalesQueOcuparia({ camas }, desde, n);
        else if (mismoSector && antes.length) {
          bancales = camas === Number(g.camas) ? antes : bancalesQueOcuparia({ camas }, Math.min(...antes), n);
        }
      }
      if (sector && bancales.length) {
        const choques = chocanCon({ ...g, camas, fecha_almacigo: almacigo, fecha_campo: campo },
          sector, bancales, todas());
        if (choques.length && !confirm(`En ${sector} ${bancales.join(", ")} se superpone con ${
          choques.slice(0, 3).map((x) => `${x.cultivo} G${x.generacion}`).join(", ")}.\n¿Ponerla igual?`)) return;
      }
      guardarGeneracion({ ...g, metodo, fecha_almacigo: almacigo, fecha_campo: campo,
                          camas, sector, bancales: bancales.join(", "),
                          variedad: f.variedad.value.trim() },
        `${g.cultivo} ${nombreGen(g)} actualizada ✓`);
      replanearCultivo(g.cultivo, todas());
      genEditando = "";
      render("plan", true);
    };
  });

  // Partir una generación en partes iguales, para ubicar cada una por su
  // lado: el tomate de cuatro bancales en dos de dos, o en cuatro de uno. Son
  // la misma siembra —mismo número de generación, mismas fechas—, así que al
  // registrarla quedan sembradas todas juntas.
  document.querySelectorAll("[data-partir]").forEach((b) => {
    b.onclick = () => {
      const lista = todas();
      const g = lista.find((x) => x.id === b.dataset.partir);
      if (!g) return;
      const k = Number(b.dataset.partes);
      const cada = (Number(g.camas) || 0) / k;
      if (!confirm(`¿Partir ${g.cultivo} ${nombreGen(g, lista)} en ${k} partes de ${num(cada, 1)} bancal(es)?\n`
                   + "Quedan con las mismas fechas, y cada una se ubica por su lado en el mapa.")) return;
      const bs = bancalesDe(g);
      const usados = new Set(lista.map((x) => x.id));
      const idNuevo = () => {
        for (const l of "bcdefghij") {
          const id = `${g.id}-${l}`;
          if (!usados.has(id)) { usados.add(id); return id; }
        }
        return `${g.id}-${uid()}`;
      };
      for (let i = 0; i < k; i++) {
        // Si estaba ubicada, cada parte se queda con su tramo de bancales.
        const tramo = bs.length >= (Number(g.camas) || 0) ? bs.slice(i * cada, (i + 1) * cada) : [];
        guardarGeneracion({ ...g, id: i === 0 ? g.id : idNuevo(), camas: cada,
                            bancales: tramo.join(", "), sector: bs.length && !tramo.length ? "" : g.sector },
          `${g.cultivo} ${nombreGen(g, lista)} partida en ${k} ✓`);
      }
      genEditando = "";
      render("plan", true);
    };
  });
}

// La cuenta que se ve debajo del formulario de series. Se vuelve a hacer
// cuando llegan generaciones nuevas (engancharPartes), sin tocar el formulario:
// si otro teléfono agregó una, la numeración que se anuncia tiene que seguirla.
let recalcularSerie = null;

function prepararGeneraciones() {
  const f = $("#form-generaciones");
  recalcularSerie = null;
  if (!f) return;
  enlazarBuscadores(f);
  const calculo = $("#calculo-generaciones");
  // Un botón de cultivo hace lo mismo que elegirlo en el buscador.
  f.querySelectorAll("[data-elegir-cultivo]").forEach((b) => b.addEventListener("click", () => {
    const caja = f.querySelector("[data-buscador]");
    caja.querySelector(".buscador-texto").value = b.dataset.elegirCultivo;
    caja.querySelector("input[type=hidden]").value = b.dataset.elegirCultivo;
    f.querySelectorAll(".chip-cultivo").forEach((o) => o.classList.toggle("elegido", o === b));
    f.dispatchEvent(new Event("change", { bubbles: true }));
  }));
  // Se lee cada vez, no al dibujar: la lista de la derecha se actualiza por
  // partes sin volver a preparar el formulario, y con la copia del momento de
  // dibujar la numeración de una serie nueva podía repetir una generación que
  // llegó después —y pisarla, porque el id sale del cultivo y el número—.
  const existentes = () => leer(LS.generaciones, []) || [];

  /* La serie entera, generación por generación (21/12): cuándo se siembra,
     cuándo va al bancal, cuándo empieza y termina la cosecha. De acá salen la
     cuenta, el aviso de helada, la vista previa y lo que se guarda: no pueden
     decir cosas distintas.

     La fecha del formulario puede ser la de la primera siembra (como
     siempre) o la de la primera cosecha. Desde la cosecha se calcula hacia
     atrás, generación por generación, porque los días de almácigo cambian
     con la estación. */
  const serie = () => {
    const cultivo = f.cultivo.value;
    const desde = f.desde.value;
    const cuantas = Math.max(1, parseInt(f.cuantas.value, 10) || 1);
    const cada = Math.max(1, parseInt(f.cada.value, 10) || 14);
    if (!cultivo || !desde) return { gens: [] };
    const directa = f.metodo.value === "Siembra directa";
    const p = perfil(cultivo) || {};
    const aCosecha = (directa ? p.dias_a_cosecha : p.dias_trasplante_cosecha) || 0;
    const dura = p.dias_en_cosecha_max || p.dias_en_cosecha || 0;
    // Las nuevas trasplantan igual que las que ya hay de este cultivo; si no
    // hay, con los días del catálogo para la estación de la siembra.
    const fijos = directa ? 0 : diasBandejaDelCultivo(cultivo, existentes());
    const enBandeja = (siembra) => (directa ? 0 : (fijos || diasAlmacigo(cultivo, siembra) || 0));
    const desdeCosecha = f.desde_que.value === "cosecha";
    if (desdeCosecha && !aCosecha) return { gens: [], falta: "días a cosecha" };
    if (desdeCosecha && !directa && !fijos && !diasAlmacigo(cultivo, desde)) {
      return { gens: [], falta: "días de almácigo" };
    }
    const gens = Array.from({ length: cuantas }, (_, i) => {
      // La fecha que se sabe, para esta generación (0 días es la primera).
      const ancla = i === 0 ? desde : sumarDias(desde, i * cada);
      let siembra = ancla;
      if (desdeCosecha) {
        // Dos pasadas: los días de bandeja dependen de cuándo se siembra.
        const campo = sumarDias(ancla, -aCosecha);
        siembra = directa ? campo : sumarDias(campo, -enBandeja(campo)) || campo;
        if (!directa) siembra = sumarDias(campo, -enBandeja(siembra)) || campo;
      }
      const campo = directa ? siembra : (sumarDias(siembra, enBandeja(siembra)) || "");
      const inicioCosecha = campo && aCosecha ? sumarDias(campo, aCosecha) : "";
      const finCosecha = inicioCosecha && dura ? sumarDias(inicioCosecha, dura) : inicioCosecha;
      return { siembra, campo, inicioCosecha, fin: finCosecha || inicioCosecha || campo };
    });
    return { gens, directa, aCosecha, desdeCosecha };
  };
  const fechas = () => serie().gens.map((g) => g.siembra);

  // Al elegir el cultivo se trae su marco: primero lo que ya decidió esta
  // chacra, y si no, lo que dice el catálogo.
  let ultimoCultivo = "";
  const alElegirCultivo = () => {
    const c = f.cultivo.value;
    if (!c || c === ultimoCultivo) return;
    ultimoCultivo = c;
    const ya = enPlan(c) || {};
    const p = perfil(c) || {};
    f.lineas.value = ya.lineas || p.lineas_bancal || "";
    f.distancia.value = ya.distancia_cm || p.distancia_cm || "";
    f.rinde.value = ya.rinde_kg_m2 || p.rinde_ref_kg_m2 || "";
    const tipo = /almácigo|almacigo/i.test(p.tipo_siembra || "")
      ? "Trasplante" : "Siembra directa";
    f.metodo.value = tipo;
    // La bandeja: la de 72 para lo que va separado (40 cm o más: tomate,
    // brócoli, zapallo), la de 128 para lo demás. Se cambia a mano.
    const dist = Number(f.distancia.value) || 0;
    const preferida = dist >= 40 ? 72 : 128;
    if (tiposBandeja().includes(preferida)) f.alveolos.value = String(preferida);
    $("#tiempos-cultivo").innerHTML = tiemposDelCultivo(c);
    actualizar();
  };

  // Lo que la serie va a ocupar y a dar. Es la cuenta que antes había que
  // hacer aparte en Configuración.
  const cuentas = () => {
    const porGen = aNumero(f.camas.value) || 0;
    const cuantas = Math.max(1, parseInt(f.cuantas.value, 10) || 1);
    const bancales = porGen * cuantas;
    // Con el largo de bancal del sector elegido (o el de la chacra).
    const m2 = bancalM2(f.sector.value);
    const superficie = bancales * m2;
    const rinde = aNumero(f.rinde.value) || 0;
    const marco = { sector: f.sector.value, lineas: parseInt(f.lineas.value, 10) || 0,
                    distancia_cm: aNumero(f.distancia.value) || 0 };
    const plantas = plantasDe({ bancales, ...marco });
    const plantasGen = plantasDe({ bancales: porGen, ...marco });
    // Bandejas de cada generación, con lo de más por las que fallan.
    const alveolos = Number(f.alveolos.value) || 0;
    const margen = Number(f.margen.value) || 0;
    const aSembrar = Math.ceil(plantasGen * (1 + margen / 100));
    return {
      bancales, superficie, plantas, plantasGen, alveolos, margen, aSembrar,
      kg: Math.round(superficie * rinde),
      bandejas: alveolos && plantasGen ? Math.ceil(aSembrar / alveolos) : 0,
      kgPlanta: plantas ? (superficie * rinde) / plantas : 0,
    };
  };

  /* ¿Los números son de este cultivo? (21/12) Contra el catálogo: rinde por
     m² y plantas por m². Más del doble o menos de la mitad, se avisa. Así se
     ve el error de tipeo antes de que infle la temporada (Heirloom dejó
     pasar un apio de 120.120 kg). Avisa, no prohíbe. */
  const fueraDeRango = (cultivo, c) => {
    const p = perfil(cultivo) || {};
    const m2 = bancalM2(f.sector.value);
    const avisos = [];
    const lejos = (x, ref) => ref > 0 && x > 0 && (x > ref * 2 || x < ref / 2);
    const rinde = aNumero(f.rinde.value) || 0;
    if (lejos(rinde, p.rinde_ref_kg_m2)) {
      avisos.push(`el rinde (${num(rinde, 1)} kg/m²) está lejos del catálogo (${num(p.rinde_ref_kg_m2, 1)} kg/m²)`);
    }
    const densidad = c.bancales && m2 ? c.plantas / (c.bancales * m2) : 0;
    const densRef = m2 && p.lineas_bancal && p.distancia_cm
      ? plantasDe({ bancales: 1, sector: f.sector.value, lineas: p.lineas_bancal, distancia_cm: p.distancia_cm }) / m2 : 0;
    if (lejos(densidad, densRef)) {
      avisos.push(`van ${num(densidad, 1)} plantas por m² y el catálogo dice ${num(densRef, 1)} (${
        p.lineas_bancal} líneas a ${num(p.distancia_cm)} cm)`);
    }
    return avisos;
  };

  const actualizar = () => {
    const cultivo = f.cultivo.value;
    $("#etiqueta-desde").textContent = f.desde_que.value === "cosecha" ? "Primera cosecha" : "Primera siembra";
    const directaYa = f.metodo.value === "Siembra directa";
    $("#bloque-bandeja").hidden = directaYa;
    const s = serie();
    if (s.falta) {
      calculo.innerHTML = `El catálogo no tiene los ${s.falta} de ${esc(cultivo)}: no se puede
        calcular hacia atrás desde la cosecha. Poné la fecha de siembra.`;
      $("#vista-serie").innerHTML = "";
      return;
    }
    if (!cultivo || !s.gens.length) {
      calculo.innerHTML = "Elegí el cultivo y cuándo arranca.";
      $("#vista-serie").innerHTML = "";
      return;
    }
    // La numeración sigue donde quedó: si ya hay tres generaciones de brócoli,
    // la próxima serie empieza en la cuatro.
    const ya = existentes().filter((g) => claveArea(g.cultivo) === claveArea(cultivo));
    const desdeN = ya.length ? Math.max(...ya.map((g) => g.generacion)) + 1 : 1;
    const { directa } = s;
    const primera = s.gens[0], ultima = s.gens[s.gens.length - 1];

    const c = cuentas();
    // Las que irían al bancal con riesgo de helada (21/12, clima.js): un
    // cultivo sensible, a campo, antes de la última o ya con la primera.
    const conHelada = s.gens.map((g, i) => {
      const texto = avisoDeHelada({ cultivo, sector: f.sector.value, campo: g.campo, directa,
        inicioCosecha: g.inicioCosecha });
      return texto ? `G${desdeN + i} ${texto}` : "";
    }).filter(Boolean);
    const rangos = fueraDeRango(cultivo, c);
    const n = s.gens.length;
    calculo.innerHTML = `<b>${n} generación(es)</b> de ${esc(cultivo)},`
      + ` G${desdeN}${n > 1 ? ` a G${desdeN + n - 1}` : ""}`
      + (c.bancales ? ` · <b>${num(c.bancales, 1)} bancales</b> (${num(c.superficie)} m²)` : "")
      + (c.kg ? ` · <b>${num(c.kg)} kg</b> esperados` : "")
      + `<br><small>${s.desdeCosecha
          ? `se siembra${n > 1 ? "n" : ""} del ${fechaCorta(primera.siembra)}${n > 1 ? ` al ${fechaCorta(ultima.siembra)}` : ""}`
            + ` para cosechar desde el ${fechaCorta(primera.inicioCosecha)}`
          : `de ${fechaCorta(primera.siembra)}${n > 1 ? ` a ${fechaCorta(ultima.siembra)}` : ""}`
            + (ultima.inicioCosecha ? ` · la última se cosecharía cerca del ${fechaCorta(ultima.inicioCosecha)}` : "")}`
      + (c.plantas ? ` · ${num(c.plantas)} plantas` : "")
      + (c.kgPlanta ? ` · ${num(c.kgPlanta, c.kgPlanta < 1 ? 2 : 1)} kg por planta` : "")
      + (!directa && c.bandejas
          ? `<br>Por generación: <b>${num(c.bandejas)} bandeja${c.bandejas > 1 ? "s" : ""} de ${c.alveolos}</b>`
            + ` (${num(c.aSembrar)} alvéolos para ${num(c.plantasGen)} plantas${c.margen ? `, ${c.margen} % de más` : ""})`
          : "")
      + (ya.length ? `<br>Ya hay ${ya.length} de este cultivo en el plan: esto se suma.` : "")
      + (bancalM2() ? "" : "<br>Faltan las medidas del bancal, en Configuración: sin eso no hay m² ni kilos.")
      + "</small>"
      + (rangos.length ? `<div class="aviso-rango"><b>¿Está bien?</b>${
          rangos.map((t) => `<br>· ${esc(t)}`).join("")}</div>` : "")
      + (conHelada.length ? `<div class="aviso-heladas"><b class="aviso-helada">❄ ${esc(cultivo)} no aguanta la helada.</b>
          ${conHelada.map((t) => `<br>· ${esc(t)}`).join("")}
          <br><small>Si va bajo cubierta, elegí ese sector (o marcalo como invernadero en Configuración).</small></div>` : "");

    $("#vista-serie").innerHTML = vistaPreviaSerie(cultivo, s.gens.map((g, i) => ({
      nombre: `G${desdeN + i}`, inicio: g.siembra, campo: g.campo,
      inicioCosecha: g.inicioCosecha, fin: g.fin, directa })), ya);
  };

  ["desde", "cuantas", "cada", "metodo", "camas", "lineas", "distancia", "rinde", "alveolos", "margen"]
    .forEach((n) => f[n].addEventListener("input", actualizar));
  f.addEventListener("change", () => { alElegirCultivo(); actualizar(); });
  actualizar();
  recalcularSerie = actualizar;
  // El aviso de helada necesita las fichas (qué cultivo no la aguanta): si
  // no estaban, se piden y la cuenta se rehace al llegar.
  if (!FICHAS) traerFichasTexto().then(() => { if (recalcularSerie === actualizar) actualizar(); });
  // Viene del catálogo o de la ficha con un cultivo elegido.
  if (cultivoParaPlanificar) {
    const c = cultivoParaPlanificar;
    cultivoParaPlanificar = "";
    const caja = f.querySelector("[data-buscador]");
    caja.querySelector(".buscador-texto").value = c;
    caja.querySelector("input[type=hidden]").value = c;
    f.querySelectorAll(".chip-cultivo").forEach((o) => o.classList.toggle("elegido", o.dataset.elegirCultivo === c));
    f.dispatchEvent(new Event("change", { bubbles: true }));
  }

  f.onsubmit = (e) => {
    e.preventDefault();
    const cultivo = f.cultivo.value;
    if (!cultivo) return aviso("Elegí qué cultivo estás planificando.", true);
    const fs = fechas();
    if (!fs.length) return aviso(serie().falta
      ? "Sin los días del catálogo no se calcula desde la cosecha: poné la fecha de siembra."
      : "Falta la fecha de la primera siembra.", true);

    const ya = existentes().filter((g) => claveArea(g.cultivo) === claveArea(cultivo));
    const desdeN = ya.length ? Math.max(...ya.map((g) => g.generacion)) + 1 : 1;
    const directa = f.metodo.value === "Siembra directa";
    const camas = aNumero(f.camas.value) || "";

    const rinde = aNumero(f.rinde.value) || 0;
    const lineas = parseInt(f.lineas.value, 10) || 0;
    const distancia = aNumero(f.distancia.value) || 0;

    // Las nuevas trasplantan igual que las que ya hay de este cultivo. Sin
    // ninguna, la fecha a campo queda vacía y la calcula el catálogo por
    // estación (como siempre).
    const bandeja = directa ? 0 : diasBandejaDelCultivo(cultivo, existentes());
    fs.forEach((fecha, i) => {
      const n = desdeN + i;
      guardarGeneracion({
        // El id lleva cultivo y número: volver a cargar la misma generación la
        // pisa en vez de duplicarla.
        id: `gen-${claveArea(cultivo)}-${n}`,
        cultivo, generacion: n,
        metodo: f.metodo.value,
        // En siembra directa la planta arranca en el bancal: no hay bandeja.
        fecha_almacigo: directa ? "" : fecha,
        fecha_campo: directa ? fecha : (bandeja ? sumarDias(fecha, bandeja) : ""),
        camas, sector: f.sector.value, variedad: f.variedad.value.trim(),
        estado: "Planificado",
      }, `${fs.length} generación(es) de ${cultivo} al plan ✓`);
    });
    // El plan por cultivo se recalcula con TODAS sus generaciones, las que ya
    // había y las nuevas, cada una con el largo de bancal de su sector. Antes
    // ese total se cargaba aparte en Configuración y podía quedar diciendo una
    // cosa mientras las generaciones decían otra.
    const fila = bancalM2() ? filaDelPlan(cultivo, existentes(), { rinde, lineas, distancia }) : null;
    if (fila) {
      const plan = [...(CFG?.plan || [])].filter((p) => claveArea(p.cultivo) !== claveArea(cultivo));
      plan.push(fila);
      plan.sort((a, b) => a.cultivo.localeCompare(b.cultivo));
      guardarPartesDeConfig({ plan }, [["config_plan", fila]], "", "");
    }

    // Aparece ya en la lista y en el gráfico: sale de la copia local, que
    // incluye lo que todavía está en camino a la planilla.
    cultivoEditando = cultivo;
    render("plan", true);
    const nuevo = document.querySelector(`[data-cultivo-lista="${CSS.escape(cultivo)}"]`);
    if (nuevo) nuevo.scrollIntoView({ block: "nearest" });
  };

}
