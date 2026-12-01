// js/equipo.js — AMA Producción
//
// El equipo de la chacra en un solo lugar (30/11). La fuente es la hoja
// «Equipo» de la planilla de accesos; el servidor manda con la configuración
// los nombres y roles de los activos (CFG.equipo), que llenan «¿Quién trabajó?»
// y los demás desplegables de personas.
//
// Los administradores de la chacra (CFG.es_admin: lo decide el servidor por
// la credencial del teléfono) ven además la pantalla Equipo, en
// Configuración: sumar a alguien, cambiarle el rol o los permisos, darlo de
// baja y generarle el código de invitación. Todo eso va en el acto, no por la
// cola: hace falta señal, y el código hay que verlo para pasarlo.
//
// Lo que llega de ?equipo=1 trae tarifas: se guarda SOLO en memoria, nunca en
// el teléfono.
//
// Los archivos se cargan en orden (ver index.html) y comparten el espacio
// global: no son módulos.

let equipoAdmin = null;      // la última respuesta de ?equipo=1
let equipoError = "";
let equipoPedido = 0;        // guard: no pedir más de una vez cada 20 s (regla 7)
let equipoTrabajando = false;
let codigoRecien = null;     // { nombre, codigo } recién generado, para mostrarlo

const hayEquipo = () => Array.isArray(CFG?.equipo) && CFG.equipo.length > 0;
const soyAdminDeEquipo = () => !!CFG?.es_admin && !!CFG?.equipo_pantalla;

async function pedirAlEquipo(params) {
  return (await fetch(`${urlServicio()}?${conCredenciales(params)}`)).json();
}

async function traerEquipo(forzar = false) {
  if (!soyAdminDeEquipo() || !navigator.onLine) return;
  if (!forzar && Date.now() - equipoPedido < 20000) return;
  equipoPedido = Date.now();
  try {
    const d = await pedirAlEquipo("equipo=1" + (forzar ? "&refrescar=1" : ""));
    if (d.ok) { equipoAdmin = d; equipoError = ""; }
    else equipoError = d.error || "No se pudo leer el equipo.";
  } catch {
    equipoError = "No se pudo leer el equipo. Revisá la señal.";
  }
  redibujarEquipo();
}

// ---- Lo que se dibuja ----

// La tarjeta que reemplaza a «Quiénes trabajan» de Configuración cuando la
// chacra ya tiene su equipo en la hoja. null: sigue la tarjeta de antes.
function tarjetaEquipo() {
  if (!hayEquipo() && !soyAdminDeEquipo()) return null;
  if (!soyAdminDeEquipo()) {
    return `<div class="tarjeta">
      <h2>Quiénes trabajan <small>${CFG.equipo.length}</small></h2>
      <div class="chips-nombres">
        ${CFG.equipo.map((m) => `<span class="chip-nombre">${esc(m.nombre)}${
          m.rol ? ` <small>${esc(m.rol)}</small>` : ""}</span>`).join("")}
      </div>
      <p class="nota" style="margin-top:8px">Para sumar o dar de baja a alguien, pedíselo a
      un administrador de la chacra.</p>
    </div>`;
  }
  const conTarifa = !!chacraActual()?.horasAparte;
  return `<div class="tarjeta" id="tarjeta-equipo">
    <h2>&#128101; Equipo</h2>
    <p class="nota">Quién trabaja en la chacra, con qué permisos, y sus teléfonos. Lo ven
    solo los administradores. Lo que cambies acá vale para toda la app: los desplegables de
    «quién», las cuentas y los códigos de acceso.</p>
    ${parte("equipo", listaDelEquipo())}

    <details class="desplegable" data-recordar="equipo-alta"${estaDesplegado("equipo-alta") ? " open" : ""}>
      <summary><h2>Sumar a alguien</h2></summary>
      <form id="form-equipo-alta">
        <div class="fila">
          <div>
            <label>Nombre</label>
            <input type="text" name="nombre" maxlength="40" placeholder="Ej: Mili" required
                   autocomplete="off">
          </div>
          <div>
            <label>Rol <small>(opcional)</small></label>
            <input type="text" name="rol" maxlength="30" placeholder="Ej: Operador" list="roles-equipo">
          </div>
          ${conTarifa ? `<div>
            <label>Tarifa ($/hora)</label>
            <input type="text" name="tarifa" inputmode="numeric" placeholder="Ej: 8000" required>
          </div>` : ""}
        </div>
        <datalist id="roles-equipo">${rolesConocidos().map((r) => `<option>${esc(r)}</option>`).join("")}</datalist>
        <p class="nota">El nombre queda para siempre: es con el que carga horas y cobra. Escribilo
        como lo van a reconocer todos (no «Juan PC» ni «Juanfra 2»).</p>
        ${casillasPermisos({})}
        <label class="casilla"><input type="checkbox" name="codigo" checked>
          Generar su código para el teléfono</label>
        ${conTarifa ? `<p class="nota">La tarifa se anota también en Config de la planilla de
          horas, que es de donde AMA Economía calcula lo que cobra.</p>` : ""}
        <button class="principal"${equipoTrabajando ? " disabled" : ""}>Sumar al equipo</button>
      </form>
    </details>
  </div>`;
}

