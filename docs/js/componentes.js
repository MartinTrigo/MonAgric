// js/componentes.js   — AMA Producción
//
// Piezas de interfaz que se usan en varias pantallas: buscadores, listas de
// integrantes y bancales, barras, tarjetas de estado, colores por cultivo.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos. Se partió app.js el 30/09/2026 sin cambiar código.

// Un renglon de destino: a que sector y a que bancal fue esta parte del
// almacigo. Se repite tantas veces como bancales se hayan plantado, porque
// cada bancal termina siendo una fila propia en la planilla.
function renglonBancal(i) {
  const secs = sectores();
  if (!secs.length) return "";
  return `<div class="renglon-bancal fila" data-renglon="${i}">
    <div>
      ${i === 0 ? "<label>Sector</label>" : ""}
      <select name="sector_${i}" data-sector>
        <option value="" disabled selected>Elegí…</option>
        ${secs.map((s) => `<option value="${esc(s.sector)}">${esc(s.sector)} (${s.bancales})</option>`).join("")}
      </select>
    </div>
    <div>
      ${i === 0 ? "<label>Bancal</label>" : ""}
      <select name="bancal_${i}" data-bancal>${opcionesBancal("")}</select>
    </div>
    ${i === 0 ? "" : `<button type="button" class="quitar" data-quitar-bancal
        aria-label="Quitar este bancal">&times;</button>`}
  </div>`;
}

// ---- Componentes reutilizables ----
// Buscador para listas largas: se escribe para filtrar y se toca para ver todo.
// El valor elegido queda en un campo oculto, así el formulario lo lee como
// cualquier otro campo.
// libre: lo escrito vale aunque no esté en la lista (un producto elaborado del
// Stock, que no es un cultivo del catálogo).
function buscador(nombre, opciones, { placeholder = "Buscá o tocá para ver la lista…",
                                      valor = "", destacadas = [], libre = false } = {}) {
  return `<div class="buscador" data-buscador="${nombre}"${libre ? " data-libre" : ""}>
    <input type="text" class="buscador-texto" autocomplete="off" enterkeyhint="done"
           placeholder="${esc(placeholder)}" value="${esc(valor)}">
    <input type="hidden" name="${nombre}" value="${esc(valor)}">
    <div class="buscador-lista" hidden
         data-opciones="${esc(JSON.stringify(opciones))}"
         data-destacadas="${esc(JSON.stringify(destacadas))}"></div>
  </div>`;
}

function buscadorCultivo(valor = "", nombre = "cultivo") {
  const { lista, delPlan } = cultivosOrdenados();
  return buscador(nombre, lista, {
    placeholder: "Elegí el cultivo (escribí para buscar)…",
    valor, destacadas: delPlan,
  });
}

/* ---- Cosecha en kilos, atados o unidades (20/11) ----
   «33 atados de Acelga de 500 g»: la app hace la cuenta y guarda los kilos
   totales en Kg, como siempre, y además cómo se contó (Formato, Cantidad,
   Peso unidad kg). Cada cultivo recuerda en el teléfono el último formato
   y peso que se usaron, y vienen puestos la próxima vez. */
const FORMATOS_COSECHA = [["kg", "kg"], ["atado", "atados"], ["unidad", "unid."]];
const ultimoFormatoCosecha = (cultivo) =>
  (leer(LS.pesosCosecha, {}) || {})[claveArea(cultivo)] || { formato: "kg", peso_g: "" };
function recordarFormatoCosecha(cultivo, formato, peso_g) {
  if (!cultivo) return;
  const m = leer(LS.pesosCosecha, {}) || {};
  m[claveArea(cultivo)] = formato === "kg" ? { ...(m[claveArea(cultivo)] || {}), formato } : { formato, peso_g };
  escribir(LS.pesosCosecha, m);
}
// Los kilos de un renglón: con atados o unidades, cantidad × peso.
const kgDeCosecha = (cantidad, formato, peso_g) => (formato && formato !== "kg"
  ? Math.round((Number(cantidad) || 0) * (Number(peso_g) || 0) / 10) / 100 : Number(cantidad) || 0);
