// js/busqueda.js      — AMA Producción
//
// Buscar en los registros de cada sección por fechas y por texto (22/12,
// pedido de Martín: «cosecha entre una fecha y otra… de modo de no tener que
// ir a la planilla»). Vale para Siembras, Trasplantes, Cosechas, Horas y Stock.
//
// - Se busca en la temporada guardada en el teléfono (copia.js) más lo que
//   está en la cola sin enviar. No le pide nada nuevo al servicio.
// - Los totales se suman sobre TODO lo encontrado, no sobre lo que se muestra.
// - Un resultado que puede estar incompleto lo dice (avisosDeBusqueda).
// - Los campos van FUERA de la parte «historial» (render.js): al llegar datos
//   cambian los resultados y lo que se está buscando queda como estaba.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos.

const BUSQUEDA_DE_A = 40;
const busquedas = {};      // tipo → { texto, desde, hasta, cuantos }
const busquedaDe = (tipo) => busquedas[tipo]
  || (busquedas[tipo] = { texto: "", desde: "", hasta: "", cuantos: BUSQUEDA_DE_A });

// Una sola fecha es ese día; al revés, se dan vuelta. Mientras se escribe el
// año el navegador manda «0002-12-03»: eso todavía no es una fecha.
function rangoDe({ desde = "", hasta = "" } = {}) {
  const buena = (f) => (/^2\d{3}-\d{2}-\d{2}$/.test(f || "") ? f : "");
  const a = buena(desde) || buena(hasta), b = buena(hasta) || buena(desde);
  if (!a) return null;
  return a <= b ? { desde: a, hasta: b } : { desde: b, hasta: a };
}
const estaBuscando = (tipo) => !!(busquedaDe(tipo).texto.trim() || rangoDe(busquedaDe(tipo)));

// La fecha de una fila; "" si no se entiende. Escrita a mano en la planilla
// puede venir «03/12/2026», que JavaScript leería como 12 de marzo.
function fechaDeFila(f) {
  const m = String(f.Fecha || "").trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  if (m) return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return aFechaISO(f.Fecha);
}

// Lo de este teléfono que la planilla todavía no devolvió, como filas de la
// hoja y con el registro en `_local`: lo que está en la cola, y lo enviado
// después de la última bajada. Lo borrado enseguida no vuelve a aparecer.
// Las horas de Tica vuelven con otro id y no se pueden reconocer: de esas,
// solo lo que falta enviar (lo recién enviado lo cuenta avisosDeBusqueda).
function recienEnviadosDe(tipo) {
  const desde = hayCopia(tipo) ? (COPIA[tipo].bajada || 0) : Date.now() - 10 * 60 * 1000;
  return enviados.filter((r) => r.tipo === tipo && Date.parse(r.enviado_en || "") > desde);
}
function filasLocales(tipo) {
  const enPlanilla = new Set(filasDe(tipo).map((f) => String(f.Id)));
  const borrados = new Set(pendientes.concat(enviados)
    .filter((r) => r.tipo === "registro_borrar").map((r) => String(r.datos.id)));
  const enviadosYa = tipo === "horas" && horasVanAparte() ? [] : recienEnviadosDe(tipo);
  return pendientes.filter((r) => r.tipo === tipo).concat(enviadosYa)
    .filter((r) => !enPlanilla.has(String(r.id)) && !borrados.has(String(r.id)))
    .map((r) => {
      const f = { Id: r.id, _local: r };
      Object.entries(DE_LA_HOJA[tipo]).forEach(([k, c]) => { f[c] = r.datos[k] ?? ""; });
      return f;
    });
}