const rolesConocidos = () => [...new Set(["Dirección", "Encargado", "Operador",
  ...((equipoAdmin?.equipo || CFG?.equipo || []).map((m) => m.rol).filter(Boolean))])];

function casillasPermisos(m) {
  return `<label class="casilla"><input type="checkbox" name="admin"${m.admin ? " checked" : ""}>
      Administrador <small>— maneja esta pantalla</small></label>
    ${CFG?.cuentas ? `<label class="casilla"><input type="checkbox" name="ve_todo"${m.ve_todo ? " checked" : ""}>
      Ve las cuentas de todo el equipo <small>— si no, solo la suya</small></label>` : ""}`;
}

function listaDelEquipo() {
  const avisoCodigo = codigoRecien ? `<div class="codigo-recien">
      <div>Código para <b>${esc(codigoRecien.nombre)}</b></div>
      <div class="codigo-grande">${esc(codigoRecien.codigo)}</div>
      <p class="nota">Pasáselo: lo escribe una sola vez, en ${esc(chacraActual()?.nombre || "la chacra")},
      al abrir la app. Sirve para un solo teléfono o compu.</p>
      <button type="button" class="secundario chico" id="copiar-codigo">Copiar mensaje</button>
      <button type="button" class="secundario chico" id="cerrar-codigo">Listo</button>
    </div>` : "";
  if (!equipoAdmin) {
    return `<div>${avisoCodigo}<p class="nota">${esc(equipoError ||
      (navigator.onLine ? "Leyendo el equipo…" : "Para ver el equipo hace falta señal."))}</p></div>`;
  }
  const lista = [...equipoAdmin.equipo].sort((a, b) =>
    (b.activo - a.activo) || a.nombre.localeCompare(b.nombre, "es"));
  const activos = lista.filter((m) => m.activo).length;
  return `<div>
    ${avisoCodigo}
    ${equipoError ? `<p class="nota aviso-error">${esc(equipoError)}</p>` : ""}
    <h3 class="sub">${plural(activos, "persona", "personas")}${
      lista.length > activos ? ` <small>y ${lista.length - activos} de baja</small>` : ""}</h3>
    ${lista.map(filaMiembro).join("")}
    ${equipoAdmin.telefonos_sin_equipo?.length ? `<p class="nota aviso-error" style="margin-top:10px">
      &#9888;&#65039; Teléfonos con un nombre que no está en el equipo:
      <b>${equipoAdmin.telefonos_sin_equipo.map((t) => esc(t.nombre)).join(", ")}</b>.
      Sus permisos y su cuenta no los reconocen. Se corrige en la columna Persona de la hoja
      Dispositivos (planilla de accesos), o dándolos de baja y generando un código nuevo.</p>` : ""}
  </div>`;
}