// «33 atados de 500 g»
const cantidadCosechaTexto = (cantidad, formato, peso_g) => {
  const n = Number(cantidad) || 0;
  const nombre = formato === "atado" ? (n === 1 ? "atado" : "atados") : (n === 1 ? "unidad" : "unidades");
  return `${num(n, n % 1 ? 1 : 0)} ${nombre}${peso_g ? ` de ${num(peso_g, 0)} g` : ""}`;
};
// El formato y el peso de un renglón. `pre` distingue lista y pizarra.
function camposFormatoCosecha(pre, i, cultivo = "") {
  const u = cultivo ? ultimoFormatoCosecha(cultivo) : { formato: "kg", peso_g: "" };
  return `<select class="formato-cosecha" name="${pre}fmt_${i}" aria-label="Se cosechó en">${
    FORMATOS_COSECHA.map(([v, t]) => `<option value="${v}"${v === u.formato ? " selected" : ""}>${t}</option>`).join("")}</select>
    <label class="peso-cosecha"${u.formato === "kg" ? " hidden" : ""}>de
      <input type="text" name="${pre}peso_${i}" inputmode="decimal" autocomplete="off"
             value="${esc(u.formato === "kg" ? "" : String(u.peso_g || ""))}" placeholder="500"> g cada uno</label>`;
}

// Un renglón de pizarra: el nombre ya puesto y solo el casillero del número.
// Sin buscador, que es lo que hace lenta la carga cuando son veinte.
function renglonPizarra(cultivo, i) {
  return `<div class="renglon-pizarra">
    <label for="pz_${i}">${esc(cultivo)}</label>
    <input type="text" id="pz_${i}" name="pz_${i}" data-cultivo="${esc(cultivo)}"
           inputmode="decimal" autocomplete="off" placeholder="—">
    ${camposFormatoCosecha("pz", i, cultivo)}
    ${CFG?.cosecha_lugar ? `<select class="lugar-cosecha" name="pzlugar_${i}" hidden aria-label="De qué bancal"></select>` : ""}
  </div>`;
}

/* El desplegable «¿De qué bancal?» de una cosecha (15/11): los lugares donde
   ese cultivo está en el campo (lugaresDeCosecha). Si hay uno solo viene
   elegido; si no hay ninguno, no se muestra. Así se sabe cuánto rindió
   cada bancal, y de qué generación es lo cosechado. */
function opcionesLugarCosecha(lugares, elegido = "") {
  const sel = elegido || (lugares.length === 1 ? lugares[0].clave : "");
  return `<option value=""${sel ? "" : " selected"}>¿De qué bancal? (no sé)</option>`
    + lugares.map((l) => `<option value="${esc(l.clave)}"${l.clave === sel ? " selected" : ""}>${esc(l.texto)}</option>`).join("");
}

// Un cultivo con sus kilos, en un solo renglón. Una cosecha de pizarra son
// veinte cultivos: con el formato anterior —dos etiquetas y dos campos apilados
// por cultivo— eran veinte pantallas de scroll. Acá cada uno ocupa una línea y
// los encabezados se escriben una sola vez, arriba de la lista.
function renglonCosecha(i, valor = "", kg = "") {
  return `<div class="renglon-cosecha" data-renglon="${i}">
    ${buscadorCultivo(valor, "cultivo_" + i)}
    <input type="text" name="kg_${i}" inputmode="decimal" autocomplete="off"
           value="${esc(kg)}" placeholder="—" aria-label="Cantidad cosechada">
    ${camposFormatoCosecha("", i, valor)}
    <button type="button" class="quitar" data-quitar-renglon="${i}"
            aria-label="Quitar este cultivo">&times;</button>
    ${CFG?.cosecha_lugar ? `<select class="lugar-cosecha" name="lugar_${i}" hidden aria-label="De qué bancal"></select>` : ""}
  </div>`;
}

