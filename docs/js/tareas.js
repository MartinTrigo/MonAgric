// js/tareas.js        — AMA Producción
//
// Tareas: lista, por área, marcar hecha, reabrir y corregir.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos. Se partió app.js el 30/09/2026 sin cambiar código.

// ---- Tareas ----
// Se juntan las que ya están en la planilla con las que se cargaron en este
// teléfono y todavía no viajaron, y se aplican las marcas de "hecha" que están
// esperando. Así la lista se ve al día aunque no haya señal.
function tareasParaMostrar() {
  const deLaPlanilla = leer(LS.tareas, []);
  const nuevasLocales = pendientes.filter((r) => r.tipo === "tareas")
    .map((r) => ({ ...r.datos, id: r.id, sinEnviar: true }));
  // La cola se recorre en orden: si alguien marcó, se arrepintió y volvió a
  // marcar, vale lo último que hizo.
  // Se guarda también el día en que se marcó, no solo que está hecha: es lo que
  // la ordena en "Hechas hace poco". Sin eso, una tarea recién marcada acá se
  // iba al fondo hasta que viajaba a la planilla.
  const estadoLocal = {};
  pendientes.forEach((r) => {
    if (r.tipo === "tareas_hecha") {
      estadoLocal[r.datos.tarea_id] = {
        ...estadoLocal[r.datos.tarea_id], hecha: true,
        hecha_el: r.datos.hecha_el || hoy(),
        hecha_por: r.datos.hecha_por || "",
      };
    } else if (r.tipo === "tareas_reabrir") {
      estadoLocal[r.datos.tarea_id] = { ...estadoLocal[r.datos.tarea_id], hecha: false, hecha_el: "", hecha_por: "" };
    } else if (r.tipo === "tareas_editar") {
      const { tarea_id, ...cambios } = r.datos;
      estadoLocal[tarea_id] = { ...estadoLocal[tarea_id], ...cambios, proyecto: cambios.area };
    }
  });

  const todas = [...nuevasLocales, ...deLaPlanilla]
    .filter((t, i, arr) => arr.findIndex((o) => o.id === t.id) === i)
    .map((t) => (estadoLocal[t.id] ? { ...t, ...estadoLocal[t.id] } : t));

  const peso = { Alta: 0, Media: 1, Baja: 2 };
  return todas.sort((a, b) =>
    (a.fecha || "").localeCompare(b.fecha || "") ||
    (peso[a.importancia] ?? 1) - (peso[b.importancia] ?? 1));
}

// Una tarjeta por área: cómo viene de tareas y cuántas horas se le
// dedicaron. Es la respuesta a "¿cuánto nos llevó la plantinera?".
function tarjetasDeAreas(tareas) {
  const horas = horasPorArea();
  // El área de una tarea puede venir con otra escritura que la de la lista, así
  // que se compara igual que en todos lados: sin tildes ni mayúsculas.
  const areaDe = (t) => t.area || t.proyecto || "";
  const sinArea = tareas.filter((t) => !areaDe(t) && !t.hecha).length;

  return areas().map((a) => {
    const suyas = tareas.filter((t) => claveArea(areaDe(t)) === claveArea(a.nombre));
    const pend = suyas.filter((t) => !t.hecha && t.estado !== "En curso").length;
    const curso = suyas.filter((t) => !t.hecha && t.estado === "En curso").length;
    const listas = suyas.filter((t) => t.hecha).length;
    const hs = horas[a.nombre] || 0;
    const pausada = (a.estado || "activo") !== "activo";

    // Un área fija sin nada cargado no aporta nada a la vista: se muestra solo
    // si tiene tareas u horas. Las seis están siempre para elegir igual.
    if (!suyas.length && !hs && esAreaFija(a.nombre)) return "";

    return `<div class="tarjeta proyecto${pausada ? " pausado" : ""}">
      <h2>${esc(a.nombre)} <small>${esAreaFija(a.nombre) ? "" : "propia"}${
        pausada ? " · " + esc(a.estado) : ""}</small></h2>
      <div class="cifras">
        ${cifraClara(pend, "pendientes")}
        ${cifraClara(curso, "en curso")}
        ${cifraClara(listas, "hechas")}
      </div>
      <p class="nota" style="margin-top:8px">
        ${hs ? `<b>${num(hs, 1)} horas</b> cargadas` : "Sin horas cargadas todavía"}
      </p>
      ${suyas.filter((t) => !t.hecha).slice(0, 4).map(filaTarea).join("")}
    </div>`;
  }).join("") + (sinArea ? `<div class="tarjeta">
    <h2>Sin área <small>${sinArea}</small></h2>
    ${tareas.filter((t) => !areaDe(t) && !t.hecha).map(filaTarea).join("")}
  </div>` : "");
}

