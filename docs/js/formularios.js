// js/formularios.js   — AMA Producción
//
// Lo que responde a los formularios de carga: siembras, trasplantes, cosechas,
// horas y ajustes (preparar*).
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos. Se partió app.js el 30/09/2026 sin cambiar código.

/* Las fechas de una siembra, tal como quedan guardadas.
   - Propia: la fecha es la del formulario. Encargada o comprada: el
     formulario dice cuándo llega lista, y la siembra queda con una fecha
     teórica (llegada menos los días en bandeja). Así el plan y el gráfico
     siguen andando igual, y la medición de días en bandeja la ignora.
   - Prevista de trasplante y de cosecha: desde la siembra, con los días que
     el plan le dio a esa generación (o los del catálogo).
   - Planificada: la de la generación del plan; queda congelada en el
     registro junto con la diferencia, para estudiarla después. */
function fechasDeSiembra(f) {
  const cultivo = f.cultivo.value;
  const tipo = f.tipo.value;
  const conBandeja = EN_BANDEJA.has(tipo);
  const g = cultivo ? generacionDeSiembra(cultivo, parseInt(f.generacion.value, 10) || 1) : null;
  const p = perfil(cultivo) || {};
  const propio = !conBandeja || esPropio(f.origen?.value);
  // Para los días por estación hace falta una fecha de siembra: la del
  // formulario si es propia; si llega hecha, la que planificó el plan.
  // Lo sembrado se prevé con los días del catálogo (09/10, ver
  // diasBandejaPrevistos); el plan solo si el catálogo no los tiene.
  const fechaEstacion = propio ? f.fecha.value : (g?.fecha_almacigo || f.fecha.value);
  const delCatalogo = conBandeja && diasAlmacigo(cultivo, fechaEstacion) > 0;
  const dias = conBandeja ? diasBandejaPrevistos(cultivo, g, fechaEstacion) : 0;
  const siembra = propio ? f.fecha.value : (dias ? sumarDias(f.fecha.value, -dias) : "");
  const trasplante = conBandeja ? (propio ? (dias ? sumarDias(siembra, dias) : "") : f.fecha.value) : "";
  const planificada = g ? (conBandeja ? (g.fecha_almacigo || g.fecha_campo) : (g.fecha_campo || g.fecha_almacigo)) : "";
  const cosecha = conBandeja
    ? (trasplante && p.dias_trasplante_cosecha ? sumarDias(trasplante, p.dias_trasplante_cosecha)
       : (siembra && p.dias_a_cosecha ? sumarDias(siembra, p.dias_a_cosecha) : ""))
    : (siembra ? sumarDias(siembra, tipo === "Trasplante" ? p.dias_trasplante_cosecha : p.dias_a_cosecha) : "");
  return { siembra, trasplante, cosecha, dias, planificada,
           diasDe: delCatalogo ? "del catálogo" : "del plan",
           diferencia: planificada && siembra ? diasEntre(planificada, siembra) : "" };
}