// Lo que cumple con todo lo pedido, lo más nuevo arriba. Todas las palabras
// tienen que estar en la fila (sin tildes ni mayúsculas); una fecha se puede
// escribir también como se ve («03/12»). Un id repetido cuenta una vez, igual
// que en el tablero (01/10: hubo cosechas duplicadas); en Horas no, porque el
// id de Tica es la hora de carga y dos personas pueden compartirla.
function filasBuscadas(tipo, busqueda) {
  const b = typeof busqueda === "string" ? { texto: busqueda } : (busqueda || {});
  const palabras = textoPlano(b.texto).split(/\s+/).filter(Boolean);
  const rango = rangoDe(b);
  if (!palabras.length && !rango) return [];
  const vistos = new Set();
  return filasLocales(tipo).concat(filasDe(tipo)).map((f) => [f, fechaDeFila(f)])
    .filter(([f, fecha]) => {
      if (rango && !(fecha && fecha >= rango.desde && fecha <= rango.hasta)) return false;
      if (palabras.length) {
        const { _local, ...datos } = f;
        const todo = textoPlano(Object.values(datos).join(" ") + " " + fechaCorta(fecha));
        if (!palabras.every((p) => todo.includes(p))) return false;
      }
      if (tipo === "horas" || !f.Id) return true;
      if (vistos.has(String(f.Id))) return false;
      vistos.add(String(f.Id));
      return true;
    })
    .sort((x, y) => y[1].localeCompare(x[1]))
    .map(([f]) => f);
}

// ---- El resumen: cuánto suma lo encontrado ----
const NOMBRE_REGISTRO = {
  siembras: ["siembra", "siembras"], trasplantes: ["trasplante", "trasplantes"],
  cosechas: ["cosecha", "cosechas"], horas: ["registro de horas", "registros de horas"],
  stock: ["relevamiento", "relevamientos"],
};
// { registros, total, sinCantidad, grupos: [{ nombre, total, veces }] }, de
// mayor a menor. El stock no se suma: cada registro es una foto, y sumar lo
// relevado el lunes y el jueves contaría dos veces la misma verdura.
function resumenDeFilas(tipo, filas) {
  const columna = { siembras: "Plantines", trasplantes: "Plantines", cosechas: "Kg", horas: "Horas" }[tipo];
  const res = { registros: filas.length, total: 0, sinCantidad: 0, grupos: [] };
  if (!columna) return res;
  const grupos = new Map();
  filas.forEach((f) => {
    const n = aNumero(f[columna]) || 0;
    // Una siembra directa no lleva plantines: no es un dato que falte.
    if (!n && !(tipo === "siembras" && !EN_BANDEJA.has(f.Tipo))) res.sinCantidad++;
    const nombre = String((tipo === "horas" ? f.Integrante : f.Cultivo) || "Sin nombre").trim();
    const clave = tipo === "horas" ? textoPlano(nombre) : claveArea(nombre);
    if (!grupos.has(clave)) grupos.set(clave, { nombre, total: 0, veces: 0 });
    const g = grupos.get(clave);
    g.total += n; g.veces++; res.total += n;
  });
  res.grupos = [...grupos.values()]
    .sort((a, b) => b.total - a.total || b.veces - a.veces || a.nombre.localeCompare(b.nombre, "es"));
  return res;
}

const cantidadBuscada = (tipo, n) => (tipo === "cosechas" ? `${num(n, 1)} kg`
  : tipo === "horas" ? `${num(n, 1)} h` : `${num(n)} plantines`);
const rangoEnPalabras = (r) => (!r ? "En la temporada"
  : r.desde === r.hasta ? `El ${fechaCorta(r.desde)}` : `Del ${fechaCorta(r.desde)} al ${fechaCorta(r.hasta)}`);