// El total de la temporada lo suma el servidor leyendo la planilla entera: acá
// solo se le agregan las horas que todavía están en la cola sin viajar.
function horasPorArea() {
  const total = Object.assign({}, resumen?.horas_por_area || resumen?.horas_por_proyecto || {});
  pendientes.filter((r) => r.tipo === "horas").forEach((r) => {
    const p = r.datos.area || r.datos.proyecto || "Sin área";
    total[p] = (total[p] || 0) + (Number(r.datos.horas) || 0);
  });
  return total;
}

/* ---- Corregir una tarea ya anotada (26/12, sugerencia de Martín) ----
   Lo que todavía no salió del teléfono se arregla en la cola. Lo que ya está en
   la planilla viaja como `tareas_editar`, y solo si el servicio lo sabe hacer
   (cfg.tareas_editar): contra uno anterior quedaría en la cola para siempre. */
let tareaEditando = "";
const tareaEnCola = (id) => pendientes.some((r) => r.tipo === "tareas" && r.id === id);
const sePuedeCorregirTarea = (t) => !!CFG?.tareas_editar || (tareaEnCola(t.id) && !sincronizando);

function formularioTarea(t) {
  const conVacia = (nombre, vacia) => `<option value="">${vacia}</option>${
    [...new Set([...integrantes(), nombre].filter(Boolean))]
      .map((n) => `<option${n === nombre ? " selected" : ""}>${esc(n)}</option>`).join("")}`;
  const area = t.area || t.proyecto || "";
  // Un área que ya no está en la lista (pausada, renombrada) no se pierde.
  const areaSuelta = area && !areasActivas().some((a) => claveArea(a.nombre) === claveArea(area));
  return `<form class="editar-gen" data-form-tarea="${esc(t.id)}">
    <label>¿Qué hay que hacer?</label>
    <input type="text" name="tarea" maxlength="140" autocomplete="off" value="${esc(t.tarea)}" required>
    <div class="fila">
      <div><label>Área</label><select name="area">${opcionesArea(area)}${
        areaSuelta ? `<option selected>${esc(area)}</option>` : ""}</select></div>
      <div><label>¿Para cuándo?</label>
        <input type="date" name="fecha" value="${esc(String(t.fecha || "").slice(0, 10))}" required></div>
    </div>
    <div class="fila">
      <div><label>Importancia</label><select name="importancia">${importancias().map((i) =>
        `<option${i === (t.importancia || "Media") ? " selected" : ""}>${esc(i)}</option>`).join("")}</select></div>
      <div><label>Personas</label>
        <input type="number" name="personas" value="${Number(t.personas) || 1}" min="1" max="30" inputmode="numeric"></div>
    </div>
    <div class="fila">
      <div><label>Quién la anotó</label><select name="creada_por">${conVacia(t.creada_por, "—")}</select></div>
      <div><label>Quién la toma</label><select name="asignada">${conVacia(t.asignada, "Cualquiera")}</select></div>
    </div>
    ${t.hecha ? `<div class="fila">
      <div><label>Hecha el</label>
        <input type="date" name="hecha_el" value="${esc(String(t.hecha_el || "").slice(0, 10))}" required></div>
      <div><label>Hecha por</label><select name="hecha_por">${conVacia(t.hecha_por, "—")}</select></div>
    </div>` : ""}
    <div class="editar-gen-botones">
      <button class="principal">Guardar corrección</button>
      <button type="button" class="secundario" data-cancelar-tarea>Cancelar</button>
    </div>
  </form>`;
}