// Lo que cobra de verdad: Config de la planilla de horas (tarifa_config).
// La de Equipo es la copia; si no coinciden, se marca para revisar.
const tarifaReal = (m) => m.tarifa_config || m.tarifa || 0;

function filaMiembro(m) {
  const k = "equipo-" + claveArea(m.nombre);
  const real = tarifaReal(m);
  const distinta = equipoAdmin.con_tarifa && m.tarifa && m.tarifa_config && m.tarifa !== m.tarifa_config;
  const etiquetas = [
    !m.activo ? `<span class="etiqueta alerta">de baja</span>` : "",
    m.admin ? `<span class="etiqueta ok">admin</span>` : "",
    m.ve_todo && CFG?.cuentas ? `<span class="etiqueta">ve cuentas</span>` : "",
    real ? `<span class="etiqueta">$${num(real)}/h</span>` : "",
    equipoAdmin.con_tarifa && !m.tarifa_config && m.activo && "tarifa_config" in m
      ? `<span class="etiqueta alerta">no está en Config de horas</span>` : "",
    equipoAdmin.con_tarifa && !real && m.activo ? `<span class="etiqueta alerta">sin tarifa</span>` : "",
    distinta ? `<span class="etiqueta alerta">en Equipo dice $${num(m.tarifa)}</span>` : "",
  ].join(" ");
  const telefonos = m.telefonos
    ? `${plural(m.telefonos, "teléfono", "teléfonos")}${m.ultima_actividad ? ` · usó la app el ${fechaCorta(m.ultima_actividad)}` : ""}`
    : "sin teléfono activo";
  return `<details class="miembro${m.activo ? "" : " de-baja"}" data-recordar="${esc(k)}"${estaDesplegado(k) ? " open" : ""}>
    <summary>
      <div><div class="detalle">${esc(m.nombre)}${m.rol ? ` <small>${esc(m.rol)}</small>` : ""} ${etiquetas}</div>
        <div class="cuando">${telefonos}${m.codigos?.length
          ? ` · código sin usar: <b>${m.codigos.map(esc).join(", ")}</b>` : ""}</div></div>
    </summary>
    <form class="form-miembro" data-miembro="${esc(m.nombre)}">
      ${m.activo ? `
      <label>Rol</label>
      <input type="text" name="rol" maxlength="30" value="${esc(m.rol || "")}" list="roles-equipo">
      ${casillasPermisos(m)}
      <div class="botones">
        <button class="secundario chico" data-accion="cambio">Guardar</button>
        <button type="button" class="secundario chico" data-accion="codigo">Código nuevo</button>
        <button type="button" class="secundario chico peligro" data-accion="baja">Dar de baja</button>
      </div>
      ${distinta ? `<p class="nota aviso-error">La hoja Equipo dice $${num(m.tarifa)}, pero lo que
        cobra es lo de Config: $${num(m.tarifa_config)}.</p>
      <button type="button" class="secundario chico" data-accion="igualar">Poner $${num(m.tarifa_config)}
        en Equipo</button>` : ""}
      ${equipoAdmin.con_tarifa && m.tarifa_config ? `
      <h3 class="sub">Cambiar tarifa <small>hoy $${num(m.tarifa_config)}/h</small></h3>
      <div class="fila">
        <div>
          <label>Tarifa nueva ($/h)</label>
          <input type="text" name="tarifa_nueva" inputmode="numeric" placeholder="Ej: 9000">
        </div>
        <div>
          <label>Desde el día</label>
          <input type="date" name="tarifa_desde" value="${hoy()}">
        </div>
      </div>
      <p class="nota">Lo trabajado antes de ese día se sigue pagando a $${num(m.tarifa_config)}.</p>
      <button type="button" class="secundario chico" data-accion="tarifa">Cambiar tarifa</button>` : ""}` : `
      <p class="nota">Dado de baja: no aparece para cargar y sus teléfonos no pueden entrar.
      Si se le debe plata, sigue apareciendo en las cuentas.</p>
      <button type="button" class="secundario chico" data-accion="reactivar">Reactivar</button>`}
    </form>
  </details>`;
}