/* El formulario para sumar un cultivo a la lista de todas las chacras. Está
   en Configuración y, desde el 03/10, también en Plan → Cultivos, que es
   donde hace falta: ahí se nota que falta un cultivo, al ir a planificarlo.
   Lo engancha prepararFormularioCultivo (configuracion.js). */
function tarjetaCultivoNuevo() {
  return `<details id="alta-cultivo">
    <summary>¿No está en la lista? Agregar un cultivo</summary>
    <p class="nota">Queda disponible para todas las chacras, no solo para la
    tuya. Por eso conviene escribirlo como se lo conoce, y hay que cargar
    todos los datos: un cultivo a medias no le sirve a nadie.</p>
    ${cultivosPorCompletar().length ? `<p class="nota">Estos están en el
    catálogo pero sin datos. Si cultivás alguno, escribí su nombre acá y
    completalo: <b>${cultivosPorCompletar().map(esc).join(", ")}</b>.</p>` : ""}
    <form id="form-cultivo">
      <label>Nombre del cultivo</label>
      <input type="text" name="cultivo" maxlength="40" placeholder="Ej: Cilantro" required>

      <label>¿Cómo se siembra?</label>
      <select name="tipo_siembra">
        ${tiposSiembra().map((s) => `<option>${esc(s)}</option>`).join("")}
      </select>

      <div id="bloque-almacigo" class="fila">
        <div>
          <label>Días en almácigo <small>(de la siembra al trasplante)</small></label>
          <input type="text" name="dias_almacigo" inputmode="numeric" placeholder="Ej: 35">
        </div>
        <div>
          <label>De trasplante a cosecha</label>
          <input type="text" name="dias_trasplante_cosecha" inputmode="numeric" placeholder="Ej: 52">
        </div>
      </div>
      <!-- Opcionales a propósito: nadie sabe de memoria, parado en la
           huerta, cuántos días tarda un pepinillo en invierno. Si quedan
           vacíos el cultivo entra igual y se usa el número de arriba. -->
      <div id="bloque-estacion" class="fila">
        <div>
          <label>Almácigo en invierno <small>(opcional)</small></label>
          <input type="text" name="dias_almacigo_oi" inputmode="numeric" placeholder="Ej: 45">
        </div>
        <div>
          <label>Almácigo en verano <small>(opcional)</small></label>
          <input type="text" name="dias_almacigo_pv" inputmode="numeric" placeholder="Ej: 30">
        </div>
      </div>
      <div class="fila">
        <div id="bloque-directa">
          <label>Días a cosecha <small>(desde la siembra)</small></label>
          <input type="text" name="dias_a_cosecha" inputmode="numeric" placeholder="Ej: 87">
        </div>
        <div>
          <label>Días en cosecha</label>
          <input type="text" name="dias_en_cosecha" inputmode="numeric" placeholder="Ej: 30">
        </div>
      </div>
      <p class="nota" id="suma-cosecha"></p>

      <h3 class="sub">Marco de plantación</h3>
      <div class="fila">
        <div>
          <label>Líneas por bancal</label>
          <input type="text" name="lineas_bancal" inputmode="numeric" placeholder="Ej: 3">
        </div>
        <div>
          <label>Distancia (cm)</label>
          <input type="text" name="distancia_cm" inputmode="numeric" placeholder="Ej: 40">
        </div>
      </div>

      <label>Rinde de referencia <small>(kg por m²)</small></label>
      <input type="text" name="rinde_ref_kg_m2" inputmode="decimal" placeholder="Ej: 5,5">

      <label>Observaciones <small>(lo único opcional)</small></label>
      <input type="text" name="observaciones" maxlength="120"
             placeholder="Variedad, de dónde salen los datos">

      <button class="secundario">Agregar a la lista</button>
    </form>
  </details>`;
}

