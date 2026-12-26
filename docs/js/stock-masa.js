// js/stock-masa.js    — AMA Producción
//
// Stock: cargar en masa (17/12, decidido por Martín). Un relevamiento entero
// de una vez, en vez de un formulario por cultivo.
//
// - Arriba se elige DÓNDE se releva: el campo (con su sector) o un lugar
//   (cámara, depósito…). En el campo cada renglón es un cultivo en un bancal
//   («una fila por cultivo y bancal»: el mapa, los cierres y la foto del
//   campo necesitan el bancal). En un lugar entra todo: verduras, fruta,
//   elaborados, plantines; el tipo se deduce del producto (tipoParaMasa).
// - Cada renglón: cultivo · bancal · cantidad · en qué se cuenta · kg c/u ·
//   kg totales (lo calcula la app). Contado en «kg», la cantidad ya son los
//   kilos totales («hay 250 kg de tomate») y no hace falta el peso.
// - Lo guardado es lo mismo que el formulario de a uno: un registro de stock
//   por renglón, con calcularStock. Nada cambia en el servicio.
// - Los renglones sin cantidad no se guardan: «Traer lo que hay» llena
//   muchos y se completan solo los que se relevaron.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos.

const renglonesTexto = (n) => `${n} ${n === 1 ? "renglón" : "renglones"}`;

// "uno" o "masa". Queda elegido en el teléfono, como la pizarra de Cosechas.
let modoCargaStock = leer(LS.modoCargaStock, "uno");
// Dónde se relevó la última vez en masa: el siguiente relevamiento suele ser
// en el mismo lugar.
const DONDE_CAMPO = "Campo";

// El tipo de stock de un renglón: en el campo, siempre «En campo». En un
// lugar, lo dice el producto: «Plantín de…», la categoría en la hoja de
// productos de la chacra, o un cultivo del catálogo (verdura cosechada).
function tipoParaMasa(nombre, enCampo) {
  if (enCampo) return "En campo";
  if (/^plant[ií]n(es)?\s+de\s+/i.test(String(nombre || "").trim())) return "Plantines";
  const p = productoPorNombre(nombre);
  if (p) {
    const cat = queEsElProducto(p);
    if (cat === "elaborado" || cat === "congelado") return "Elaborado";
    if (cat === "fruta") return "Fruta";
    if (cat === "plantin" || cat === "plantines") return "Plantines";
    if (cat === "hortaliza") return "Cosechado";
  }
  if (cultivosDisponibles().some((c) => claveArea(c) === claveArea(nombre))) return "Cosechado";
  return p ? "Otro" : "Cosechado";
}