function prepararSiembras() {
  const f = $("#form-siembras");
  // Si el teléfono todavía no está activado, la vista muestra la tarjeta
  // del código y este formulario no existe.
  if (!f) return;
  const bandejas = $("#bloque-bandejas");
  const lugar = $("#bloque-lugar");
  const calculo = $("#calculo-siembra");
  enlazarSectorBancal(f);
  enlazarBuscadores(f);

  // Tocar algo de "Para sembrar" deja el formulario completo con lo que el
  // plan ya sabe: la fecha de hoy (es contra ella que después se compara lo
  // planificado), el cultivo, la variedad, la generación, y las bandejas ya
  // calculadas con el marco del plan. Queda todo editable: es una ayuda, no un
  // dictado.
  let bandejasTocadas = false;
  let delPlan = null;
  f.bandejas.addEventListener("input", (e) => { if (e.isTrusted) bandejasTocadas = true; });
  const sugerirBandejas = () => {
    if (!delPlan || bandejasTocadas || !EN_BANDEJA.has(f.tipo.value)) return;
    const b = bandejasDelPlan(delPlan.cultivo, delPlan.camas || 1, parseInt(f.tipo_bandeja.value, 10) || 0, delPlan.sector);
    if (b) f.bandejas.value = b.bandejas;
  };
  if (siembraSugerida) {
    const s = siembraSugerida;
    siembraSugerida = null;            // se usa una sola vez
    delPlan = s;
    f.fecha.value = hoy();
    f.cultivo.value = s.cultivo;
    const caja = f.querySelector("[data-buscador] .buscador-texto");
    if (caja) caja.value = s.cultivo;
    f.variedad.value = s.variedad || ultimaVariedad(s.cultivo);
    f.generacion.value = s.generacion || 1;
    const tipo = s.directa ? "Siembra directa" : "Siembra almácigo";
    if ([...f.tipo.options].some((o) => o.value === tipo)) f.tipo.value = tipo;
    // La bandeja de 128 es la de siempre; si la chacra no la tiene, la primera.
    if ([...f.tipo_bandeja.options].some((o) => o.value === "128")) f.tipo_bandeja.value = "128";
    sugerirBandejas();
    // Siembra directa: el lugar que le dio el plan en el mapa.
    if (s.directa && s.sector && f.sector) {
      f.sector.value = s.sector;
      f.sector.dispatchEvent(new Event("change"));
      if (s.bancal && f.bancal) f.bancal.value = String(s.bancal);
    }
    const gs = s.generaciones || [s.generacion];
    $("#desde-el-plan").innerHTML = `<div class="desde-plan">
      <b>Del plan:</b> ${esc(s.cultivo)} ${etiquetaGeneraciones(gs)}
      · planificada para el ${fechaCorta(s.cuando)}${s.camas ? ` · ${num(s.camas, 1)} bancal(es)` : ""}.
      Revisá y guardá.
      <button type="button" class="secundario" id="limpiar-plan">Cargar otra cosa</button>
    </div>`;
    $("#limpiar-plan").onclick = () => render("siembras");
  }
  f.tipo_bandeja.addEventListener("change", sugerirBandejas);

  // Al elegir el cultivo, la generación que toca: la primera sin sembrar. Si
  // la persona escribió otra, o vino elegida desde "Para sembrar", no se pisa.
  let generacionTocada = false;
  let cultivoVisto = f.cultivo.value;
  f.generacion.addEventListener("input", (e) => { if (e.isTrusted) generacionTocada = true; });
  const repite = () => (f.repeticion ? f.repeticion.value : "");
  const yaSembrada = () => !!f.cultivo.value && !repite()
    && generacionesSembradas(f.cultivo.value).has(parseInt(f.generacion.value, 10) || 1);

  // Cajón: no tiene alvéolos, los plantines se cuentan o se estiman.
  const enCajon = () => f.tipo_bandeja.value === CAJON;
  const plantinesDe = () => (enCajon()
    ? parseInt(f.plantines_cajon.value, 10) || 0
    : (parseInt(f.bandejas.value, 10) || 0) * (parseInt(f.tipo_bandeja.value, 10) || 0));

  const actualizar = () => {
    const tipo = f.tipo.value;
    const conBandeja = EN_BANDEJA.has(tipo);
    bandejas.style.display = conBandeja ? "" : "none";
    lugar.style.display = conBandeja ? "none" : "";
    $("#bloque-cajon").hidden = !enCajon();
    $("#rotulo-bandejas").textContent = enCajon() ? "Cajones" : "Bandejas";
    const propio = !conBandeja || esPropio(f.origen.value);
    $("#rotulo-fecha-siembra").textContent = propio ? "Fecha" : "Llegan listos para trasplantar el";

    if (f.cultivo.value !== cultivoVisto) {
      cultivoVisto = f.cultivo.value;
      if (cultivoVisto && !generacionTocada) f.generacion.value = generacionQueSigue(cultivoVisto);
    }
    const fs = fechasDeSiembra(f);
    const partes = [];
    // Dos veces la misma generación: se avisa acá y no se deja guardar.
    if (yaSembrada()) {
      partes.push(`<b class="texto-alerta">${esc(f.cultivo.value)} G${esc(f.generacion.value)} ya tiene una siembra cargada.</b>
        La que sigue es la <b>G${generacionQueSigue(f.cultivo.value)}</b>${f.repeticion
          ? "; si es una reposición o más bandejas de la misma, elegilo en «Esta siembra es»" : ""}`);
    } else if (esResiembra(repite())) {
      partes.push(`<b>Resiembra de la G${esc(f.generacion.value)}</b>: no cambia la fecha de siembra de la generación ni se mide contra el plan`);
    }
    if (conBandeja) {
      partes.push(`<b>${num(plantinesDe())}</b> plantines`);
      // Lo que pide el plan, para que la cuenta de las bandejas se vea.
      const b = delPlan && !enCajon() && claveArea(delPlan.cultivo) === claveArea(f.cultivo.value)
        ? bandejasDelPlan(delPlan.cultivo, delPlan.camas || 1, parseInt(f.tipo_bandeja.value, 10) || 0, delPlan.sector) : null;
      if (b) partes.push(`el plan pide <b>${num(b.plantas)} plantas</b> (${num(b.bancales, 1)} bancal(es),
        ${b.lineas} líneas a ${b.distancia} cm) = ${b.bandejas} bandeja(s) de ${b.alveolos}`);
      if (!propio && fs.siembra) {
        partes.push(`siembra teórica: <b>${fechaCorta(fs.siembra)}</b> <small>(${fs.dias} días antes, ${fs.diasDe})</small>`);
      }
      // Desde la siembra, el trasplante se prevé solo: siembra más los días en
      // bandeja del catálogo para la estación (o los del plan, si no los dice).
      if (propio && fs.trasplante) {
        partes.push(`trasplante previsto: <b>${fechaCorta(fs.trasplante)}</b> <small>(${fs.dias} días en bandeja, ${fs.diasDe})</small>`);
      }
    }
    // Contra lo planificado: la diferencia que queda guardada con la siembra.
    if (fs.planificada && !esResiembra(repite())) {
      partes.push(`planificada para el ${fechaCorta(fs.planificada)}: <b>${textoDiferencia(fs.diferencia)}</b>`);
    }
    if (fs.cosecha) partes.push(`cosecha prevista: <b>${fechaCorta(fs.cosecha)}</b>`);
    if (!conBandeja) {
      const plan = enPlan(f.cultivo.value);
      if (plan) partes.push(`plan: ${num(plan.superficie_m2)} m² · ${num(plan.lineas)} líneas a ${num(plan.distancia_cm)} cm`);
    }
    calculo.innerHTML = f.cultivo.value && partes.length ? partes.join(" · ") : "Elegí el cultivo para ver las fechas.";
  };

  f.addEventListener("input", actualizar);
  f.addEventListener("change", actualizar);
  actualizar();

  f.onsubmit = (e) => {
    e.preventDefault();
    const tipo = f.tipo.value;
    const conBandeja = EN_BANDEJA.has(tipo);
    const gen = parseInt(f.generacion.value, 10);
    if (!f.cultivo.value) return aviso("Elegí el cultivo.", true);
    if (!(gen >= 1)) return aviso("La generación debe ser 1 o mayor.", true);
    // La misma generación dos veces solo a propósito (resiembra u otra
    // tanda). Contra un servicio que no guarda «Repetición» no hay cómo
    // decirlo: ahí se avisa arriba y se deja pasar.
    if (f.repeticion && yaSembrada()) {
      return aviso(`${f.cultivo.value} G${gen} ya tiene una siembra. Si es la que sigue, es la G${
        generacionQueSigue(f.cultivo.value)}; si no, elegí qué es en «Esta siembra es».`, true);
    }
    const resiembra = esResiembra(repite());

    const fs = fechasDeSiembra(f);
    if (!fs.siembra) return aviso("No hay días en bandeja para calcular la siembra: cargala como propia con su fecha.", true);
    if (fs.siembra > hoy()) return aviso("La fecha de siembra es posterior a hoy: revisala.", true);
    const datos = {
      fecha: fs.siembra,
      cultivo: f.cultivo.value,
      variedad: f.variedad.value.trim(),
      tipo,
      generacion: gen,
      operador: f.operador.value,
      observaciones: f.observaciones.value.trim(),
      bandejas: 0, tipo_bandeja: 0, plantines: 0, sector: "", bancal: 0,
      // Plan contra real: lo planificado queda congelado en el registro.
      origen: conBandeja ? f.origen.value : "Propio",
      // Una resiembra no se mide contra el plan: la fecha del plan era la de
      // la siembra original.
      repeticion: repite(),
      fecha_planificada: resiembra ? "" : fs.planificada, diferencia_plan: resiembra ? "" : fs.diferencia,
      trasplante_estimado: fs.trasplante, cosecha_estimada: fs.cosecha,
    };

    if (conBandeja) {
      datos.bandejas = parseInt(f.bandejas.value, 10) || 0;
      datos.tipo_bandeja = enCajon() ? CAJON : parseInt(f.tipo_bandeja.value, 10) || 0;
      datos.plantines = plantinesDe();
      if (!datos.bandejas) return aviso(`Indicá cuántos ${enCajon() ? "cajones" : "bandejas"} sembraste.`, true);
      if (enCajon() && !datos.plantines) return aviso("Poné cuántos plantines hay en los cajones, aunque sea aproximado.", true);
    } else if (f.sector) {
      datos.sector = f.sector.value;
      datos.bancal = parseInt(f.bancal.value, 10) || 0;
      if (!datos.sector || !datos.bancal) return aviso("Elegí el sector y el bancal donde se sembró.", true);
    }

    if (!leer(LS.nombre, "")) escribir(LS.nombre, datos.operador);
    guardarRegistro("siembras", datos);
    // Se queda en Siembras: lo guardado aparece en los últimos, sale de "Para
    // sembrar", y la siguiente del plan está a un toque.
    render("siembras");
  };
}