// Abre el formulario de cultivo nuevo con el nombre ya escrito (desde el
// buscador, cuando lo que se busca no está).
function abrirAltaCultivo(nombre = "") {
  const d = $("#alta-cultivo");
  if (!d) return;
  d.open = true;
  const f = d.querySelector("#form-cultivo");
  if (f && nombre) f.cultivo.value = nombre;
  d.scrollIntoView({ block: "start", behavior: "smooth" });
  if (f) f.cultivo.focus({ preventScroll: true });
}

// Lo que dice el catálogo de los tiempos de un cultivo, en una línea. Es de
// todas las chacras: se muestra, no se cambia acá (se corrige en el catálogo).
function tiemposDelCultivo(cultivo) {
  const p = perfil(cultivo) || {};
  const conAlmacigo = /almácigo|almacigo/i.test(p.tipo_siembra || "");
  const r = rangoAlmacigo(cultivo);
  const partes = [];
  if (conAlmacigo && (p.dias_almacigo || r)) {
    partes.push(r ? `${r.min} a ${r.max} días en almácigo <small>(verano / invierno)</small>`
                  : `${p.dias_almacigo} días en almácigo`);
  }
  const dePlantin = /trasplante|esqueje/i.test(p.tipo_siembra || "");
  const aCosecha = conAlmacigo || dePlantin ? p.dias_trasplante_cosecha : p.dias_a_cosecha;
  if (aCosecha) partes.push(`${aCosecha} días ${conAlmacigo ? "del trasplante"
    : dePlantin ? "de la plantación" : "de la siembra en el bancal"} a la cosecha`);
  const dura = p.dias_en_cosecha_max || p.dias_en_cosecha;
  if (dura) partes.push(`${dura} días cosechando`);
  return partes.length
    ? `<b>Del catálogo:</b> ${partes.join(" · ")}.`
    : `El catálogo no tiene los días de este cultivo: el plan va a dibujar una barra estimada.`;
}