// Qué se ofrece en el buscador de cada renglón. En el campo, los cultivos.
// En la plantinera, los plantines. En otro lugar, todo junto: productos de
// la chacra (elaborados, fruta…), los cultivos y lo que ya se relevó ahí.
function opcionesMasa(donde) {
  if (donde === DONDE_CAMPO) return opcionesProductoStock("En campo");
  if (donde === "Plantinera") return opcionesProductoStock("Plantines");
  const { lista: cultivos, delPlan } = cultivosOrdenados();
  const productos = productosDeLaChacra().map(nombreDeProducto);
  const antes = stockAl(hoy()).ultimos.filter((d) => !esDeCampo(d)).map((d) => d.cultivo);
  const vistos = new Set();
  const lista = [...delPlan, ...productos, ...antes, ...cultivos].filter((n) => {
    const k = textoPlano(n);
    if (!n || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
  return { lista, destacadas: delPlan };
}

// El formato y el peso que vienen puestos para un producto: los de la última
// vez que se anotó (26/12); si no, los de la hoja de productos; si no, los del
// tipo.
function formatoInicialMasa(nombre, tipo) {
  const antes = presentacionRecordada(nombre, tipo);
  if (antes) return { formato: antes.formato, peso: antes.peso };
  const p = productoPorNombre(nombre);
  let formato = formatoDeTipo(tipo), peso = "";
  if (p) {
    if (FORMATOS_STOCK.includes(p.unidad)) formato = p.unidad;
    else if (p.unidad && p.unidad !== "kg") formato = "unidad";
    const kg = Number(p.kg) || kgDePresentacion(p.presentacion);
    if (kg && formato !== "kg") peso = kg;
  }
  return { formato, peso };
}

// Un renglón. `r`: { cultivo, bancal, cantidad, formato, peso }.
function renglonMasa(i, donde, sector, r = {}) {
  const enCampo = donde === DONDE_CAMPO;
  const { lista, destacadas } = opcionesMasa(donde);
  const ini = r.cultivo && !r.formato ? formatoInicialMasa(r.cultivo, tipoParaMasa(r.cultivo, enCampo)) : null;
  const formato = r.formato || ini?.formato || "kg";
  const peso = ini ? ini.peso : r.peso;
  const numTxt = (n) => (n === "" || n == null ? "" : String(n).replace(".", ","));
  return `<div class="renglon-masa${enCampo ? " con-bancal" : ""}" data-masa="${i}" data-visto="${esc(r.cultivo || "")}">
    <div class="masa-cultivo">${buscador("cultivo_" + i, lista, {
      placeholder: enCampo ? "Cultivo…" : "Producto…", valor: r.cultivo || "", destacadas, libre: !enCampo })}</div>
    ${enCampo ? `<select name="bancal_${i}" class="masa-bancal" aria-label="Bancal">${
      opcionesBancal(sector, r.bancal || "")}</select>` : ""}
    <input type="text" name="cantidad_${i}" class="masa-cantidad" inputmode="decimal" autocomplete="off"
           value="${esc(numTxt(r.cantidad))}" placeholder="cant." aria-label="Cantidad">
    <select name="formato_${i}" class="masa-formato" aria-label="Se cuenta en">${FORMATOS_STOCK.map((f) =>
      `<option value="${f}"${f === formato ? " selected" : ""}>${f}</option>`).join("")}</select>
    <input type="text" name="peso_${i}" class="masa-peso" inputmode="decimal" autocomplete="off"
           value="${esc(numTxt(peso))}"${ini?.peso ? ` data-puso="${esc(numTxt(peso))}"` : ""} placeholder="kg c/u" aria-label="Kg de cada uno"${formato === "kg" ? " hidden" : ""}>
    <span class="masa-total" data-total="${i}"></span>
    <button type="button" class="quitar" data-quitar-masa="${i}" aria-label="Quitar este renglón">&times;</button>
  </div>`;
}

// Los rótulos de la segunda línea de cada renglón (la de los números).
const encabezadoMasa = (enCampo) => (enCampo
  ? "<span>Bancal</span><span>Cantidad</span><span>En</span><span>Kg c/u</span>"
  : '<span class="ancho2">Cantidad</span><span>En</span><span>Kg c/u</span>');

function tarjetaFormStockMasa() {
  const yo = leer(LS.nombre, "");
  const u = stockUltimo || {};
  const secs = sectores();
  const donde = u.masaDonde || DONDE_CAMPO;
  const sector = secs.some((s) => s.sector === u.sector) ? u.sector : secs[0]?.sector || "";
  const enCampo = donde === DONDE_CAMPO;
  // La explicación va en el botón «i» del título (20/12): ocupaba lugar fijo.
  return `<form id="form-stock-masa">
      <div class="fila">
        <div>
          <label>Fecha</label>
          <input type="date" name="fecha" value="${esc(u.fecha || hoy())}" required>
        </div>
        <div>
          <label>¿Dónde estás relevando?</label>
          <select name="donde">${[DONDE_CAMPO, ...LUGARES_STOCK].map((l) =>
            `<option${l === donde ? " selected" : ""}>${esc(l)}</option>`).join("")}</select>
        </div>
      </div>
      <div class="masa-sector-traer">
        <div id="masa-sector"${enCampo ? "" : " hidden"}>
          <select name="sector" aria-label="Sector">${secs.map((s) => `<option value="${esc(s.sector)}"${
            s.sector === sector ? " selected" : ""}>${esc(s.sector)} (${s.bancales})</option>`).join("")}</select>
        </div>
        <button type="button" class="secundario chico" id="masa-traer">${enCampo
          ? "Traer lo plantado" : "Traer lo último relevado acá"}</button>
      </div>

      <div class="masa-encabezado${enCampo ? " con-bancal" : ""}">
        ${encabezadoMasa(enCampo)}
      </div>
      <div id="masa-renglones">${renglonMasa(0, donde, sector)}</div>
      <button type="button" class="secundario chico" id="masa-mas">+ Otro renglón</button>

      <div class="fila">
        <div>
          <label id="masa-rotulo-dias">${enCampo ? "Días a cosecha" : "Días hasta que esté listo"} <small>(todos; 0 = listo)</small></label>
          <input type="text" name="dias" inputmode="numeric" autocomplete="off" value="0">
        </div>
        <div>
          <label>Relevó</label>
          <select name="operador" data-parte="op-operador-masa" data-parte-modo="opciones">${opcionesIntegrante(u.operador || yo)}</select>
        </div>
      </div>

      <div class="calculo" id="masa-resumen"></div>
      <button class="principal">Guardar todo</button>
    </form>`;
}

function prepararStockMasa() {
  const f = $("#form-stock-masa");
  if (!f) return;
  const caja = $("#masa-renglones");
  let siguiente = caja.querySelectorAll("[data-masa]").length;
  const donde = () => f.donde.value;
  const enCampo = () => donde() === DONDE_CAMPO;

  const leerRenglon = (el) => {
    const i = el.dataset.masa;
    const oculto = f.querySelector(`[name="cultivo_${i}"]`);
    const texto = el.querySelector(".buscador-texto");
    const cant = f[`cantidad_${i}`].value.trim();
    const peso = f[`peso_${i}`].value.trim();
    return {
      el, i,
      cultivo: (oculto.value || texto.value).trim(),
      bancal: enCampo() ? (f[`bancal_${i}`]?.value || "") : "",
      formato: f[`formato_${i}`].value,
      cantidad: cant === "" ? "" : aNumero(cant),
      peso_unidad: peso === "" ? "" : aNumero(peso),
    };
  };
  const renglones = () => [...caja.querySelectorAll("[data-masa]")].map(leerRenglon);

  const actualizar = () => {
    let kgTotal = 0, conDatos = 0, sinPeso = 0;
    renglones().forEach((r) => {
      const peso = r.el.querySelector(".masa-peso");
      peso.hidden = r.formato === "kg";
      const total = r.el.querySelector(".masa-total");
      if (r.cantidad === "" || !(r.cantidad >= 0)) { total.textContent = ""; return; }
      conDatos++;
      const { kg } = calcularStock({ cantidad: r.cantidad, formato: r.formato, peso_unidad: r.peso_unidad, fecha: hoy() });
      if (kg === "") { total.textContent = "falta peso"; total.classList.add("falta"); sinPeso++; return; }
      total.classList.remove("falta");
      total.textContent = kgTexto(kg);
      kgTotal += kg;
    });
    $("#masa-resumen").innerHTML = conDatos
      ? `<b>${renglonesTexto(conDatos)}</b> para guardar · ${kgTexto(Math.round(kgTotal * 10) / 10)}${
        sinPeso ? ` · ${sinPeso} sin peso por unidad (se guardan contados, sin kg)` : ""}`
      : "Escribí la cantidad en los renglones que relevaste.";
  };

  const agregar = (r = {}) => {
    const t = document.createElement("template");
    t.innerHTML = renglonMasa(siguiente++, donde(), f.sector.value, r);
    const nuevo = t.content.firstElementChild;
    caja.appendChild(nuevo);
    enlazarBuscadores(f);
    return nuevo;
  };

  // Cambiar dónde o el sector rehace los renglones: la lista de productos y
  // los bancales son otros. Lo ya escrito se conserva si sigue valiendo.
  const rehacer = () => {
    // Solo sigue lo que está en la lista nueva: el kimchi de la cámara no
    // tiene bancal en el campo.
    const valen = new Set(opcionesMasa(donde()).lista.map(textoPlano));
    const antes = renglones().filter((r) => (r.cultivo || r.cantidad !== "")
      && (!r.cultivo || valen.has(textoPlano(r.cultivo))));
    const campo = enCampo();
    $("#masa-sector").hidden = !campo;
    $("#masa-traer").textContent = campo ? "Traer lo plantado" : "Traer lo último relevado acá";
    $("#masa-rotulo-dias").innerHTML = `${campo ? "Días a cosecha" : "Días hasta que esté listo"} <small>(todos; 0 = listo)</small>`;
    const enc = f.querySelector(".masa-encabezado");
    enc.classList.toggle("con-bancal", campo);
    enc.innerHTML = encabezadoMasa(campo);
    caja.innerHTML = "";
    (antes.length ? antes : [{}]).forEach((r) => agregar({
      cultivo: r.cultivo, bancal: r.bancal, cantidad: r.cantidad, formato: r.formato, peso: r.peso_unidad }));
    actualizar();
  };

  // «Traer lo que hay»: en el campo, lo plantado en cada bancal del sector
  // (lo que el mapa dice que está en el campo ese día); en un lugar, lo último
  // relevado ahí, con su forma de contarlo. Reemplaza los renglones vacíos y
  // no toca los que ya tienen algo escrito.
  const traer = () => {
    const fecha = f.fecha.value || hoy();
    const nuevos = [];
    if (enCampo()) {
      const s = sectores().find((x) => x.sector === f.sector.value);
      for (let b = 1; b <= (s?.bancales || 0); b++) {
        const vistos = new Set();
        cultivosEnBancal(s.sector, b, fecha).filter((g) => g.sembrada).forEach((g) => {
          const k = claveArea(g.cultivo);
          if (vistos.has(k)) return;
          vistos.add(k);
          nuevos.push({ cultivo: g.cultivo, bancal: String(b) });
        });
      }
    } else {
      const lugar = textoPlano(donde());
      stockAl(fecha).lista.filter((d) => !esDeCampo(d) && textoPlano(d.lugar) === lugar).forEach((d) => {
        nuevos.push({ cultivo: d.cultivo, formato: d.formato || "kg",
                      peso: d.formato && d.formato !== "kg" ? d.peso_unidad : "" });
      });
    }
    if (!nuevos.length) {
      return aviso(enCampo() ? "En este sector no hay nada plantado según el mapa." : `No hay nada relevado en ${donde()}.`, true);
    }
    const escritos = renglones().filter((r) => r.cultivo || r.cantidad !== "");
    const yaEsta = new Set(escritos.map((r) => claveArea(r.cultivo) + "|" + r.bancal));
    renglones().filter((r) => !r.cultivo && r.cantidad === "").forEach((r) => r.el.remove());
    let n = 0;
    nuevos.forEach((r) => {
      if (yaEsta.has(claveArea(r.cultivo) + "|" + (r.bancal || ""))) return;
      agregar(r); n++;
    });
    actualizar();
    aviso(n ? `${renglonesTexto(n)}: completá la cantidad de lo que relevaste.` : "Ya estaba todo en la lista.");
  };

  // Al elegir un producto: cómo se cuenta y cuánto pesa, si nadie lo tocó.
  const completar = (el) => {
    const r = leerRenglon(el);
    if (!r.cultivo) return;
    const ini = formatoInicialMasa(r.cultivo, tipoParaMasa(r.cultivo, enCampo()));
    const fmt = f[`formato_${r.i}`], peso = f[`peso_${r.i}`];
    // El peso que puso la app para el producto anterior no vale para este.
    if (peso.dataset.puso && peso.value === peso.dataset.puso) peso.value = "";
    peso.dataset.puso = "";
    if (!fmt.dataset.tocado) fmt.value = ini.formato;
    if (ini.peso && fmt.value === ini.formato && !peso.value.trim()) {
      peso.value = peso.dataset.puso = String(ini.peso).replace(".", ",");
    }
  };

  f.addEventListener("change", (e) => {
    const n = e.target.name || "";
    if (n === "donde" || n === "sector") return rehacer();
    if (n.startsWith("formato_")) e.target.dataset.tocado = "1";
    // El buscador avisa el cambio en el formulario entero: se mira qué
    // renglón cambió de producto, se completa y el foco va a su cantidad.
    if (e.target === f) {
      renglones().forEach((r) => {
        if (r.cultivo === (r.el.dataset.visto || "")) return;
        r.el.dataset.visto = r.cultivo;
        completar(r.el);
        const cant = f[`cantidad_${r.i}`];
        if (r.cultivo && !cant.value) setTimeout(() => cant.focus(), 0);
      });
    }
    actualizar();
  });
  f.addEventListener("input", actualizar);
  $("#masa-mas").onclick = () => {
    const nuevo = agregar();
    nuevo.querySelector(".buscador-texto")?.focus();
  };
  $("#masa-traer").onclick = traer;
  caja.addEventListener("click", (e) => {
    const b = e.target.closest("[data-quitar-masa]");
    if (!b) return;
    b.closest("[data-masa]").remove();
    if (!caja.children.length) agregar();
    actualizar();
  });
  actualizar();

  f.onsubmit = (e) => {
    e.preventDefault();
    const fecha = f.fecha.value;
    if (!fecha) return aviso("Falta la fecha.", true);
    const campo = enCampo();
    const sector = campo ? f.sector.value : "";
    if (campo && !sector) return aviso("Elegí el sector.", true);
    const dias = String(f.dias.value).trim() === "" ? 0 : Number(f.dias.value);
    if (!Number.isInteger(dias) || dias < 0) return aviso("Los días tienen que ser un número entero (0 si está listo).", true);

    const llenos = renglones().filter((r) => r.cantidad !== "");
    if (!llenos.length) return aviso("No hay cantidades escritas: no hay nada que guardar.", true);
    const vistos = new Map();
    for (const r of llenos) {
      if (!(r.cantidad >= 0)) return aviso(`La cantidad de ${r.cultivo || "un renglón"} no es un número.`, true);
      if (!r.cultivo) return aviso("Hay un renglón con cantidad y sin cultivo.", true);
      if (campo && !r.bancal) return aviso(`Falta el bancal de ${r.cultivo}.`, true);
      if (r.peso_unidad !== "" && !(r.peso_unidad > 0)) return aviso(`El peso por unidad de ${r.cultivo} tiene que ser un número.`, true);
      const k = claveArea(r.cultivo) + "|" + r.bancal;
      if (vistos.has(k)) return aviso(`${r.cultivo}${campo ? ` en el bancal ${r.bancal}` : ""} está dos veces: dejá un solo renglón.`, true);
      vistos.set(k, true);
    }
    const tipos = llenos.map((r) => tipoParaMasa(r.cultivo, campo));
    const plantinesEnKg = llenos.filter((r, j) => tipos[j] === "Plantines" && r.formato === "kg");
    if (plantinesEnKg.length && !confirm(`${plantinesEnKg.map((r) => r.cultivo).join(", ")}: ¿en kg? ` +
        "Los plantines se cuentan por unidad o bandeja. Aceptar guarda en kg igual.")) return;
    const elabEnKg = llenos.filter((r, j) => tipos[j] === "Elaborado" && r.formato === "kg");
    if (elabEnKg.length && !confirm(`${elabEnKg.map((r) => r.cultivo).join(", ")}: ¿en kg? ` +
        "Lo elaborado se cuenta por frasco o unidad. Aceptar guarda en kg igual.")) return;

    const operador = f.operador.value;
    if (operador && !leer(LS.nombre, "")) escribir(LS.nombre, operador);
    const lista = llenos.map((r, j) => {
      const d = {
        fecha, tipo: tipos[j], sector, bancal: r.bancal, lugar: campo ? "" : donde(),
        cultivo: tipos[j] === "Plantines" ? nombrePlantin(r.cultivo) : r.cultivo, variedad: "",
        formato: r.formato, cantidad: r.cantidad,
        peso_unidad: r.formato === "kg" ? "" : r.peso_unidad,
        dias, observaciones: "", operador, apuro: "",
      };
      return { ...d, ...calcularStock(d) };
    });
    guardarRegistros("stock", lista, `Stock guardado: ${renglonesTexto(lista.length)} ✓`);
    stockUltimo = { masaDonde: donde(), sector: sector || stockUltimo?.sector, fecha, operador,
                    tipo: stockUltimo?.tipo, formato: stockUltimo?.formato, lugar: stockUltimo?.lugar };
    render("stock", true);
  };
}

// De a uno o en masa: un desplegable chico al lado del título (20/12; antes
// eran dos pestañas que ocupaban una línea entera). Y el botón «i», que
// muestra u oculta la explicación.
function engancharModoCargaStock() {
  document.querySelectorAll("select[data-modo-carga-stock]").forEach((sel) => {
    sel.onchange = () => {
      modoCargaStock = sel.value === "masa" ? "masa" : "uno";
      escribir(LS.modoCargaStock, modoCargaStock);
      render("stock", true);
    };
  });
  document.querySelectorAll("[data-info-stock]").forEach((b) => {
    b.onclick = () => {
      infoStockAbierta = !infoStockAbierta;
      const caja = $("#info-stock");
      if (caja) caja.hidden = !infoStockAbierta;
      b.classList.toggle("activo", infoStockAbierta);
      b.setAttribute("aria-expanded", String(infoStockAbierta));
    };
  });
}