function prepararTrasplantes() {
  const f = $("#form-trasplantes");
  if (!f) return;
  const pend = almacigosPendientes();
  const nota = $("#nota-almacigo");
  const calculo = $("#calculo-trasplante");
  // Se recuerda lo que sugirió el plan para saber si lo cambiaron a mano.
  let sugerido = { lineas: 0, distancia_cm: 0 };

  enlazarBuscadores(f);

  const elegido = () => pend.find((s) => s.id === f.siembra_id.value);

  // El marco sugerido sale del cultivo, no del almácigo: ahora se puede
  // trasplantar algo que no tiene siembra cargada.
  const sugerirMarco = (cultivo) => {
    const plan = enPlan(cultivo) || {};
    const p = perfil(cultivo) || {};
    sugerido = {
      lineas: plan.lineas || p.lineas_bancal || 0,
      distancia_cm: plan.distancia_cm || p.distancia_cm || 0,
    };
    f.lineas.value = sugerido.lineas || "";
    f.distancia_cm.value = sugerido.distancia_cm || "";
  };

  // El buscador avisa con un "change" sobre el FORMULARIO, no sobre su campo
  // oculto, así que se escucha acá y se mira si cambió el cultivo.
  let ultimoCultivo = "";
  f.addEventListener("change", () => {
    if (f.cultivo.value === ultimoCultivo) return;
    ultimoCultivo = f.cultivo.value;
    if (!f.siembra_id.value) sugerirMarco(f.cultivo.value);
    recalcular();
  });

  // Si se elige un almácigo, completa lo demás y habilita la cuenta de días
  // reales en bandeja. Si se saca, lo cargado queda como estaba.
  const alElegir = () => {
    const s = elegido();
    if (!s) { nota.textContent = ""; recalcular(); return; }
    f.cultivo.value = s.cultivo;
    const caja = f.querySelector("[data-buscador] .buscador-texto");
    if (caja) caja.value = s.cultivo;
    f.variedad.value = s.variedad || "";
    f.generacion.value = s.generacion || 1;
    sugerirMarco(s.cultivo);
    const sembrada = !esPropio(s.origen) ? `${esc(String(s.origen).toLowerCase())}`
      : s.fecha ? `sembrado el ${fechaCorta(s.fecha)}` : "";
    const previsto = s.objetivo || trasplantePrevisto(s);
    const espera = previsto ? ` · trasplante previsto el ${fechaCorta(previsto)}` : "";
    nota.innerHTML = `${esc(s.cultivo)}${s.variedad ? " " + esc(s.variedad) : ""}
      · G${s.generacion} · ${sembrada}${espera}`;
    recalcular();
  };

  // Los plantines no se cuentan en el campo: se deducen del marco y de cuántos
  // bancales se ocuparon, que es lo que sí se sabe al terminar de plantar.
  const renglones = $("#renglones-bancal");
  let proximo = 1;

  // Cada renglon es un destino: sector y bancal. Se descartan los repetidos,
  // que serian dos filas iguales para el mismo lugar.
  const destinos = () => {
    const vistos = new Set();
    return [...renglones.querySelectorAll(".renglon-bancal")].map((div) => ({
      sector: div.querySelector("[data-sector]").value,
      bancal: div.querySelector("[data-bancal]").value,
    })).filter((d) => {
      const clave = `${d.sector}|${d.bancal}`;
      return vistos.has(clave) ? false : vistos.add(clave);
    });
  };

  const cuentas = () => {
    const lineas = aNumero(f.lineas.value) || 0;
    const dist = aNumero(f.distancia_cm.value) || 0;
    const lugares = destinos();
    const bancales = lugares.length;
    // Lo contado gana sobre lo calculado: si alguien los contó de verdad, ese
    // número vale más que multiplicar líneas por distancia.
    const contados = aNumero(f.plantines.value) || 0;
    // Cada bancal con el largo de su sector: pueden no medir lo mismo.
    const enBancal = (sector) => contados || plantasPorBancal(lineas, dist, f.disposicion.value, sector);
    const porBancal = enBancal(lugares[0] ? lugares[0].sector : "");
    const porSector = lugares.map((l) => enBancal(l.sector));
    const minimo = porSector.length ? Math.min(...porSector) : porBancal;
    const maximo = porSector.length ? Math.max(...porSector) : porBancal;
    return { lineas, dist, bancales, porBancal, contados, enBancal, minimo, maximo,
             total: Math.round(bancales ? lugares.reduce((a, l) => a + enBancal(l.sector), 0) : 0) };
  };

  /* El croquis y los avisos del lugar (07/12). En Tica, Tomás contó los
     bancales de Verano desde la otra punta y los trasplantes quedaron
     anotados en otro bancal que el del plan. Tocar el bancal en un dibujo
     con el del plan marcado, y un aviso si no coincide, lo hacen difícil
     de repetir sin darse cuenta. */
  const genElegida = () => parseInt(f.generacion.value, 10) || 1;
  function lugarActual() {
    const todas = leer(LS.generaciones, []) || [];
    const elegidos = destinos().filter((d) => d.sector && d.bancal);
    const plan = f.cultivo.value ? bancalesPlanificados(f.cultivo.value, genElegida()) : [];
    // Los sectores a dibujar: los elegidos en los renglones y, si no hay
    // ninguno, los del plan.
    const nombres = [...new Set(destinos().map((d) => d.sector).filter(Boolean))];
    if (!nombres.length) plan.forEach((l) => { if (!nombres.includes(l.sector)) nombres.push(l.sector); });
    return { todas, elegidos, plan, nombres };
  }
  function actualizarLugar() {
    const croquis = $("#croquis-trasplante"), avisos = $("#avisos-trasplante");
    if (!croquis || !avisos) return;
    const { todas, elegidos, plan, nombres } = lugarActual();
    const fecha = f.fecha.value;
    const k = claveGen(f.cultivo.value, genElegida());
    const esta = (lista, sector, b) => lista.some((l) => claveArea(l.sector) === claveArea(sector) && Number(l.bancal) === b);
    // Qué otra generación ocupa cada bancal ese día (plantada o en el plan).
    const ocupante = (sector, b) => todas.find((g) => {
      if (claveGen(g.cultivo, g.generacion) === k) return false;
      const o = ocupacionDe(g);
      return o && fecha && o.desde <= fecha && fecha < o.hasta
        && lugaresDe(g, todas).some((l) => claveArea(l.sector) === claveArea(sector) && l.bancal === b);
    });
    croquis.innerHTML = nombres.map((nombre) => {
      const s = sectores().find((x) => x.sector === nombre);
      if (!s) return "";
      const n = Number(s.bancales) || 0;
      return `<div class="croquis-elegir">
        <div class="croquis-cab"><b>${esc(s.sector)}</b><span>tocá los bancales donde se plantó</span></div>
        <div class="croquis-bancales" style="--cols:${Math.min(n, 12)}">
          ${Array.from({ length: n }, (_, i) => i + 1).map((b) => {
            const otra = ocupante(s.sector, b);
            const clases = [esta(elegidos, s.sector, b) ? "elegido" : "", esta(plan, s.sector, b) ? "del-plan" : "",
                            otra ? "ocupado" : ""].filter(Boolean).join(" ");
            return `<button type="button" class="${clases}" data-croquis="${esc(s.sector)}" data-bancal-n="${b}"
              title="${esc(s.sector)} ${b}${esta(plan, s.sector, b) ? " · del plan" : ""}${
                otra ? ` · ${esc(otra.cultivo)} ${nombreGen(otra, todas)}` : ""}">${b}</button>`;
          }).join("")}
        </div>
      </div>`;
    }).join("") + (nombres.length ? `<div class="leyenda croquis-leyenda">
        <span><i class="ley-elegido"></i>elegido</span>
        ${plan.length ? `<span><i class="ley-del-plan"></i>el plan lo pone acá</span>` : ""}
        <span><i class="ley-ocupado"></i>ocupado ese día</span>
      </div>` : "");
    croquis.querySelectorAll("[data-croquis]").forEach((btn) => {
      btn.onclick = () => tocarBancal(btn.dataset.croquis, Number(btn.dataset.bancalN));
    });
    const lista = f.cultivo.value ? avisosDeLugar(f.cultivo.value, genElegida(), fecha, elegidos, todas) : [];
    avisos.innerHTML = lista.length ? `<div class="aviso-lugar">${lista.map((a) => `<p>${esc(a.texto)}</p>`).join("")}</div>` : "";
  }
  // Tocar un bancal del croquis: si estaba elegido se saca; si no, va al
  // primer renglón vacío o a uno nuevo.
  function tocarBancal(sector, b) {
    const divs = [...renglones.querySelectorAll(".renglon-bancal")];
    const de = (div) => ({ sector: div.querySelector("[data-sector]").value, bancal: Number(div.querySelector("[data-bancal]").value) || 0 });
    const ya = divs.find((div) => de(div).sector === sector && de(div).bancal === b);
    if (ya) {
      if (divs.length > 1) ya.remove();
      else ya.querySelector("[data-bancal]").innerHTML = opcionesBancal(sector, "");
    } else {
      let div = divs.find((d) => !de(d).sector || (de(d).sector === sector && !de(d).bancal));
      if (!div) {
        renglones.insertAdjacentHTML("beforeend", renglonBancal(proximo++));
        div = renglones.lastElementChild;
      }
      div.querySelector("[data-sector]").value = sector;
      div.querySelector("[data-bancal]").innerHTML = opcionesBancal(sector, b);
    }
    engancharRenglones();
    recalcular();
  }
  f.generacion.addEventListener("input", actualizarLugar);
  f.fecha.addEventListener("change", actualizarLugar);

  const recalcular = () => { cuentaDePlantines(); actualizarLugar(); };
  const cuentaDePlantines = () => {
    const c = cuentas();
    if (!c.porBancal) { calculo.innerHTML = ""; return; }
    const s = elegido();
    const disponibles = s ? s.plantines : 0;
    const cambiado = c.lineas !== sugerido.lineas || c.dist !== sugerido.distancia_cm;
    calculo.innerHTML = (c.minimo !== c.maximo
        ? `<b>${num(c.minimo)} a ${num(c.maximo)} plantines</b> por bancal <small>(según el largo de cada sector)</small>`
        : `<b>${num(c.porBancal)} plantines</b> por bancal`)
      + (c.contados ? " <small>(contados)</small>" : "")
      + (c.bancales ? ` · ${c.bancales} bancal(es) elegidos = <b>${num(c.total)} plantines</b>` : "")
      + (cambiado && sugerido.lineas && !c.contados
          ? `<br><small>Distinto del plan (${sugerido.lineas} líneas a ${sugerido.distancia_cm} cm): se guarda como lo hiciste.</small>`
          : "")
      // Aviso, no bloqueo: puede sobrar plantines o haberse perdido algunos, y
      // quien está en el campo sabe mejor que la cuenta.
      + (disponibles && c.total > disponibles * 1.1
          ? `<br><small class="alerta">El almácigo tenía ${num(disponibles)} plantines: la cuenta da ${num(c.total)}.</small>`
          : "");
  };

  f.siembra_id.addEventListener("change", alElegir);

  ["lineas", "distancia_cm", "plantines"].forEach((n) =>
    f[n].addEventListener("input", recalcular));
  f.disposicion.addEventListener("change", recalcular);

  // El sector de cada renglon manda sobre su lista de bancales, y agregar o
  // quitar renglones cambia el total: se recalcula ante cualquier cambio.
  const engancharRenglones = () => {
    renglones.querySelectorAll("[data-sector]").forEach((sel) => {
      sel.onchange = () => {
        const b = sel.closest(".renglon-bancal").querySelector("[data-bancal]");
        b.innerHTML = opcionesBancal(sel.value, b.value);
        recalcular();
      };
    });
    renglones.querySelectorAll("[data-bancal]").forEach((sel) => { sel.onchange = recalcular; });
    renglones.querySelectorAll("[data-quitar-bancal]").forEach((b) => {
      b.onclick = () => { b.closest(".renglon-bancal").remove(); recalcular(); };
    });
  };
  engancharRenglones();
  actualizarLugar();

  // Deja un renglón por cada bancal del plan, con su sector y su número.
  function ponerDestinos(lista) {
    renglones.innerHTML = lista.map((_, i) => renglonBancal(i)).join("");
    proximo = lista.length;
    [...renglones.querySelectorAll(".renglon-bancal")].forEach((div, i) => {
      const sel = div.querySelector("[data-sector]");
      sel.value = lista[i].sector;
      div.querySelector("[data-bancal]").innerHTML = opcionesBancal(lista[i].sector, lista[i].bancal);
    });
    engancharRenglones();
    recalcular();
  }

  $("#btn-mas-bancal").onclick = () => {
    renglones.insertAdjacentHTML("beforeend", renglonBancal(proximo++));
    engancharRenglones();
    recalcular();
  };

  // Si se llegó desde el detalle de una generación en el plan, el formulario
  // arranca con su cultivo y su generación. Si su almácigo está en la lista,
  // se elige también, que es lo que permite medir los días reales en bandeja.
  if (trasplanteSugerido) {
    const s = trasplanteSugerido;
    trasplanteSugerido = null;             // se usa una sola vez
    const op = s.siembra_id && [...f.siembra_id.options].find((o) => o.value === s.siembra_id);
    if (op) {
      f.siembra_id.value = s.siembra_id;
      alElegir();
    } else {
      f.cultivo.value = s.cultivo;
      const caja = f.querySelector("[data-buscador] .buscador-texto");
      if (caja) caja.value = s.cultivo;
      sugerirMarco(s.cultivo);
    }
    f.generacion.value = s.generacion || 1;
    f.fecha.value = hoy();
    // Los bancales que le dio el plan en el mapa, un renglón por bancal.
    const lugares = bancalesPlanificados(s.cultivo, s.generacion);
    if (lugares.length) ponerDestinos(lugares);
    $("#desde-el-plan").innerHTML = `<div class="desde-plan">
      <b>Del plan:</b> ${esc(s.cultivo)} G${s.generacion}${
        lugares.length ? ` · ${esc(lugares[0].sector)} ${lugares.map((x) => x.bancal).join(", ")}`
          : " · sin lugar en el mapa: elegí los bancales"}.
      Revisá y guardá.
      <button type="button" class="secundario" id="limpiar-plan">Cargar otra cosa</button>
    </div>`;
    $("#limpiar-plan").onclick = () => render("trasplantes");
  }
  f.onsubmit = (e) => {
    e.preventDefault();
    const cultivo = f.cultivo.value;
    if (!cultivo) return aviso("Elegí qué cultivo estás trasplantando.", true);
    const c = cuentas();

    // El almácigo es opcional. Si se eligió, se mide cuánto tardó de verdad en
    // la bandeja contra lo que dice la tabla: ese es el dato con el que, en
    // unas temporadas, se corrigen los días del catálogo con lo que pasa en
    // esta chacra y no en un manual. Sin almácigo el trasplante se registra
    // igual, solo que sin esa medición.
    const s = elegido();
    // Los teóricos se cuentan con la estación en que se SEMBRÓ, no con la de
    // hoy: es contra eso que se compara lo que de verdad tardó en la bandeja.
    // De un plantín encargado no se sabe cuándo se sembró: no se mide.
    const medible = s && esPropio(s.origen);
    const teoricos = medible ? diasAlmacigo(s.cultivo, s.fecha) : 0;
    const reales = medible ? diasEntre(s.fecha, f.fecha.value) : null;
    // Contra el plan: la fecha a campo planificada de la generación, que queda
    // congelada en el registro con la diferencia (cumplimiento del plan).
    const genPlan = generacionDeSiembra(f.cultivo.value, parseInt(f.generacion.value, 10) || 1, s ? s.id : "");
    const planificada = genPlan ? (tramosDe(genPlan)?.plan.campo || "") : "";
    const lugares = destinos();
    if (!lugares.length) return aviso("Elegí al menos un bancal.", true);
    if (lugares.some((l) => !l.sector || !l.bancal)) return aviso("Falta elegir el sector o el bancal en algún renglón.", true);
    // Si no coincide con el plan, que sea a propósito (07/12).
    const avisos = avisosDeLugar(cultivo, parseInt(f.generacion.value, 10) || 1, f.fecha.value, lugares,
                                 leer(LS.generaciones, []) || []);
    if (avisos.length && !confirm("Esto no coincide con el plan:\n\n" + avisos.map((a) => "• " + a.texto).join("\n")
                                  + "\n\n¿Guardar igual?")) return;
    escribir(LS.nombre, f.operador.value);

    // Una fila por bancal: comparten siembra de origen, fecha y marco, pero
    // cada una tiene su lugar. Es lo que después permite comparar el rinde de
    // un bancal contra otro plantados el mismo día con la misma variedad.
    const comun = {
      fecha: f.fecha.value,
      siembra_id: s ? s.id : "",
      fecha_siembra: s ? (s.fecha || "") : "",
      dias_almacigo_real: reales === null ? "" : reales,
      dias_almacigo_teorico: teoricos || "",
      diferencia_dias: (reales === null || !teoricos) ? "" : reales - teoricos,
      cultivo,
      variedad: f.variedad.value.trim(),
      generacion: parseInt(f.generacion.value, 10) || 1,
      lineas: c.lineas || "",
      distancia_cm: c.dist || "",
      disposicion: f.disposicion.value,
      // Queda escrito si se respetó el plan o se cambió en el campo: es la
      // diferencia entre lo planificado y lo que de verdad pasó.
      marco: (c.lineas !== sugerido.lineas || c.dist !== sugerido.distancia_cm)
        ? "Modificado" : "Sugerido",
      operador: f.operador.value,
      observaciones: f.observaciones.value.trim(),
      fecha_planificada: planificada,
      diferencia_plan: planificada ? diasEntre(planificada, f.fecha.value) : "",
    };
    const aviso_ = lugares.length === 1
      ? "Trasplante guardado ✓"
      : `Trasplante guardado: ${lugares.length} bancales ✓`;
    lugares.forEach((l) => guardarRegistro("trasplantes",
      Object.assign({}, comun, { sector: l.sector, bancal: l.bancal,
                                 plantines: c.enBancal(l.sector) || "" }), aviso_));
    render("trasplantes");
  };
}

function prepararHoras() {
  const f = $("#form-horas");
  if (f) {
    // La lista de actividades cambia con el área: se rearma cada vez.
    const bloque = $("#bloque-actividad");
    const verActividades = () => {
      const lista = actividadesDe(f.area.value);
      bloque.hidden = !lista.length;
      // Hay que elegir una: sin actividad la hora se puede sumar por area pero
      // no se puede analizar en que se fue. La opcion de arriba no es elegible,
      // solo esta para que no quede una preseleccionada por accidente.
      f.actividad.innerHTML = lista.length
        ? `<option value="" disabled selected>Elegí la actividad…</option>` +
          lista.map((a) => `<option>${esc(a)}</option>`).join("")
        : "";
      // Solo se exige cuando el area tiene lista propia: un area sin
      // actividades cargadas no puede frenar el registro.
      f.actividad.required = lista.length > 0;
    };
    f.area?.addEventListener("change", verActividades);
    verActividades();
  }
  // Si el teléfono todavía no está activado, la vista muestra la tarjeta
  // del código y este formulario no existe.
  if (!f) return;
  f.onsubmit = (e) => {
    e.preventDefault();
    const horas = aNumero(f.horas.value);
    if (!(horas > 0 && horas <= 24)) return aviso("Las horas deben ser un número entre 0 y 24.", true);
    if (!f.area.value) return aviso("Elegí el área.", true);
    if (f.actividad && f.actividad.required && !f.actividad.value) {
      return aviso("Elegí la actividad.", true);
    }
    // El nombre elegido queda como el de este teléfono: la próxima vez viene puesto.
    escribir(LS.nombre, f.integrante.value);
    guardarRegistro("horas", {
      fecha: f.fecha.value,
      integrante: f.integrante.value,
      horas,
      area: f.area.value,
      actividad: f.actividad ? f.actividad.value : "",
      observaciones: f.observaciones.value.trim(),
    });
    render("horas");
  };
}

function prepararCosechas() {
  const f = $("#form-cosechas");
  // Si el teléfono todavía no está activado, la vista muestra la tarjeta
  // del código y este formulario no existe.
  if (!f) return;
  const calculo = $("#calculo-cosecha");
  const renglones = $("#renglones-cosecha");
  const pizarra = $("#pizarra-cosecha");
  let proximo = 1;

  // Elegir el modo: queda guardado en el teléfono para la próxima vez.
  document.querySelectorAll("[data-modo-cosecha]").forEach((b) => {
    b.onclick = () => {
      modoCosecha = b.dataset.modoCosecha;
      escribir(LS.modoCosecha, modoCosecha);
      render("cosechas");
    };
  });

  enlazarBuscadores(f);

  // Los dos modos se leen igual de afuera: una lista de cultivo + kilos. En
  // pizarra se descartan los que quedaron vacíos, que son la mayoría.
  // De qué generación es (ver generacionEnCosecha): solo si el servicio lo
  // guarda y no hay duda; si no, queda sin asignar.
  const generacionDeLaCosecha = (cultivo) => (CFG?.cierres && cultivo
    ? generacionEnCosecha(cultivo, f.fecha.value || hoy(), leer(LS.generaciones, []) || [], cierresVigentes()) : "");

  // De qué bancal (15/11, ver lugaresDeCosecha). Cada desplegable recuerda
  // para qué cultivo y qué fecha se llenó: se rehace solo si cambian.
  const lugaresParaCosecha = (cultivo) => (CFG?.cosecha_lugar && cultivo
    ? lugaresDeCosecha(cultivo, f.fecha.value || hoy(), leer(LS.generaciones, []) || [], cierresVigentes()) : []);
  const llenarLugar = (sel, cultivo) => {
    if (!sel) return;
    const firma = `${cultivo}|${f.fecha.value}`;
    if (sel.dataset.firma === firma) return;
    sel.dataset.firma = firma;
    const lugares = lugaresParaCosecha(cultivo);
    sel.innerHTML = opcionesLugarCosecha(lugares, sel.value);
    sel.hidden = !lugares.length;
  };
  const lugarElegido = (sel, cultivo) => (sel && sel.value
    ? lugaresParaCosecha(cultivo).find((l) => l.clave === sel.value) || null : null);

  // Cantidad, formato y peso de un renglón (20/11): en kg, o en atados o
  // unidades con el peso de cada uno, y los kilos que dan.
  const medidaDe = (div, campo) => {
    const formato = div.querySelector(".formato-cosecha")?.value || "kg";
    const peso_g = formato === "kg" ? 0 : aNumero(div.querySelector(".peso-cosecha input")?.value) || 0;
    const cantidad = aNumero(campo?.value) || 0;
    return { cantidad, formato, peso_g, kg: kgDeCosecha(cantidad, formato, peso_g) };
  };
  const leerRenglones = () => {
    if (pizarra) {
      return [...pizarra.querySelectorAll("input[data-cultivo]")]
        .map((inp) => {
          const div = inp.parentElement;
          const sel = div.querySelector(".lugar-cosecha");
          return { cultivo: inp.dataset.cultivo, ...medidaDe(div, inp), lugar: lugarElegido(sel, inp.dataset.cultivo) };
        })
        .filter((r) => r.cantidad > 0);
    }
    return [...renglones.querySelectorAll(".renglon-cosecha")]
      .map((div) => {
        const i = div.dataset.renglon;
        const cultivo = f["cultivo_" + i]?.value || "";
        return { cultivo, ...medidaDe(div, f["kg_" + i]), lugar: lugarElegido(f["lugar_" + i], cultivo) };
      })
      .filter((r) => r.cultivo || r.cantidad);
  };
  // El peso se pide solo en atados o unidades. En la lista, al elegir el
  // cultivo vienen puestos el formato y el peso que se usaron la última vez,
  // salvo que en ese renglón ya se hayan tocado.
  const acomodarFormatos = () => {
    f.querySelectorAll(".formato-cosecha").forEach((sel) => {
      const peso = sel.parentElement.querySelector(".peso-cosecha");
      if (peso) peso.hidden = sel.value === "kg";
    });
    if (pizarra) return;
    renglones.querySelectorAll(".renglon-cosecha").forEach((div) => {
      const i = div.dataset.renglon;
      const cultivo = f["cultivo_" + i]?.value || "";
      if (!cultivo || div.dataset.cultivo === cultivo) return;
      div.dataset.cultivo = cultivo;
      if (div.dataset.formatoTocado) return;
      const u = ultimoFormatoCosecha(cultivo);
      const formato = u.formato || "kg";
      div.querySelector(".formato-cosecha").value = formato;
      div.querySelector(".peso-cosecha input").value = formato !== "kg" ? String(u.peso_g || "") : "";
      div.querySelector(".peso-cosecha").hidden = formato === "kg";
    });
  };
  const marcarTocado = (e) => {
    const div = e.target.closest(".renglon-cosecha");
    if (div && e.target.closest(".formato-cosecha, .peso-cosecha")) div.dataset.formatoTocado = "1";
  };
  f.addEventListener("input", marcarTocado);
  f.addEventListener("change", marcarTocado);
  // Llena los desplegables de los cultivos ya elegidos (en pizarra, los que
  // tienen kilos: así no se ven veinte desplegables vacíos).
  const llenarLugares = () => {
    if (!CFG?.cosecha_lugar) return;
    if (pizarra) {
      pizarra.querySelectorAll("input[data-cultivo]").forEach((inp) => {
        const sel = inp.parentElement.querySelector(".lugar-cosecha");
        if (aNumero(inp.value) > 0) llenarLugar(sel, inp.dataset.cultivo);
        else if (sel) sel.hidden = true;
      });
      return;
    }
    renglones.querySelectorAll(".renglon-cosecha").forEach((div) => {
      const i = div.dataset.renglon;
      llenarLugar(f["lugar_" + i], f["cultivo_" + i]?.value || "");
    });
  };
  // La generación: la del lugar si ahí hay una sola; si se eligió un lugar
  // con dos, sin asignar; sin lugar, la regla de siempre.
  const generacionDe = (r) => (r.lugar
    ? (CFG?.cierres && r.lugar.generaciones.length === 1 ? r.lugar.generaciones[0] : "")
    : generacionDeLaCosecha(r.cultivo));

  const actualizar = () => {
    acomodarFormatos();
    llenarLugares();
    const cargados = leerRenglones().filter((r) => r.cultivo && r.cantidad > 0);
    if (!cargados.length) {
      calculo.innerHTML = pizarra
        ? "Escribí los kilos, o los atados o unidades, en los cultivos que cosechaste. Los vacíos no se guardan."
        : "Cargá el cultivo y los kilos, o los atados o unidades. Con el + sumás más cultivos.";
      return;
    }
    const total = cargados.reduce((a, r) => a + r.kg, 0);
    const detalle = cargados.map((r) => {
      const plan = enPlan(r.cultivo);
      // Si ese cultivo tiene una sola generación en el campo, la cosecha
      // queda a su nombre: se muestra para que se vea a dónde va.
      const gen = generacionDe(r);
      const aQuien = (r.lugar ? ` · ${r.lugar.sector} ${tramosDeBancales(r.lugar.bancales)}` : "") + (gen ? ` → G${gen}` : "");
      if (r.formato !== "kg" && !r.peso_g) {
        return `${esc(r.cultivo)} ${esc(cantidadCosechaTexto(r.cantidad, r.formato, 0))}: <b>falta el peso de cada uno</b>`;
      }
      const como = r.formato !== "kg" ? `${esc(cantidadCosechaTexto(r.cantidad, r.formato, r.peso_g))} = ` : "";
      if (!plan?.cosecha_esperada_kg) return `${esc(r.cultivo)} ${como}${num(r.kg, 1)} kg${aQuien}`;
      return `${esc(r.cultivo)} ${como}${num(r.kg, 1)} kg${aQuien} (${num((r.kg / plan.cosecha_esperada_kg) * 100, 1)}% de lo esperado)`;
    }).join(" · ");
    calculo.innerHTML = `<b>${num(total, 1)} kg</b> en ${cargados.length} cultivo(s)
      <div class="nota" style="margin-top:4px">${detalle}</div>`;
  };

  f.addEventListener("input", actualizar);
  f.addEventListener("change", actualizar);
  actualizar();
  // La foto de la pizarra (pizarra-foto.js): sus fotos y, si se pidió,
  // pasar lo leído a los casilleros.
  prepararFotoPizarra();

  // En pizarra no hay renglones que agregar ni quitar: la lista es fija y los
  // vacíos simplemente no se guardan. Enter pasa al casillero siguiente.
  if (pizarra) {
    const campos = [...pizarra.querySelectorAll("input[data-cultivo]")];
    campos.forEach((campo, i) => {
      campo.onkeydown = (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        (campos[i + 1] || campo).focus();
      };
    });
    engancharSubmit();
    return;
  }

  const engancharQuitar = () => {
    renglones.querySelectorAll("[data-quitar-renglon]").forEach((b) => {
      b.onclick = () => {
        b.closest(".renglon-cosecha").remove();
        actualizar();
      };
    });
  };
  engancharQuitar();

  const sumarRenglon = () => {
    renglones.insertAdjacentHTML("beforeend", renglonCosecha(proximo++));
    enlazarBuscadores(f);          // enciende solo el buscador nuevo
    engancharQuitar();
    engancharEnter();
    actualizar();
    renglones.lastElementChild.querySelector(".buscador-texto").focus();
  };
  $("#btn-mas-cultivo").onclick = sumarRenglon;

  // Enter en los kilos abre el renglón siguiente. Pasar una pizarra de veinte
  // cultivos es teclear, no apuntar: sin esto hay que bajar la mano al + entre
  // cada uno. El submit del formulario queda para el botón Guardar.
  function engancharEnter() {
    renglones.querySelectorAll("input[name^=kg_]").forEach((campo) => {
      if (campo.dataset.enter) return;
      campo.dataset.enter = "1";
      campo.onkeydown = (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const ultimo = campo.closest(".renglon-cosecha") === renglones.lastElementChild;
        if (ultimo) sumarRenglon();
        else renglones.lastElementChild.querySelector(".buscador-texto").focus();
      };
    });
  }
  engancharEnter();

  engancharSubmit();

  function engancharSubmit() {
  f.onsubmit = (e) => {
    e.preventDefault();
    const cargados = leerRenglones();
    if (!cargados.length) {
      return aviso(pizarra
        ? "Escribí los kilos de al menos un cultivo."
        : "Cargá al menos un cultivo con sus kilos.", true);
    }

    const incompleto = cargados.find((r) => !r.cultivo || !(r.cantidad > 0));
    if (incompleto) {
      return aviso(incompleto.cultivo
        ? `Falta la cantidad de ${incompleto.cultivo}.`
        : "Hay un renglón sin cultivo elegido.", true);
    }
    const sinPeso = cargados.find((r) => r.formato !== "kg" && !(r.peso_g > 0));
    if (sinPeso) {
      return aviso(`Falta cuánto pesa cada ${sinPeso.formato === "atado" ? "atado" : "unidad"} de ${sinPeso.cultivo}.`, true);
    }
    // Un mismo cultivo dos veces del mismo lugar y en el mismo formato sería
    // confuso al analizar: se suma. De dos bancales distintos, o en kilos y
    // en atados, son dos filas (15/11, 20/11).
    const juntos = new Map();
    cargados.forEach((r) => {
      const k = `${r.cultivo}|${r.lugar ? r.lugar.clave : ""}|${r.formato}|${r.peso_g}`;
      const x = juntos.get(k) || { ...r, kg: 0, cantidad: 0 };
      x.kg += r.kg;
      x.cantidad += r.cantidad;
      juntos.set(k, x);
    });

    if (f.operador.value && !leer(LS.nombre, "")) escribir(LS.nombre, f.operador.value);
    // Una fila por cultivo y lugar, todas con la misma fecha y la misma persona.
    juntos.forEach((r) => {
      guardarRegistro("cosechas", {
        fecha: f.fecha.value,
        cultivo: r.cultivo,
        kg: Math.round(r.kg * 100) / 100,
        operador: f.operador.value,
        generacion: generacionDe(r),
        // Cómo se contó (20/11). Un servicio sin esas columnas las ignora y
        // guarda igual los kilos totales.
        ...(r.formato !== "kg" ? { formato: r.formato, cantidad: r.cantidad,
                                   peso_unidad: Math.round(r.peso_g) / 1000 } : {}),
        ...(CFG?.cosecha_lugar ? { sector: r.lugar ? r.lugar.sector : "", bancales: r.lugar ? r.lugar.bancales.join(", ") : "" } : {}),
      }, `Cosecha guardada: ${juntos.size} renglón(es) ✓`);
      recordarFormatoCosecha(r.cultivo, r.formato, r.peso_g);
    });
    render("inicio");
  };
  }
}

function prepararAjustes() {
  const esScript = (u) => !u || u.startsWith("https://script.google.com/");

  // Borra la copia guardada y vuelve a pedir todo a la red. Los registros que
  // esperan enviarse NO se tocan: viven aparte y se sincronizan igual.
  // Apariencia: se aplica en el momento y queda guardada en este teléfono.
  document.querySelectorAll("#aj-tema [data-tema]").forEach((b) => {
    b.onclick = () => {
      escribir(LS.tema, b.dataset.tema);
      aplicarTema(b.dataset.tema);
      document.querySelectorAll("#aj-tema [data-tema]").forEach((x) => x.classList.toggle("activa", x === b));
    };
  });

  $("#btn-actualizar-app").onclick = async () => {
    aviso("Buscando actualización…");
    try {
      for (const k of await caches.keys()) await caches.delete(k);
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) await r.update();
    } catch (_) { /* sin service worker igual conviene recargar */ }
    location.reload();
  };

  $("#btn-guardar-ajustes").onclick = () => {
    const nuevaChacra = $("#aj-chacra").value;
    if (nuevaChacra && nuevaChacra !== chacraCodigo()) {
      if (!confirmarCambioDeChacra(nuevaChacra)) return;
      cambiarChacra(nuevaChacra);
      CFG = null;
      escribir(LS.config, null);
      configConfirmada = false;
      escribir(LS.configLeida, false);
      escribir(LS.tareas, []);
      resumen = null;
      escribir(LS.resumen, null);
    }
    escribir(LS.nombre, $("#aj-nombre").value);
    const url = $("#aj-url").value.trim();
    if (!esScript(url)) {
      return aviso("La dirección debe ser de Apps Script (script.google.com).", true);
    }
    escribir(LS.scriptUrl, url);
    refrescarEstado();
    aviso("Ajustes guardados ✓");
    sincronizar();
  };

  const desvincular = $("#btn-desvincular");
  if (desvincular) {
    desvincular.onclick = () => {
      if (!confirm("¿Desvincular este teléfono? Vas a necesitar un código nuevo para volver a activarlo.")) return;
      escribir(LS.credencial, "");
      aviso("Teléfono desvinculado. Pedí un código para activarlo de nuevo.");
      render("inicio");
    };
  }

  $("#btn-probar").onclick = async () => {
    const partes = [];
    try {
      const d = await (await fetch(urlServicio())).json();
      partes.push(d.ok ? "siembras y tareas ✓" : "siembras y tareas ✗");
    } catch { partes.push("siembras y tareas ✗"); }

    const hayFalla = partes.some((p) => p.includes("✗"));
    aviso(partes.join(" · "), hayFalla);
    sincronizar();
  };
}