// Enciende todos los buscadores que haya en un formulario.
function enlazarBuscadores(form) {
  form.querySelectorAll("[data-buscador]").forEach((caja) => {
    if (caja.dataset.encendido) return;    // ya tiene sus eventos (renglones nuevos)
    caja.dataset.encendido = "1";
    const texto = caja.querySelector(".buscador-texto");
    const oculto = caja.querySelector("input[type=hidden]");
    const lista = caja.querySelector(".buscador-lista");
    const opciones = JSON.parse(lista.dataset.opciones);
    const destacadas = new Set(JSON.parse(lista.dataset.destacadas));
    let marcada = -1;

    // Sin tildes ni mayúsculas: "morron" encuentra "Morrón". El rango ̀-ͯ
    // son las tildes que quedan sueltas al separar con NFD.
    const plano = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

    const pintar = (filtro = "") => {
      const f = plano(filtro.trim());
      const hallados = opciones.filter((o) => plano(o).includes(f));
      marcada = hallados.length ? 0 : -1;
      lista.innerHTML = hallados.length
        ? hallados.map((o, i) => `<div class="buscador-op${i === 0 ? " marcada" : ""}" data-valor="${esc(o)}">
             ${esc(o)}${destacadas.has(o) ? '<span class="del-plan">del plan</span>' : ""}
           </div>`).join("")
        : caja.hasAttribute("data-libre")
          ? `<div class="buscador-vacio">${f ? `No está en la lista: se guarda como «${esc(filtro.trim())}».`
              : "Todavía no hay nada en la lista: escribí el nombre."}</div>`
        : `<div class="buscador-vacio">No hay ningún cultivo con ese nombre.${
            // Si en la pantalla está el formulario para sumar uno, se ofrece.
            f && document.querySelector("#alta-cultivo")
              ? ` <button type="button" class="enlace" data-agregar-cultivo="${esc(filtro.trim())}">Agregar «${esc(filtro.trim())}» a la lista</button>` : ""}</div>`;
      lista.hidden = false;
    };

    const elegir = (valor) => {
      texto.value = valor;
      oculto.value = valor;
      lista.hidden = true;
      form.dispatchEvent(new Event("change", { bubbles: true }));
      // En un renglón de cosecha el paso siguiente es siempre el número, así
      // que el foco va solo: pasar una pizarra de veinte es escribir cultivo,
      // Enter, kilos, Enter, sin levantar la mano del teclado ni buscar el
      // campo con el dedo. Fuera de esos renglones no se toca el foco.
      const renglon = caja.closest(".renglon-cosecha");
      const kg = renglon?.querySelector("input[name^=kg_]");
      if (kg) setTimeout(() => kg.focus(), 0);
    };

    texto.addEventListener("focus", () => pintar(""));
    texto.addEventListener("input", () => { oculto.value = ""; pintar(texto.value); });
    texto.addEventListener("keydown", (e) => {
      const ops = [...lista.querySelectorAll(".buscador-op")];
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (!ops.length) return;
        marcada = (marcada + (e.key === "ArrowDown" ? 1 : -1) + ops.length) % ops.length;
        ops.forEach((o, i) => o.classList.toggle("marcada", i === marcada));
        ops[marcada].scrollIntoView({ block: "nearest" });
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (ops[marcada]) elegir(ops[marcada].dataset.valor);
      } else if (e.key === "Escape") {
        lista.hidden = true;
      }
    });
    lista.addEventListener("mousedown", (e) => {
      const nuevo = e.target.closest("[data-agregar-cultivo]");
      if (nuevo) { e.preventDefault(); abrirAltaCultivo(nuevo.dataset.agregarCultivo); return; }
      const op = e.target.closest(".buscador-op");
      if (op) { e.preventDefault(); elegir(op.dataset.valor); }
    });
    // Al salir del campo: si lo escrito coincide con una opción, se toma.
    texto.addEventListener("blur", () => {
      setTimeout(() => {
        lista.hidden = true;
        if (!oculto.value) {
          const exacta = opciones.find((o) => plano(o) === plano(texto.value));
          if (exacta) elegir(exacta);
          else if (caja.hasAttribute("data-libre") && texto.value.trim()) elegir(texto.value.trim());
          else texto.value = "";
        }
      }, 150);
    });
  });
}

/* Una PARTE de una sección: lo que depende de datos que llegan del servicio
   (una lista, un contador, las opciones de un desplegable). Cuando llegan
   datos nuevos se reemplazan solo las partes (actualizarPartes, en render.js)
   y el resto de la pantalla —los formularios, sobre todo— no se toca.

   Si el HTML tiene un solo elemento de raíz, la marca va en él; si tiene
   varios, se envuelven en un div que no ocupa lugar (.parte). Si está vacío,
   queda un lugar oculto: la parte tiene que existir siempre, aparezca o no,
   para que la sección conserve su forma cuando llegan datos. */
function parte(nombre, html) {
  const h = String(html || "").trim();
  if (!h) return `<div data-parte="${nombre}" hidden></div>`;
  const t = document.createElement("template");
  t.innerHTML = h;
  const unaRaiz = t.content.children.length === 1
    && [...t.content.childNodes].every((n) => n.nodeType === 1 || !n.textContent.trim());
  return unaRaiz
    ? h.replace(/^<([a-z][a-z0-9-]*)/i, `<$1 data-parte="${nombre}"`)
    : `<div class="parte" data-parte="${nombre}">${h}</div>`;
}

function opcionesIntegrante(seleccionado = "") {
  const lista = integrantes();
  return `<option value="" disabled${seleccionado ? "" : " selected"}>Elegí…</option>
    ${lista.map((n) => `<option${n === seleccionado ? " selected" : ""}>${esc(n)}</option>`).join("")}`;
}