/* Redibuja solo la lista: el formulario de alta, que está al lado, no se
   toca (como redibujarCierres). */
function redibujarEquipo() {
  if (vistaActual !== "configuracion") return;
  enMemoria(() => {
    const viva = document.querySelector('#vista [data-parte="equipo"]');
    if (!viva) return;
    const t = document.createElement("template");
    t.innerHTML = parte("equipo", listaDelEquipo());
    const nueva = t.content.firstElementChild;
    viva.replaceWith(nueva);
    htmlDePartes.set("equipo", nueva.outerHTML);
    partesTocadas.delete("equipo");
    prepararEquipo();
  });
}

// ---- Lo que se hace ----

function prepararEquipo() {
  if (!soyAdminDeEquipo()) return;
  traerEquipo();

  const fAlta = $("#form-equipo-alta");
  if (fAlta) {
    fAlta.onsubmit = async (e) => {
      e.preventDefault();
      const nombre = fAlta.nombre.value.trim().replace(/\s+/g, " ");
      if (!nombre) return aviso("Escribí el nombre.", true);
      const ya = (equipoAdmin?.equipo || []).find((m) => claveNombreApp(m.nombre) === claveNombreApp(nombre));
      if (ya) return aviso(`${ya.nombre} ya está en el equipo${ya.activo ? "" : " (de baja): reactivalo"}.`, true);
      const cambio = {
        accion: "alta", nombre, rol: fAlta.rol.value.trim(),
        admin: fAlta.admin.checked, ve_todo: !!fAlta.ve_todo?.checked,
      };
      if (fAlta.tarifa) {
        // "8.000" es ocho mil, no ocho: aNumero lo leería como 8.
        cambio.tarifa = Number(String(fAlta.tarifa.value).replace(/[$\s.]/g, "").replace(",", "."));
        if (!(cambio.tarifa > 0)) return aviso("Poné la tarifa por hora.", true);
      }
      const conCodigo = fAlta.codigo.checked;
      const ok = await cambiarEnElEquipo(cambio, `${nombre} sumado al equipo ✓`);
      if (!ok) return;
      fAlta.reset();
      if (conCodigo) await generarCodigo(nombre);
    };
  }

  document.querySelectorAll("#vista .form-miembro").forEach((f) => {
    const nombre = f.dataset.miembro;
    f.onsubmit = (e) => {
      e.preventDefault();
      cambiarEnElEquipo({ accion: "cambio", nombre, rol: f.rol.value.trim(),
                          admin: f.admin.checked, ve_todo: !!f.ve_todo?.checked },
                        `${nombre} actualizado ✓`);
    };
    f.querySelectorAll('button[type="button"][data-accion]').forEach((b) => {
      b.onclick = () => {
        const accion = b.dataset.accion;
        if (accion === "codigo") return generarCodigo(nombre);
        if (accion === "baja") {
          if (!confirm(`¿Dar de baja a ${nombre}? Deja de aparecer para cargar y sus teléfonos ` +
                       "no van a poder entrar. Se puede reactivar.")) return;
          return cambiarEnElEquipo({ accion: "baja", nombre }, `${nombre} dado de baja`);
        }
        // Equipo dice otra cosa que Config: se iguala a Config, sin anotar un
        // cambio de tarifa (lo que cobra no cambia).
        if (accion === "igualar") {
          const m = (equipoAdmin?.equipo || []).find((x) => x.nombre === nombre) || {};
          return cambiarEnElEquipo({ accion: "tarifa", nombre, tarifa: m.tarifa_config, desde: hoy() },
                                   `Equipo de ${nombre} corregido ✓`);
        }
        if (accion === "tarifa") {
          const nueva = Number(String(f.tarifa_nueva.value).replace(/[$\s.]/g, "").replace(",", "."));
          const desde = f.tarifa_desde.value;
          if (!(nueva > 0)) return aviso("Poné la tarifa nueva.", true);
          if (!desde) return aviso("Elegí desde qué día rige.", true);
          const m = (equipoAdmin?.equipo || []).find((x) => x.nombre === nombre) || {};
          const antes = tarifaReal(m);
          if (nueva === antes) {
            return aviso(m.tarifa !== antes
              ? `Ya cobra $${num(antes)}. Para corregir la hoja Equipo, tocá «Poner $${num(antes)} en Equipo».`
              : `${nombre} ya cobra $${num(antes)}.`, true);
          }
          const pasado = desde < hoy()
            ? `\n\nOjo: la fecha ya pasó. Las horas cargadas desde el ${fechaCorta(desde)} se recalculan ` +
              `con la nueva, y le va a cambiar lo que se le debe.` : "";
          if (!confirm(`${nombre} pasa de $${num(antes)} a $${num(nueva)} la hora desde el ` +
                       `${fechaCorta(desde)}. Lo trabajado antes sigue a $${num(antes)}.${pasado}`)) return;
          return cambiarEnElEquipo({ accion: "tarifa", nombre, tarifa: nueva, desde },
                                   `Tarifa de ${nombre} cambiada ✓`);
        }
        if (accion === "reactivar") {
          return cambiarEnElEquipo({ accion: "reactivar", nombre }, `${nombre} reactivado ✓`);
        }
      };
    });
  });

  const copiar = $("#copiar-codigo");
  if (copiar && codigoRecien) {
    copiar.onclick = async () => {
      const texto = `Hola ${codigoRecien.nombre}! Tu código para AMA Producción ` +
        `(${chacraActual()?.nombre || ""}) es ${codigoRecien.codigo}. Abrí ` +
        `https://martintrigo.github.io/MonAgric/ , elegí la chacra y escribilo una sola vez.`;
      try { await navigator.clipboard.writeText(texto); aviso("Mensaje copiado ✓"); }
      catch { aviso("No se pudo copiar: anotá el código a mano.", true); }
    };
  }
  const cerrar = $("#cerrar-codigo");
  if (cerrar) cerrar.onclick = () => { codigoRecien = null; redibujarEquipo(); };
}