function guardarTareaCorregida(id, cambios) {
  // Sin salir todavía: se arregla en la cola y viaja ya bien. Si justo se está
  // enviando, la copia en viaje es la de antes, así que va como corrección.
  if (tareaEnCola(id) && !sincronizando) {
    const { hecha_el, hecha_por, ...propios } = cambios;
    pendientes = pendientes.map((r) => {
      if (r.tipo === "tareas" && r.id === id) return { ...r, datos: { ...r.datos, ...propios } };
      if (r.tipo === "tareas_hecha" && r.datos.tarea_id === id && hecha_el) {
        return { ...r, datos: { ...r.datos, hecha_el, hecha_por } };
      }
      return r;
    });
    guardarCola();
    refrescarEstado();
    aviso("Corrección guardada ✓");
    return true;
  }
  if (!CFG?.tareas_editar) {
    aviso("Esa tarea se está enviando. Probá de nuevo en un momento.", true);
    return false;
  }
  // En la copia del teléfono al instante; la planilla la confirma al volver.
  escribir(LS.tareas, leer(LS.tareas, []).map((t) => (t.id === id
    ? { ...t, ...cambios, proyecto: cambios.area } : t)));
  guardarRegistro("tareas_editar", { tarea_id: id, ...cambios }, "Corrección guardada ✓");
  return true;
}