function resumenBusquedaHTML(tipo, filas, rango) {
  const r = resumenDeFilas(tipo, filas);
  const [uno, varios] = NOMBRE_REGISTRO[tipo];
  const cuantos = `${num(r.registros)} ${r.registros === 1 ? uno : varios}`;
  const grupos = r.grupos.map((g) => `<div><span>${esc(g.nombre)}${
    tipo !== "horas" && g.veces > 1 ? ` <small>×${g.veces}</small>` : ""}</span><b>${
    g.total ? cantidadBuscada(tipo, g.total) : tipo === "siembras" ? "directa" : "—"}</b></div>`).join("");
  const sinEnviar = filas.filter((f) => f._local && !f._local.enviado_en).length;
  const notas = [
    r.sinCantidad ? `${r.sinCantidad} sin cantidad anotada: no ${r.sinCantidad === 1 ? "suma" : "suman"} en el total.` : "",
    tipo === "stock" ? "Cada relevamiento es una foto de ese día: por eso no se suman." : "",
    sinEnviar ? `Incluye ${sinEnviar} de este teléfono sin enviar todavía.` : "",
  ].filter(Boolean);
  return `<div class="busqueda-resumen">
    <p>${rangoEnPalabras(rango)}: <b>${cuantos}${r.total ? ` · ${cantidadBuscada(tipo, r.total)}` : ""}</b></p>
    ${grupos ? `<div class="busqueda-grupos">${grupos}</div>` : ""}
    ${notas.map((n) => `<p class="nota">${n}</p>`).join("")}
  </div>`;
}

// Todo lo que puede hacer que falte algo. Nunca un resultado incompleto como
// si fuera completo.
function avisosDeBusqueda(tipo, rango) {
  const avisos = [];
  if (!hayCopia(tipo)) {
    avisos.push(`Este teléfono todavía no bajó la temporada: se buscó solo en los últimos ${
      filasDe(tipo).length} registros. <b>Puede faltar.</b> Se completa solo cuando haya señal.`);
  } else if (!navigator.onLine || !COPIA[tipo].revisada) {
    const d = new Date(COPIA[tipo].bajada || 0);
    avisos.push(`${navigator.onLine ? "Todavía no se pudo consultar la planilla" : "Sin señal"}: se buscó en lo que
      este teléfono bajó el ${fechaCorta(isoDe(d))} a las ${String(d.getHours()).padStart(2, "0")}:${
      String(d.getMinutes()).padStart(2, "0")}. Lo que otros cargaron después no está.`);
  }
  if (rango) {
    const d0 = inicioDeTemporada(), inicio = isoDe(d0);
    const fin = isoDe(new Date(d0.getFullYear() + 1, 5, 30));
    if (rango.desde < inicio || rango.hasta > fin) {
      avisos.push(`La app guarda solo esta temporada (del ${fechaCorta(inicio)} al ${fechaCorta(fin)}).
        Lo de otras fechas está en la planilla.`);
    }
    const sinFecha = filasDe(tipo).filter((f) => !fechaDeFila(f)).length;
    if (sinFecha) avisos.push(`${sinFecha} ${sinFecha === 1 ? "registro tiene" : "registros tienen"} una fecha
      que no se entiende y no ${sinFecha === 1 ? "entra" : "entran"} en la búsqueda.`);
  }
  if (tipo === "horas" && horasVanAparte()) {
    const n = recienEnviadosDe(tipo).length;
    if (n) avisos.push(`Falta que vuelvan de la planilla ${n} registro(s) de horas recién enviados: no están sumados.`);
  }
  return avisos;
}

function encontradosHTML(tipo) {
  const b = busquedaDe(tipo), rango = rangoDe(b);
  const hallados = filasBuscadas(tipo, b);
  const avisos = avisosDeBusqueda(tipo, rango).map((a) => `<p class="aviso-rango nota">${a}</p>`).join("");
  if (!hallados.length) {
    const texto = b.texto.trim();
    return `${avisos}<p class="nota busqueda-nada">${rangoEnPalabras(rango)} no hay ${NOMBRE_REGISTRO[tipo][1]}${
      texto ? ` con «${esc(texto)}»` : ""}.</p>`;
  }
  const quedan = hallados.length - b.cuantos;
  return avisos + resumenBusquedaHTML(tipo, hallados, rango)
    + hallados.slice(0, b.cuantos).map((f) => (f._local ? filaRegistro(f._local) : filaEquipo(tipo, f))).join("")
    + (quedan > 0 ? `<button type="button" class="secundario" data-mas-encontrados="${tipo}">
        Mostrar ${Math.min(quedan, BUSQUEDA_DE_A)} más (faltan ${quedan})</button>` : "");
}