// Igual que claveNombre del servidor: sin tildes ni mayúsculas.
const claveNombreApp = (n) => String(n || "").trim().toLowerCase()
  .normalize("NFD").replace(/[̀-ͯ]/g, "");

async function cambiarEnElEquipo(cambio, mensaje) {
  if (!navigator.onLine) { aviso("Para cambiar el equipo hace falta señal.", true); return false; }
  if (equipoTrabajando) return false;
  equipoTrabajando = true;
  try {
    const d = await pedirAlEquipo("equipo_cambio=" + encodeURIComponent(JSON.stringify(cambio)));
    if (!d.ok) { aviso(d.error || "No se pudo guardar.", true); return false; }
    // En rojo solo si algo quedó a medias (el servicio lo marca con ⚠).
    aviso(d.aviso ? `${mensaje}. ${d.aviso}` : mensaje, /⚠/.test(d.aviso || ""));
    await traerEquipo(true);
    // Los nombres de los desplegables vienen con la configuración.
    traerConfig();
    return true;
  } catch {
    aviso("No se pudo conectar. Revisá la señal.", true);
    return false;
  } finally {
    equipoTrabajando = false;
  }
}

async function generarCodigo(nombre) {
  if (!navigator.onLine) return aviso("Para generar un código hace falta señal.", true);
  try {
    const d = await pedirAlEquipo("nuevocodigo=" + encodeURIComponent(nombre));
    if (!d.ok) return aviso(d.error || "No se pudo generar el código.", true);
    codigoRecien = { nombre: d.nombre, codigo: d.codigo };
    await traerEquipo(true);
    $("#tarjeta-equipo")?.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch {
    aviso("No se pudo conectar. Revisá la señal.", true);
  }
}