function filaTarea(t) {
  const vencida = !t.hecha && t.fecha && t.fecha < hoy();
  const cuando = t.fecha === hoy() ? "hoy" : fechaCorta(t.fecha);
  const meta = [
    `<span class="punto-imp imp-${esc(t.importancia || "Media")}"></span>${esc(t.importancia || "Media")}`,
    // En una tarea hecha, "para cuándo" ya no dice nada: lo que importa es
    // cuándo se hizo, que además es lo que la ordena en la lista de abajo.
    t.hecha ? "" : (vencida ? `atrasada desde el ${cuando}` : `para ${cuando}`),
    esc(t.area || t.proyecto || ""),
    (t.estado === "En curso" ? "<b>en curso</b>" : ""),
    (t.asignada ? `la toma ${esc(t.asignada)}` : ""),
    (t.personas > 1 ? `${t.personas} personas` : ""),
    (t.hecha
      ? "hecha" + (t.hecha_el
          ? (t.hecha_el === hoy() ? " hoy" : ` el ${fechaCorta(t.hecha_el)}`) : "")
        + (t.hecha_por ? ` por ${esc(t.hecha_por)}` : "")
      : ""),
    (t.sinEnviar ? "sin enviar" : ""),
  ].filter(Boolean).join(" · ");

  return `<div class="tarea${t.hecha ? " lista" : ""}${vencida ? " vencida" : ""}">
    <button class="tarea-check${t.hecha ? " hecha" : ""}" data-tarea="${esc(t.id)}"
            data-hecha="${t.hecha ? "1" : ""}"
            aria-label="${t.hecha ? "Volver a pendiente" : "Marcar como hecha"}"
            title="${t.hecha ? "Tocá para volverla a pendiente" : "Marcar como hecha"}"
            >${t.hecha ? "&#10003;" : ""}</button>
    <div class="tarea-texto">
      <div class="titulo">${esc(t.tarea)}</div>
      <div class="tarea-meta">${meta}</div>
    </div>
    ${sePuedeCorregirTarea(t) ? `<button type="button" class="quitar editar" data-corregir-tarea="${esc(t.id)}"
      aria-label="Corregir" title="Corregir">&#9998;</button>` : ""}
  </div>${tareaEditando === t.id ? formularioTarea(t) : ""}`;
}

function prepararTareas() {
  const f = $("#form-tareas");
  // Si el teléfono todavía no está activado, la vista muestra la tarjeta
  // del código y este formulario no existe.
  if (!f) return;
  f.onsubmit = (e) => {
    e.preventDefault();
    const texto = f.tarea.value.trim();
    if (!texto) return aviso("Escribí qué hay que hacer.", true);
    escribir(LS.nombre, f.creada_por.value);
    guardarRegistro("tareas", {
      tarea: texto,
      area: f.area.value,
      fecha: f.fecha.value,
      importancia: f.querySelector("input[name=importancia]:checked").value,
      personas: parseInt(f.personas.value, 10) || 1,
      creada_por: f.creada_por.value,
      asignada: f.asignada.value,
      estado: "Pendiente",
      hecha: false,
    });
    render("tareas");
  };

  document.querySelectorAll("[data-corregir-tarea]").forEach((b) => {
    b.onclick = () => {
      tareaEditando = tareaEditando === b.dataset.corregirTarea ? "" : b.dataset.corregirTarea;
      render("tareas", true);
    };
  });
  document.querySelectorAll("[data-cancelar-tarea]").forEach((b) => {
    b.onclick = () => { tareaEditando = ""; render("tareas", true); };
  });
  document.querySelectorAll("[data-form-tarea]").forEach((form) => {
    form.onsubmit = (e) => {
      e.preventDefault();
      const v = (n) => (form.elements[n] ? form.elements[n].value.trim() : "");
      if (!v("tarea")) return aviso("Escribí qué hay que hacer.", true);
      const cambios = {
        tarea: v("tarea"), area: v("area"), fecha: v("fecha"), importancia: v("importancia"),
        personas: parseInt(v("personas"), 10) || 1, creada_por: v("creada_por"), asignada: v("asignada"),
        ...(form.elements.hecha_el ? { hecha_el: v("hecha_el"), hecha_por: v("hecha_por") } : {}),
      };
      if (!guardarTareaCorregida(form.dataset.formTarea, cambios)) return;
      tareaEditando = "";
      render("tareas", true);
    };
  });

  document.querySelectorAll("[data-vista-tareas]").forEach((b) => {
    b.onclick = () => { vistaTareas = b.dataset.vistaTareas; render("tareas"); };
  });

  document.querySelectorAll(".tarea-check").forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.tarea;
      if (b.dataset.hecha) {
        // Se arrepintió: la tarea vuelve a estar pendiente. Si la marca de
        // hecha todavía no viajó, alcanza con sacarla de la cola.
        const esperando = pendientes.some((r) => r.tipo === "tareas_hecha" && r.datos.tarea_id === id);
        if (esperando) {
          pendientes = pendientes.filter(
            (r) => !(r.tipo === "tareas_hecha" && r.datos.tarea_id === id));
          guardarCola();
          refrescarEstado();
          aviso("Volvió a pendiente");
        } else {
          guardarRegistro("tareas_reabrir", { tarea_id: id }, "Volvió a pendiente");
        }
      } else {
        const esperaReabrir = pendientes.some(
          (r) => r.tipo === "tareas_reabrir" && r.datos.tarea_id === id);
        if (esperaReabrir) {
          pendientes = pendientes.filter(
            (r) => !(r.tipo === "tareas_reabrir" && r.datos.tarea_id === id));
          guardarCola();
          refrescarEstado();
          aviso("Marcada como hecha");
        } else {
          guardarRegistro("tareas_hecha", {
            tarea_id: id, hecha_el: hoy(), hecha_por: leer(LS.nombre, ""),
          });
        }
      }
      // Tildar una tarea de abajo no tiene que llevar la lista al principio.
      render("tareas", true);
    };
  });
}