// ---- Los campos ----
function camposBusqueda(tipo) {
  const b = busquedaDe(tipo);
  const ejemplo = tipo === "horas" ? "persona, área, actividad…" : "cultivo, persona, sector…";
  return `<div class="busqueda" data-busqueda="${tipo}">
    <div class="fila">
      <div><label for="busca-desde">Desde</label>
        <input type="date" id="busca-desde" data-busca="desde" value="${esc(b.desde)}"></div>
      <div><label for="busca-hasta">Hasta</label>
        <input type="date" id="busca-hasta" data-busca="hasta" value="${esc(b.hasta)}"></div>
    </div>
    <div class="busqueda-atajos">
      <button type="button" class="secundario chico" data-busca-atajo="hoy">Hoy</button>
      <button type="button" class="secundario chico" data-busca-atajo="semana">Esta semana</button>
      <button type="button" class="secundario chico" data-busca-atajo="mes">Este mes</button>
      <button type="button" class="secundario chico" data-busca-atajo="limpiar"${
        estaBuscando(tipo) ? "" : " hidden"}>Limpiar</button>
    </div>
    <input type="search" class="buscar-registros" data-busca="texto" value="${esc(b.texto)}"
      placeholder="Buscar: ${ejemplo}" aria-label="Buscar por texto" autocomplete="off">
    <p class="nota">Con una sola fecha se busca ese día.</p>
  </div>`;
}

// El botón de arriba de cada sección: la lista está al final de la pantalla.
const botonIrABuscar = (tipo) => `<button type="button" class="ir-a-buscar" data-ir-a-buscar="${tipo}">
  &#128269; Buscar registros por fecha</button>`;

function atajoDeFechas(cual, dia = hoy()) {
  if (cual === "hoy") return { desde: dia, hasta: dia };
  if (cual === "semana") return { desde: lunesDe(dia), hasta: dia };
  if (cual === "mes") return { desde: dia.slice(0, 8) + "01", hasta: dia };
  return { desde: "", hasta: "" };
}

// Cambian los resultados y nada más: los campos no se tocan mientras se
// escribe. Es la persona quien lo pide, así que la parte se reemplaza aunque
// tenga el foco adentro (el botón «Mostrar más»).
function mostrarBusqueda(tipo) {
  const viva = document.querySelector('#vista [data-parte="historial"]');
  if (!viva) return;
  viva.innerHTML = historialAdentro(tipo);
  htmlDePartes.set("historial", viva.outerHTML);
  partesTocadas.delete("historial");
  const limpiar = document.querySelector('[data-busca-atajo="limpiar"]');
  if (limpiar) limpiar.hidden = !estaBuscando(tipo);
  prepararCorrecciones();
}

function prepararBusqueda() {
  const caja = document.querySelector("#vista [data-busqueda]");
  if (!caja) return;
  const tipo = caja.dataset.busqueda, b = busquedaDe(tipo);
  const campos = [...caja.querySelectorAll("[data-busca]")];
  const cambio = () => { b.cuantos = BUSQUEDA_DE_A; mostrarBusqueda(tipo); };
  campos.forEach((c) => {
    c.oninput = () => { b[c.dataset.busca] = c.value; cambio(); };
  });
  caja.querySelectorAll("[data-busca-atajo]").forEach((boton) => {
    boton.onclick = () => {
      Object.assign(b, atajoDeFechas(boton.dataset.buscaAtajo));
      if (boton.dataset.buscaAtajo === "limpiar") b.texto = "";
      campos.forEach((c) => { c.value = b[c.dataset.busca]; });
      cambio();
    };
  });
  document.querySelectorAll("[data-mas-encontrados]").forEach((boton) => {
    boton.onclick = () => { b.cuantos += BUSQUEDA_DE_A; mostrarBusqueda(tipo); };
  });
  document.querySelectorAll("[data-ir-a-buscar]").forEach((boton) => {
    boton.onclick = () => document.getElementById("historial-" + tipo)?.scrollIntoView({ block: "start" });
  });
}