// Cada sector tiene su propia cantidad de bancales, asi que la lista se rearma
// al elegir sector. Antes salia siempre la del primero: en Chacra Tica eso
// dejaba elegir solo del 1 al 6 (los del Frutillar) en sectores de 25 bancales.
//
// Ni el sector ni el bancal vienen elegidos (13/11): el primero de la lista
// quedaba puesto, y hay siembras de Tica registradas en «Primavera 1» y
// «Frutillar 1» que casi seguro son ese valor sin tocar. Ahora hay que
// elegirlos; sin sector no hay bancales para elegir.
function opcionesBancal(sector, seleccionado = "") {
  const s = sectores().find((x) => x.sector === sector);
  const n = s ? s.bancales : 0;
  const elegido = Number(seleccionado) >= 1 && Number(seleccionado) <= n ? String(seleccionado) : "";
  return `<option value="" disabled${elegido ? "" : " selected"}>${s ? "Elegí…" : "—"}</option>`
    + Array.from({ length: n }, (_, i) => i + 1)
      .map((b) => `<option${String(b) === elegido ? " selected" : ""}>${b}</option>`).join("");
}

function camposSectorBancal(idPrefijo = "") {
  const secs = sectores();
  if (!secs.length) return "";
  return `<div class="fila">
    <div>
      <label>Sector</label>
      <select name="sector" id="${idPrefijo}sector">
        <option value="" disabled selected>Elegí…</option>
        ${secs.map((s) => `<option value="${esc(s.sector)}">${esc(s.sector)} (${s.bancales} bancales)</option>`).join("")}
      </select>
    </div>
    <div>
      <label>Bancal</label>
      <select name="bancal" id="${idPrefijo}bancal">
        ${opcionesBancal("")}
      </select>
    </div>
  </div>`;
}

// El nº de bancales depende del sector elegido.
function enlazarSectorBancal(form) {
  const sel = form.querySelector("select[name=sector]");
  const ban = form.querySelector("select[name=bancal]");
  if (!sel || !ban) return;
  sel.addEventListener("change", () => {
    ban.innerHTML = opcionesBancal(sel.value, ban.value);
  });
}

function barra(porcentaje, clara = false) {
  const p = Math.max(0, Math.min(100, porcentaje || 0));
  return `<div class="barra${clara ? " clara" : ""}"><i style="width:${p}%"></i></div>`;
}

// El cosechador de Pac-Farm con su sombrero de paja, comiéndose la huerta.
// Es pixel art, así que va como PNG y no como vector: un vector necesitaría un
// rectángulo por píxel, pesaría más y se vería peor. Pesa 1,2 KB.
const IMG_PACFARM =
  `<img src="img/pacfarm.png" alt="" class="dibujo-pacfarm" width="65" height="39">`;

const filaSector = (s, i) => `<div class="registro">
  <div><div class="detalle">${esc(s.sector)}</div>
    <div class="cuando">${esc(s.tipo_riego || "sin riego indicado")}${
      Number(s.largo_m) ? ` · bancales de ${num(s.largo_m, 1)} m` : ""}${
      s.lugar && s.lugar !== "Campo" ? ` · ${esc(s.lugar)}` : ""}</div></div>
  <span class="etiqueta ok">${s.bancales} bancales</span>
  <button type="button" class="editar" data-editar-sector="${i}" aria-label="Editar">&#9998;</button>
  <button type="button" class="quitar" data-sector="${i}" aria-label="Quitar">&times;</button>
</div>`;

// Un color propio para cada cultivo, sacado de su nombre. Con veintiún
// cultivos en el mismo gráfico, el color es lo que deja seguir uno con la
// vista sin leer cada renglón. El tono sale del nombre —siempre el mismo para
// el mismo cultivo, en cualquier chacra y sin tener que elegirlo a mano— y las
// tres etapas son el mismo tono en tres claridades, así se distinguen entre
// ellas sin perder de qué cultivo son.
function tonoDe(cultivo) {
  let h = 0;
  const s = claveArea(cultivo);
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  // Se esquivan los rojos puros, que en esta app significan alerta y atraso.
  return (h < 20 || h > 340) ? (h + 40) % 360 : h;
}
const colorEtapa = (cultivo, etapa) => {
  const h = tonoDe(cultivo);
  if (etapa === "almacigo") return `hsl(${h} 38% 72%)`;
  if (etapa === "campo") return `hsl(${h} 42% 55%)`;
  return `hsl(${h} 52% 34%)`;           // cosecha, la más saturada y oscura
};

function tarjetaElegirChacra() {
  return `<div class="tarjeta">
    <h2>¿De qué chacra sos?</h2>
    <p class="nota">Se elige una sola vez en este teléfono. Cada chacra guarda sus
    datos en su propia planilla.</p>
    <div class="chips" style="margin-top:12px">
      ${CHACRAS.map((c) => `<button type="button" class="chip-chacra" data-chacra="${esc(c.codigo)}">
        ${esc(c.nombre)}</button>`).join("")}
    </div>
  </div>`;
}

function tarjetaCanje() {
  const ch = chacraActual();
  return `<div class="tarjeta">
    <h2>&#128273; Tu código de acceso</h2>
    <p class="nota">Para cargar datos en <b>${esc(ch.nombre)}</b> hace falta el código
    que te dieron. Se escribe una sola vez en este teléfono; después no te lo pide
    más.</p>
    <form id="form-canje">
      <label>Código</label>
      <input type="text" name="codigo" autocomplete="off" autocapitalize="characters"
             spellcheck="false" placeholder="Ej: TICA-4F2K" required>

      <label>Tu nombre <small>(si el código ya trae tu nombre, se usa ese)</small></label>
      <input type="text" name="persona" autocomplete="off" maxlength="40"
             placeholder="Ej: Luna">

      <button class="principal">Activar este teléfono</button>
    </form>
    <p class="nota" style="margin-top:12px">¿No tenés código? Pedíselo a quien
    administra la app. ¿Te equivocaste de chacra?
    <a href="#" id="volver-a-chacra">Elegir otra</a>.</p>
  </div>`;
}

function tarjetaSinConfig() {
  return `<div class="tarjeta">
    <h2>Falta configurar la temporada</h2>
    <p class="nota">Antes de empezar hay que cargar los sectores, los bancales, quiénes
    trabajan y qué se planifica sembrar. Se hace una vez y se puede corregir cuando
    quieras.</p>
    <button class="principal" id="btn-ir-config" style="margin-top:12px">
      Configurar la temporada</button>
  </div>`;
}

const cifraClara = (valor, etq) =>
  `<div class="cifra" style="background:var(--sage-suave);color:var(--sage-dark)">
     <b>${valor}</b><span style="color:var(--sage)">${etq}</span></div>`;

// Mientras no haya planilla conectada, la app muestra lo de este teléfono.
function totalesLocales() {
  const t = { siembras: 0, plantines: 0, horas: 0, kg: 0 };
  pendientes.concat(enviados).forEach((r) => {
    if (r.tipo === "siembras") { t.siembras++; t.plantines += r.datos.plantines || 0; }
    else if (r.tipo === "horas") t.horas += r.datos.horas || 0;
    else if (r.tipo === "cosechas") t.kg += r.datos.kg || 0;
  });
  return t;
}

function kgLocalesPorCultivo() {
  const mapa = {};
  pendientes.concat(enviados).forEach((r) => {
    if (r.tipo === "cosechas") mapa[r.datos.cultivo] = (mapa[r.datos.cultivo] || 0) + (r.datos.kg || 0);
  });
  return mapa;
}

// La dirección de la planilla la manda el servicio junto con la configuración.
const enlacePlanilla = () => CFG?.planilla || "https://drive.google.com/drive/recent";
