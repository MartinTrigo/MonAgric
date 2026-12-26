// ==========================================================
// AMA Producción — servicio Apps Script (varias chacras)
// AMA = Aplicaciones para el Manejo Agroecológico. El repositorio y la
// dirección de la app siguen llamándose MonAgric a propósito: cambiarlos le
// borraría a cada teléfono su credencial. Lo que se ve dice AMA.
//
// Un solo servicio atiende a todas las chacras: cada registro dice de que
// chacra viene y se escribe en la planilla de esa chacra. Asi cada colectivo
// tiene sus datos en su propio archivo, pero todos usan el mismo enlace y no
// hay que publicar un servicio por chacra.
//
// PARA SUMAR UNA CHACRA (21/12): un solo paso, sin tocar este codigo ni la app.
//   python tools/alta_chacra.py vega "La Vega" Juan
// Crea la planilla, la anota en la propiedad CHACRAS ({"codigo":"id"}), suma
// la fila en la hoja "Chacras" de la planilla de accesos, pone a Juan de
// administrador en Equipo y deja su invitacion en Invitaciones. Ver altaDeChacra.
//
// Un codigo de chacra que no esta en CHACRAS se rechaza. Solo Chacra Tica, que
// es la planilla donde vive el script, no necesita figurar ahi. Antes un codigo
// desconocido escribia en la planilla de Tica sin avisar.
//
// Como publicarlo: ver docs/README.md.
// ==========================================================

// Los ids de las planillas viven en las propiedades del script, no aca: el
// repositorio es publico (21/12). Si falta alguno, ?ping lo dice en "faltan".
var PROPIEDADES_ = PropertiesService.getScriptProperties().getProperties();
var IDS_EN_PROPIEDADES = ["PLANILLA_HORAS_TICA", "PLANILLA_JUEGO_ID", "PLANILLA_SUGERENCIAS_ID",
                          "PLANILLA_PANEL_ID", "PLANILLA_ACCESOS_ID"];

// Las horas de Chacra Tica siguen yendo a la planilla del proyecto Bioma, donde
// estan cargadas desde julio. Las demas chacras las guardan en su propia hoja.
var PLANILLA_HORAS_TICA = PROPIEDADES_.PLANILLA_HORAS_TICA || "";
var CHACRA_CON_HORAS_APARTE = "tica";

// Los puntajes del juego (Pac-Farm) van a su propia planilla, aparte de los
// datos productivos: es un juego, no tiene por que mezclarse con la produccion.
// Todas las chacras escriben ahi, cada fila dice de cual es, y el ranking de
// cada chacra sale filtrando por esa columna.
var PLANILLA_JUEGO_ID = PROPIEDADES_.PLANILLA_JUEGO_ID || "";
var JUEGO_ENCABEZADOS = ["Id", "Chacra", "Jugador", "Puntos", "Nivel", "Fecha",
                         "Cargado por", "Recibido"];

// Lo que la gente propone mejorar de la app, de todas las chacras juntas: es
// para leerlo y arreglar, no es un dato productivo.
var PLANILLA_SUGERENCIAS_ID = PROPIEDADES_.PLANILLA_SUGERENCIAS_ID || "";
var SUGERENCIAS_ENCABEZADOS = ["Id", "Chacra", "Quién", "Fecha", "Qué mejoraría",
                               "Cargado por", "Recibido"];

// El panel que ven TODAS las chacras, una hoja por cada una. Va solo lo
// comparable —lo planificado contra lo cosechado, por cultivo— y nunca el
// detalle de las personas: quien trabajo cuantas horas es asunto de cada
// chacra. Se comparte como lectores, para que nadie dependa de que otro le
// pase los numeros.
var PLANILLA_PANEL_ID = PROPIEDADES_.PLANILLA_PANEL_ID || "";

// ==========================================================
// ACCESOS
// Sin esto, cualquiera con la direccion del servicio —que esta en el codigo
// publico— podia leer los datos de todas las chacras, inventar registros y
// hasta borrar la configuracion de una temporada entera.
//
// Como funciona: cada persona canjea UNA VEZ un codigo de invitacion y su
// telefono recibe una credencial larga y al azar. De ahi en mas cada pedido
// viaja con esa credencial. Si un telefono se pierde o alguien se va, se pone
// NO en su fila y ese telefono deja de poder cargar, sin tocar a los demas.
//
// De la credencial se guarda solo la huella (SHA-256): sirve para comprobarla
// pero no permite reconstruirla.
// ==========================================================
var PLANILLA_ACCESOS_ID = PROPIEDADES_.PLANILLA_ACCESOS_ID || "";

var INVITACIONES_ENCABEZADOS = ["Código", "Chacra", "Para quién", "Estado", "Creada",
                                "Usada el", "Dispositivo"];
var DISPOSITIVOS_ENCABEZADOS = ["Dispositivo", "Chacra", "Persona", "Activo", "Alta",
                                "Última actividad", "Registros", "Huella"];

// Entradas que puede usar cualquiera: solo dicen que el servicio esta vivo.
var ABIERTAS = ["ping", "canjear"];
var PANEL_ENCABEZADOS = ["Cultivo", "Bancales", "m² planificados", "Kg esperados",
                         "Kg cosechados", "% de lo esperado", "Rinde real kg/m²",
                         "Siembras", "Plantines"];

var HOJAS = {
  siembras: {
    nombre: "Siembras",
    // Las tres ultimas (03/10) van al final para no correr las filas que ya
    // estaban. "Origen": Propio, Encargado o Comprado; si no es propio, la
    // fecha de siembra es teorica (llegada menos los dias en bandeja) y no
    // sirve para medir cuanto tarda el cultivo. "Fecha planificada" es la del
    // plan el dia que se registro: queda congelada aca aunque despues el plan
    // se corra, y la diferencia se puede estudiar temporada tras temporada.
    encabezados: ["Id", "Temporada", "Fecha", "Cultivo", "Variedad", "Tipo", "Generación",
                  "Bandejas", "Alvéolos", "Plantines", "Sector", "Bancal",
                  "Trasplante estimado", "Cosecha estimada", "Operador", "Observaciones",
                  "Cargado por", "Recibido", "Origen", "Fecha planificada", "Diferencia plan",
                  "Repetición"],
    // "Repetición" (11/11), al final: vacia en la siembra de una generacion.
    // Una segunda siembra de la MISMA generacion lo dice aca, a proposito:
    // "Otra tanda" (otra variedad, mas bandejas: es parte de la siembra) o
    // "Resiembra: <motivo>" (se repuso lo que fallo: no corre la fecha de
    // siembra de la generacion ni se mide contra el plan). Ver esResiembra_.
    fila: function (r) {
      var d = r.datos;
      return [r.id, r.temporada || "", d.fecha, d.cultivo, d.variedad || "", d.tipo, d.generacion,
              d.bandejas || "", d.tipo_bandeja || "", d.plantines || "", d.sector || "", d.bancal || "",
              d.trasplante_estimado || "", d.cosecha_estimada || "", d.operador || "",
              d.observaciones || "", r.dispositivo || "", new Date(),
              d.origen || "", d.fecha_planificada || "", numeroOVacio(d.diferencia_plan),
              d.repeticion || ""];
    },
  },
  tareas: {
    nombre: "Tareas",
    encabezados: ["Id", "Temporada", "Área", "Para cuándo", "Tarea", "Importancia",
                  "Personas", "Estado", "Quién la toma", "Anotó", "Hecha el", "Hecha por",
                  "Cargado por", "Recibido"],
    fila: function (r) {
      var d = r.datos;
      return [r.id, r.temporada || "", d.area || d.proyecto || "", d.fecha, d.tarea,
              d.importancia || "Media", d.personas || 1, "Pendiente", d.asignada || "",
              d.creada_por || "", "", "", r.dispositivo || "", new Date()];
    },
  },
  // El trasplante es el momento en que una siembra deja la bandeja y ocupa un
  // lugar en el campo. Guarda el id de la siembra de origen: es lo que permite
  // seguir un cultivo desde el almacigo hasta la cosecha, y saber el rinde real
  // de cada bancal. Sin esta hoja, las siembras de almacigo no tienen lugar.
  //
  // Va UNA FILA POR BANCAL. Un mismo dia se puede plantar la misma variedad en
  // cuatro bancales distintos, y cada uno rinde distinto: si fueran una sola
  // fila con un contador, el rinde por bancal no se podria calcular nunca. Las
  // filas de una misma tanda comparten siembra de origen y fecha.
  /* Las generaciones planificadas de la temporada: cuando se decide sembrar
     cada una. Es lo unico que se guarda de la planificacion; el trasplante
     estimado, el inicio y el fin de cosecha NO se guardan, se calculan con el
     catalogo cada vez que se dibuja. Asi, cuando los dias del catalogo se
     corrigen con lo que pasa en la chacra, el plan entero se corrige solo.

     "Planificado" es lo que todavia no se sembro; cuando se carga la siembra
     de verdad, esa generacion pasa a tener su registro en Siembras y el plan
     queda como lo que era: una intencion contra la cual comparar. */
  generaciones: {
    nombre: "Plan generaciones",
    // "Variedad" va al final (29/09): agregarla en el medio habria corrido
    // las columnas de las filas que ya estaban escritas.
    encabezados: ["Id", "Temporada", "Cultivo", "Generación", "Método",
                  "Fecha almácigo", "Fecha a campo", "Camas", "Sector",
                  "Bancales", "Estado", "Origen", "Recibido", "Variedad"],
    fila: function (r) {
      var d = r.datos;
      // El id es estable y lo arma quien planifica: "gen-brocoli-4". Volver a
      // guardar esa generacion la pisa en vez de dejar dos versiones.
      return [d.generacion_id || r.id, r.temporada || "", d.cultivo, d.generacion || 1,
              d.metodo || "", d.fecha_almacigo || "", d.fecha_campo || "",
              d.camas || "", d.sector || "", d.bancales || "",
              d.estado || "Planificado", d.origen || "", new Date(), d.variedad || ""];
    },
  },
  trasplantes: {
    nombre: "Trasplantes",
    encabezados: ["Id", "Temporada", "Fecha", "Siembra origen", "Fecha siembra",
                  "Días en almácigo", "Días teóricos", "Diferencia días",
                  "Cultivo", "Variedad", "Generación", "Sector", "Bancal",
                  "Líneas", "Distancia cm", "Disposición", "Marco", "Plantines",
                  "Operador", "Observaciones", "Cargado por", "Recibido",
                  "Fecha planificada", "Diferencia plan"],
    // Dos diferencias distintas, que no conviene mezclar: "Diferencia días"
    // es contra el CATALOGO (cuanto tarda de verdad el cultivo aca: calibra
    // el catalogo), y "Diferencia plan" es contra lo PLANIFICADO (si se hizo
    // cuando se dijo: mide el cumplimiento del plan). Las dos ultimas, 03/10.
    fila: function (r) {
      var d = r.datos;
      return [r.id, r.temporada || "", d.fecha, d.siembra_id || "",
              d.fecha_siembra || "", d.dias_almacigo_real || "",
              d.dias_almacigo_teorico || "", d.diferencia_dias === 0 ? 0 : (d.diferencia_dias || ""),
              d.cultivo, d.variedad || "", d.generacion || 1, d.sector || "", d.bancal || "",
              d.lineas || "", d.distancia_cm || "", d.disposicion || "",
              d.marco || "", d.plantines || "",
              d.operador || "", d.observaciones || "", r.dispositivo || "", new Date(),
              d.fecha_planificada || "", numeroOVacio(d.diferencia_plan)];
    },
  },
  // Se cosecha de varios bancales a la vez, asi que se registran los kilos
  // totales por cultivo; el rendimiento sale despues contra el plan.
  cosechas: {
    nombre: "Cosechas",
    // "Generación" (12/11), al final y optativa: de que generacion salio. La
    // app la pone sola cuando ese cultivo tiene una sola generacion en el
    // campo; si no, queda vacia ("sin asignar") y se reparte al terminar la
    // generacion (hoja Cierres).
    // "Sector" y "Bancales" (15/11), al final y optativas: de donde salio la
    // cosecha, para saber cuanto rindio cada bancal. Bancales es una lista
    // ("4, 5"): va como texto, si no la planilla la vuelve una fecha.
    // "Formato", "Cantidad" y "Peso unidad kg" (20/11), al final y
    // optativas: 33 atados de 0,5 kg. Kg sigue siendo SIEMPRE el total (lo
    // calcula la app): todo lo que suma kilos lee esa columna y no cambia.
    // Vacias en lo cargado antes, que es como decir "kg".
    encabezados: ["Id", "Temporada", "Fecha", "Cultivo", "Kg", "Cosechó",
                  "Cargado por", "Recibido", "Generación", "Sector", "Bancales",
                  "Formato", "Cantidad", "Peso unidad kg"],
    columnasTexto: [11],
    fila: function (r) {
      var d = r.datos;
      var porUnidad = d.formato && d.formato !== "kg";
      return [r.id, r.temporada || "", d.fecha, d.cultivo, d.kg,
              d.operador || "", r.dispositivo || "", new Date(), numeroOVacio(d.generacion),
              d.sector || "", d.bancales || "",
              porUnidad ? d.formato : "", porUnidad ? numeroOVacio(d.cantidad) : "",
              porUnidad ? numeroOVacio(d.peso_unidad) : ""];
    },
  },
  /* Cuando una generacion se termina (12/11): se cosecho entera, o se perdio
     o se levanto antes (se fue en flor, plaga, malezas, no germino...). Una
     fila por generacion, con el motivo y los KILOS QUE DIO EN TOTAL. De ahi
     sale el rinde logrado: kilos contra lo que se esperaba de esos bancales,
     que no depende de ninguna fecha. Reabrir una generacion es borrar su
     fila (queda copia en Cambios). Si quedaran dos filas de la misma, vale
     la ultima.
     "Se perdió" (20/11), al final y optativa: el dia en que se dio por
     perdida, que no es el dia en que se cargo el cierre (el bancal se limpia
     despues). Con ella el rinde pondera la perdida por los dias de bancal
     que de verdad uso. Vacia = la Fecha. */
  cierres: {
    nombre: "Cierres",
    encabezados: ["Id", "Temporada", "Fecha", "Cultivo", "Generación", "Motivo", "Kg",
                  "Observaciones", "Cerró", "Cargado por", "Recibido", "Se perdió"],
    fila: function (r) {
      var d = r.datos;
      return [r.id, r.temporada || "", d.fecha, d.cultivo, d.generacion || 1, d.motivo || "",
              numeroOVacio(d.kg), d.observaciones || "", d.operador || "",
              r.dispositivo || "", new Date(), d.perdida || ""];
    },
  },
  // Stock (23/10): una FOTO de lo que hay, no una cuenta de entradas y
  // salidas. Cada fila dice "esto habia aca, este dia"; lo vigente de un
  // lugar es su ultima fila, nunca la suma (sumar contaba dos veces lo que se
  // relevo el lunes y el jueves). Ver stockDe. Los kilos y "Disponible desde"
  // los calcula la app al cargarlo: los dias a cosecha se vuelven fecha, que
  // no envejece ("7 dias" cargado hace dos semanas ya es "listo").
  stock: {
    nombre: "Stock",
    encabezados: ["Id", "Temporada", "Fecha", "Tipo", "Cultivo", "Variedad",
                  "Sector", "Bancal", "Lugar", "Formato", "Cantidad", "Peso unidad kg",
                  "Kg", "Días a cosecha", "Disponible desde", "Observaciones", "Relevó",
                  "Cargado por", "Recibido", "Apuro", "Marca", "Tamaño"],
    // "Apuro" (22/11), al final y optativa: Urgente, Normal o Sin apuro.
    // "Marca" (elaborados) y "Tamaño" (plantines: Chico, Mediano, Grande),
    // 20/12, optativas. Son parte del lugar: otra marca u otro tamano es otro
    // renglon de stock (claveDeStock_).
    // Comercializacion ofrece primero lo urgente (se espiga, se pasa).
    // Vacia en lo cargado antes, que es como decir "Normal".
    fila: function (r) {
      var d = r.datos;
      return [r.id, r.temporada || "", d.fecha, d.tipo || "En campo", d.cultivo, d.variedad || "",
              d.sector || "", d.bancal || "", d.lugar || "", d.formato || "kg",
              numeroOVacio(d.cantidad), numeroOVacio(d.peso_unidad), numeroOVacio(d.kg),
              numeroOVacio(d.dias), d.disponible || d.fecha, d.observaciones || "",
              d.operador || "", r.dispositivo || "", new Date(), d.apuro || "",
              d.marca || "", d.tamano || ""];
    },
  },
  horas: {
    nombre: "Horas",
    encabezados: ["Id", "Temporada", "Fecha", "Integrante", "Horas", "Actividad",
                  "Área", "Observaciones", "Cargado por", "Recibido"],
    fila: function (r) {
      var d = r.datos;
      return [r.id, r.temporada || "", d.fecha, d.integrante, d.horas, d.actividad || "",
              d.area || d.proyecto || "", d.observaciones || "", r.dispositivo || "", new Date()];
    },
  },
};

// ---------- Accesos: canje, validacion y bajas ----------

function hojaAccesos(nombre, encabezados) {
  return hojaSuelta(PLANILLA_ACCESOS_ID, nombre, encabezados);
}

// La huella: de la credencial sale siempre la misma, pero de la huella no se
// puede volver a la credencial. Asi, ni leyendo la planilla se saca nada util.
function huella(texto) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
                                      String(texto), Utilities.Charset.UTF_8);
  return bytes.map(function (b) {
    return ("0" + (b < 0 ? b + 256 : b).toString(16)).slice(-2);
  }).join("");
}

function alAzar(largo) {
  var letras = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";   // sin I, O, 0 ni 1: se confunden
  var s = "";
  for (var i = 0; i < largo; i++) s += letras.charAt(Math.floor(Math.random() * letras.length));
  return s;
}

function esAdmin(clave) {
  var guardada = PropertiesService.getScriptProperties().getProperty("CLAVE_ADMIN");
  return !!guardada && String(clave || "") === guardada;
}

// Canjea el codigo por una credencial. El codigo queda usado y no sirve mas.
// porCodigo (21/12): la app nueva no elige la chacra de una lista, la chacra
// es la que dice la invitacion. La app vieja manda la que se eligio y, si no
// coincide, se rechaza como antes.
function canjearInvitacion(chacra, codigo, persona, dispositivo, porCodigo) {
  codigo = String(codigo || "").trim().toUpperCase();
  if (!codigo || (!chacra && !porCodigo)) return rechazo("Falta el código o la chacra.");
  if (!dispositivo) return rechazo("Falta el identificador del teléfono.");

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var hoja = hojaAccesos("Invitaciones", INVITACIONES_ENCABEZADOS);
    if (hoja.getLastRow() < 2) return rechazo("Ese código no existe.");

    var filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, INVITACIONES_ENCABEZADOS.length)
                    .getValues();
    for (var i = 0; i < filas.length; i++) {
      if (String(filas[i][0]).trim().toUpperCase() !== codigo) continue;

      var deLaInvitacion = String(filas[i][1] || "").trim().toLowerCase();
      if (porCodigo) {
        chacra = deLaInvitacion;
      } else if (deLaInvitacion !== String(chacra).toLowerCase()) {
        return rechazo("Ese código es de otra chacra.");
      }
      if (!chacraExiste_(chacra)) {
        return rechazo("La chacra de ese código («" + chacra + "») todavía no está dada de alta. " +
                       "Avisale a quien te lo dio.");
      }
      if (String(filas[i][3]).toLowerCase() === "usado") {
        return rechazo("Ese código ya se usó en otro teléfono.");
      }

      // El nombre lo pone quien genero el codigo ("Para quién"), no lo que se
      // escribe al activar: asi quedaron "Luna pc" y "Lucas" por "Luqui", y con
      // otro nombre los permisos y la cuenta de sueldos no la reconocen (30/11).
      // Un codigo viejo sin nombre usa el escrito, pero si la chacra ya tiene
      // su equipo cargado tiene que ser alguien de ahi.
      var quien = String(filas[i][2] || "").trim() || String(persona || "").trim();
      if (!quien) return rechazo("Escribí tu nombre.");
      try {
        var equipo = leerEquipo_(chacra);
        if (equipo.length) {
          var delEquipo = deEquipo_(chacra, quien);
          if (!delEquipo || !delEquipo.activo) {
            return rechazo("«" + quien + "» no está en el equipo de esta chacra. " +
                           "Pedile a un administrador que te sume.");
          }
          quien = delEquipo.nombre;   // escrito como en el equipo
        }
      } catch (e) { /* sin hoja Equipo: como antes */ }

      var credencial = alAzar(8) + "-" + alAzar(8) + "-" + alAzar(8);
      registrarDispositivo(chacra, dispositivo, quien, credencial);

      var fila = i + 2;
      hoja.getRange(fila, 4, 1, 4).setValues([["Usado", filas[i][4], new Date(), dispositivo]]);
      return { ok: true, credencial: credencial, persona: quien, chacra: datosDeChacra_(chacra) };
    }
    return rechazo("Ese código no existe.");
  } finally {
    lock.releaseLock();
  }
}

function registrarDispositivo(chacra, dispositivo, persona, credencial) {
  var hoja = hojaAccesos("Dispositivos", DISPOSITIVOS_ENCABEZADOS);
  hoja.appendRow([dispositivo, chacra, persona, "SÍ", new Date(), new Date(), 0,
                  huella(credencial)]);
}

// Comprueba que el telefono este registrado, activo y sea de esa chacra.
//
// Se recuerda dos minutos: antes cada pedido abria la planilla de accesos y
// leia todos los dispositivos, y al abrir la app son ocho o diez pedidos. Solo
// se recuerdan los SI: un telefono recien activado entra en el acto. El costo:
// dar de baja un telefono tarda hasta dos minutos en aplicarse.
function permitido(chacra, credencial, dispositivo) {
  if (!credencial) return rechazo("Este teléfono todavía no tiene acceso.");
  var cache = CacheService.getScriptCache();
  var llave = "acceso_" + huella(credencial).slice(0, 40) + "_" + String(chacra).toLowerCase();
  var guardado = cache.get(llave);
  if (guardado) { try { return JSON.parse(guardado); } catch (e) { /* se vuelve a mirar */ } }
  var r = permitidoEnLaPlanilla_(chacra, credencial, dispositivo);
  if (r.ok) cache.put(llave, JSON.stringify(r), 120);
  return r;
}

function permitidoEnLaPlanilla_(chacra, credencial, dispositivo) {
  var hoja = SpreadsheetApp.openById(PLANILLA_ACCESOS_ID).getSheetByName("Dispositivos");
  if (!hoja || hoja.getLastRow() < 2) return rechazo("Este teléfono todavía no tiene acceso.");

  var buscada = huella(credencial);
  var filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, DISPOSITIVOS_ENCABEZADOS.length)
                  .getValues();
  for (var i = 0; i < filas.length; i++) {
    if (String(filas[i][7]) !== buscada) continue;
    if (String(filas[i][1]).toLowerCase() !== String(chacra).toLowerCase()) {
      return rechazo("Esa credencial no es de esta chacra.");
    }
    if (String(filas[i][3]).toUpperCase().indexOf("S") !== 0) {
      return rechazo("Este teléfono fue dado de baja. Pedí un código nuevo.");
    }
    return { ok: true, fila: i + 2, persona: String(filas[i][2] || ""), huella: buscada };
  }
  return rechazo("Credencial desconocida. Pedí un código nuevo.");
}

// Deja constancia de que ese telefono estuvo activo y cuanto cargo. Con el
// acceso recordado, la fila puede haberse corrido si alguien borro una de
// arriba: se confirma que sea la de ese telefono antes de escribir.
function marcarActividad(fila, cuantos, laHuella) {
  try {
    var hoja = SpreadsheetApp.openById(PLANILLA_ACCESOS_ID).getSheetByName("Dispositivos");
    if (laHuella && String(hoja.getRange(fila, 8).getValue()) !== laHuella) return;
    hoja.getRange(fila, 6).setValue(new Date());
    if (cuantos) {
      var previos = Number(hoja.getRange(fila, 7).getValue()) || 0;
      hoja.getRange(fila, 7).setValue(previos + cuantos);
    }
  } catch (err) { /* que no se caiga el registro por no poder anotar la visita */ }
}

// ---------- Equipo: quien trabaja en cada chacra (30/11) ----------
//
// Antes, sumar a alguien en Tica eran cuatro a seis lugares sueltos: Config de
// la planilla de horas (nombre y tarifa), "Integrantes" de la configuracion de
// la chacra, el codigo de invitacion pegado a mano, CUENTAS_VEN_TODO y "Cambios
// de tarifa". Si faltaba uno, nada avisaba (Mili cobro $10.000 en vez de
// $7.500 porque no estaba en Config).
//
// La hoja "Equipo" de la planilla de accesos pasa a ser LA fuente, para las
// seis chacras: una fila por persona y chacra. Lo demas va a ser un reflejo
// que escribe este servicio (etapa 3). La editan solo los administradores de
// cada chacra, desde la app (etapa 2) o a mano en la planilla.
//
//   Nombre                el mismo con que carga horas y con que canjeo su
//                         codigo: hoy el nombre es la llave entre las planillas
//   Chacra                codigo corto (tica, milpa...)
//   Rol                   texto: Socio, Operador... (informativo)
//   Admin                 SÍ: ve la pantalla Equipo y suma o da de baja gente
//   Ve todas las cuentas  SÍ: ve las cuentas de sueldos de todo el equipo
//   Tarifa ($/h)          solo en Tica (la de hoy; los aumentos, por fecha,
//                         van a "Cambios de tarifa" de la planilla de horas)
//   Activo                SÍ / NO. Vacio cuenta como SÍ
//   Alta, Cambiado por    cuando y quien la toco por ultima vez
//
// Mientras dure la transicion, quien figura en las propiedades viejas sigue
// pudiendo lo mismo (ADMINS, CUENTAS_VEN_TODO): nadie pierde nada por un
// error en la hoja. Se sacan en la etapa 4.
var EQUIPO_ENCABEZADOS = ["Nombre", "Chacra", "Rol", "Admin", "Ve todas las cuentas",
                          "Tarifa ($/h)", "Activo", "Alta", "Cambiado por"];

function siNo_(v) {
  return String(v || "").trim().toUpperCase().indexOf("S") === 0;
}

// Se recuerda dos minutos, como los accesos: la config se pide al abrir la app.
function leerEquipo_(chacra) {
  chacra = String(chacra || "").toLowerCase();
  var cache = CacheService.getScriptCache();
  var llave = "equipo_" + chacra;
  var guardado = cache.get(llave);
  if (guardado) { try { return JSON.parse(guardado); } catch (e) { /* se vuelve a leer */ } }

  var lista = [];
  var hoja = SpreadsheetApp.openById(PLANILLA_ACCESOS_ID).getSheetByName("Equipo");
  if (hoja && hoja.getLastRow() >= 2) {
    hoja.getRange(2, 1, hoja.getLastRow() - 1, EQUIPO_ENCABEZADOS.length).getValues()
      .forEach(function (f) {
        var nombre = String(f[0] || "").trim();
        if (!nombre || String(f[1] || "").trim().toLowerCase() !== chacra) return;
        lista.push({
          nombre: nombre,
          rol: String(f[2] || "").trim(),
          admin: siNo_(f[3]),
          ve_todo: siNo_(f[4]),
          tarifa: Number(f[5]) || 0,
          activo: String(f[6] || "").trim() === "" ? true : siNo_(f[6]),
        });
      });
  }
  cache.put(llave, JSON.stringify(lista), 120);
  return lista;
}

function olvidarEquipo_(chacra) {
  CacheService.getScriptCache().remove("equipo_" + String(chacra || "").toLowerCase());
}

function deEquipo_(chacra, persona) {
  if (!persona) return null;
  var equipo = leerEquipo_(chacra);
  for (var i = 0; i < equipo.length; i++) {
    if (claveNombre(equipo[i].nombre) === claveNombre(persona)) return equipo[i];
  }
  return null;
}

// Nombres de una propiedad {"tica":["Marto","Luna"]}. Mal escrita: ninguno.
function nombresDePropiedad_(propiedad, chacra) {
  try {
    var p = PropertiesService.getScriptProperties().getProperty(propiedad);
    if (!p) return [];
    var lista = JSON.parse(p)[String(chacra).toLowerCase()] || [];
    return Array.isArray(lista) ? lista : [];
  } catch (e) { return []; }
}

function estaEnPropiedad_(propiedad, chacra, persona) {
  if (!persona) return false;
  return nombresDePropiedad_(propiedad, chacra).some(function (n) {
    return claveNombre(n) === claveNombre(persona);
  });
}

// Administrador de ESA chacra: lo dice la hoja Equipo (Admin SÍ y activo) o,
// de respaldo, la propiedad ADMINS {"tica":["Marto","Luna"]}. La persona sale
// de la credencial del telefono, nunca de lo que el telefono diga.
function esAdminDeChacra(chacra, persona) {
  if (!persona) return false;
  try {
    var yo = deEquipo_(chacra, persona);
    if (yo && yo.admin && yo.activo) return true;
  } catch (e) { /* sin hoja Equipo: vale la propiedad */ }
  return estaEnPropiedad_("ADMINS", chacra, persona);
}

// Lo que ve un administrador en la pantalla Equipo: cada persona, con sus
// telefonos activos y la ultima vez que alguno cargo algo, y los telefonos
// cuyo nombre no esta en el equipo (para revisar: "Lucas" por "Luqui").
// La tarifa va solo donde hay sueldos (Tica).
function equipoParaAdmin(chacra) {
  chacra = String(chacra || "").toLowerCase();
  var conTarifa = chacra === CHACRA_CON_HORAS_APARTE;
  var equipo = leerEquipo_(chacra);

  var telefonos = {};   // claveNombre -> { activos, ultima }
  var hoja = SpreadsheetApp.openById(PLANILLA_ACCESOS_ID).getSheetByName("Dispositivos");
  if (hoja && hoja.getLastRow() >= 2) {
    hoja.getRange(2, 1, hoja.getLastRow() - 1, DISPOSITIVOS_ENCABEZADOS.length).getValues()
      .forEach(function (f) {
        if (String(f[1] || "").toLowerCase() !== chacra) return;
        if (!siNo_(f[3])) return;
        var k = claveNombre(f[2]);
        var t = telefonos[k] = telefonos[k] || { nombre: String(f[2] || "").trim(),
                                                 activos: 0, ultima: "" };
        t.activos++;
        if (f[5] instanceof Date) {
          var u = Utilities.formatDate(f[5], Session.getScriptTimeZone(), "yyyy-MM-dd");
          if (u > t.ultima) t.ultima = u;
        }
      });
  }

  var deConfig = {};
  if (conTarifa) { try { deConfig = tarifasDeTica_(); } catch (e) { /* sin planilla: sin comparar */ } }

  // Los codigos generados que nadie activo todavia, por persona.
  var libres = {};
  var inv = SpreadsheetApp.openById(PLANILLA_ACCESOS_ID).getSheetByName("Invitaciones");
  if (inv && inv.getLastRow() >= 2) {
    inv.getRange(2, 1, inv.getLastRow() - 1, INVITACIONES_ENCABEZADOS.length).getValues()
      .forEach(function (f) {
        if (String(f[1] || "").toLowerCase() !== chacra) return;
        if (String(f[3] || "").toLowerCase() === "usado" || !f[0] || !f[2]) return;
        (libres[claveNombre(f[2])] = libres[claveNombre(f[2])] || []).push(String(f[0]));
      });
  }

  var lista = equipo.map(function (m) {
    var t = telefonos[claveNombre(m.nombre)] || { activos: 0, ultima: "" };
    var fila = { nombre: m.nombre, rol: m.rol, admin: m.admin, ve_todo: m.ve_todo,
                 activo: m.activo, telefonos: t.activos, ultima_actividad: t.ultima,
                 codigos: libres[claveNombre(m.nombre)] || [] };
    if (conTarifa) {
      fila.tarifa = m.tarifa;
      // Lo que cobra de verdad es lo de Config: si no coincide, se avisa.
      var enConfig = deConfig[claveNombre(m.nombre)];
      fila.tarifa_config = enConfig ? enConfig.tarifa : 0;
    }
    return fila;
  });
  var enEquipo = {};
  equipo.forEach(function (m) { enEquipo[claveNombre(m.nombre)] = true; });
  var sueltos = Object.keys(telefonos).filter(function (k) { return k && !enEquipo[k]; })
    .map(function (k) { return telefonos[k]; });

  return { ok: true, chacra: chacra, con_tarifa: conTarifa, equipo: lista,
           telefonos_sin_equipo: sueltos };
}

// Las tarifas de hoy de la hoja Config de la planilla de horas de Tica. Se
// busca por contenido, como en bioma-db: la fila que dice "Trabajador" y
// "Tarifa", y debajo nombre y numero.
function tarifasDeTica_() {
  var hoja = SpreadsheetApp.openById(PLANILLA_HORAS_TICA).getSheetByName("Config");
  var tarifas = {};
  if (!hoja || hoja.getLastRow() < 1) return tarifas;
  var v = hoja.getDataRange().getValues();
  for (var i = 0; i < v.length && i < 40; i++) {
    var cNombre = -1, cTarifa = -1;
    for (var c = 0; c < v[i].length; c++) {
      var celda = claveNombre(v[i][c]);
      if (cNombre < 0 && celda.indexOf("trabajador") === 0) cNombre = c;
      if (cTarifa < 0 && celda.indexOf("tarifa") > -1) cTarifa = c;
    }
    if (cNombre < 0 || cTarifa < 0) continue;
    for (var j = i + 1; j < v.length; j++) {
      var nombre = String(v[j][cNombre] || "").trim();
      var monto = Number(v[j][cTarifa]);
      if (!nombre) continue;
      if (monto > 0) tarifas[claveNombre(nombre)] = { nombre: nombre, tarifa: monto };
    }
    break;
  }
  return tarifas;
}

// Se ejecuta A MANO desde el editor, una vez (se puede repetir: no duplica).
// Crea la hoja Equipo y la llena con lo que hay hoy:
//   · los integrantes de la configuracion de cada chacra;
//   · en Tica, el equipo y las tarifas de Config de la planilla de horas;
//   · Admin, de la propiedad ADMINS; Ve todas las cuentas, de CUENTAS_VEN_TODO.
// No suma los nombres de los telefonos: hay algunos mal escritos ("Lucas" por
// "Luqui"). Los lista en el registro para revisarlos a mano.
function prepararEquipo() {
  var hoja = hojaAccesos("Equipo", EQUIPO_ENCABEZADOS);
  var ya = {};
  if (hoja.getLastRow() >= 2) {
    hoja.getRange(2, 1, hoja.getLastRow() - 1, 2).getValues().forEach(function (f) {
      ya[String(f[1] || "").toLowerCase() + "|" + claveNombre(f[0])] = true;
    });
  }

  var chacras = chacrasConocidas();
  if (!chacras.length) chacras = [CHACRA_CON_HORAS_APARTE];
  var nuevas = [], informe = [];

  chacras.forEach(function (chacra) {
    chacra = String(chacra).toLowerCase();
    var nombres = [];            // en orden, sin repetir
    var vistos = {};
    var sumar = function (n) {
      n = String(n || "").trim();
      if (!n || /^(trabajador|operador|encargado|integrante|persona|nombre)\s*\d+$/i.test(n)) return;
      if (vistos[claveNombre(n)]) return;
      vistos[claveNombre(n)] = true;
      nombres.push(n);
    };

    var tarifas = {};
    if (chacra === CHACRA_CON_HORAS_APARTE) {
      try {
        tarifas = tarifasDeTica_();
        Object.keys(tarifas).forEach(function (k) { sumar(tarifas[k].nombre); });
        nombresDeHorasTica().forEach(sumar);
      } catch (e) { informe.push(chacra + ": no se pudo leer la planilla de horas (" + e + ")"); }
    }
    try { (leerConfig(chacra).integrantes || []).forEach(sumar); }
    catch (e) { informe.push(chacra + ": no se pudo leer su configuracion (" + e + ")"); }
    nombresDePropiedad_("ADMINS", chacra).forEach(sumar);

    var agregados = [];
    nombres.forEach(function (n) {
      if (ya[chacra + "|" + claveNombre(n)]) return;
      ya[chacra + "|" + claveNombre(n)] = true;
      var t = tarifas[claveNombre(n)];
      nuevas.push([n, chacra, "",
                   estaEnPropiedad_("ADMINS", chacra, n) ? "SÍ" : "",
                   estaEnPropiedad_("CUENTAS_VEN_TODO", chacra, n) ? "SÍ" : "",
                   t ? t.tarifa : "", "SÍ", new Date(), "prepararEquipo"]);
      agregados.push(n + (t ? " ($" + t.tarifa + ")" : ""));
    });
    informe.push(chacra + ": " + (agregados.length ? "se suman " + agregados.join(", ")
                                                   : "nada nuevo"));
    if (chacra === CHACRA_CON_HORAS_APARTE) {
      var sinTarifa = nombres.filter(function (n) { return !tarifas[claveNombre(n)]; });
      if (sinTarifa.length) informe.push("  ⚠ sin tarifa en Config de horas: " + sinTarifa.join(", "));
    }
    olvidarEquipo_(chacra);
  });

  if (nuevas.length) {
    hoja.getRange(hoja.getLastRow() + 1, 1, nuevas.length, EQUIPO_ENCABEZADOS.length)
        .setValues(nuevas);
    hoja.getRange(2, 6, hoja.getLastRow() - 1, 1).setNumberFormat('"$"#,##0');
  }

  // Telefonos activos cuyo nombre no quedo en el equipo: para mirar a mano.
  chacras.forEach(function (chacra) {
    try {
      var r = equipoParaAdmin(chacra);
      if (r.telefonos_sin_equipo.length) {
        informe.push("  ⚠ " + chacra + ", telefonos con un nombre que no esta en el equipo: " +
          r.telefonos_sin_equipo.map(function (t) { return t.nombre; }).join(", "));
      }
    } catch (e) { /* solo es un aviso */ }
  });

  var texto = "Equipo: " + nuevas.length + " filas nuevas.\n" + informe.join("\n");
  Logger.log(texto);
  return texto;
}

// Lo que cambia un administrador desde la pantalla Equipo (etapa 2, 30/11).
//   { accion: "alta",   nombre, rol, admin, ve_todo, tarifa }
//   { accion: "cambio", nombre, rol, admin, ve_todo }
//   { accion: "baja",   nombre }      Activo NO y sus telefonos dados de baja
//   { accion: "reactivar", nombre }   Activo SÍ (los telefonos, con codigo nuevo)
//   { accion: "tarifa", nombre, tarifa, desde }   solo Tica (etapa 3, 01/12)
// El nombre no se cambia: hoy es la llave entre las planillas. En Tica, el
// alta y la tarifa se escriben tambien en la planilla de horas (ver
// "Equipo → planilla de horas").
function cambiarEquipo(chacra, c, quienCambia) {
  chacra = String(chacra || "").toLowerCase();
  c = c || {};
  var nombre = String(c.nombre || "").trim().replace(/\s+/g, " ");
  if (!nombre) return { ok: false, error: "Falta el nombre." };
  if (nombre.length > 40) return { ok: false, error: "El nombre es demasiado largo." };
  if (/^(trabajador|operador|encargado|integrante|persona|nombre)\s*\d+$/i.test(nombre)) {
    return { ok: false, error: "Poné el nombre de la persona, no «" + nombre + "»." };
  }
  var conTarifa = chacra === CHACRA_CON_HORAS_APARTE;

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var hoja = hojaAccesos("Equipo", EQUIPO_ENCABEZADOS);
    var n = Math.max(hoja.getLastRow() - 1, 0);
    var filas = n ? hoja.getRange(2, 1, n, EQUIPO_ENCABEZADOS.length).getValues() : [];
    var fila = -1;
    for (var i = 0; i < filas.length; i++) {
      if (String(filas[i][1] || "").trim().toLowerCase() === chacra &&
          claveNombre(filas[i][0]) === claveNombre(nombre)) { fila = i; break; }
    }
    var si = function (v) { return v ? "SÍ" : ""; };
    var aviso = "";

    if (c.accion === "alta") {
      if (fila > -1) {
        return { ok: false, error: filas[fila][0] + " ya está en el equipo" +
                 (siNo_(filas[fila][6]) || filas[fila][6] === "" ? "." : ", dado de baja: reactivalo.") };
      }
      var tarifa = conTarifa ? Number(c.tarifa) || 0 : "";
      if (conTarifa && !(tarifa > 0)) {
        return { ok: false, error: "En esta chacra hace falta la tarifa por hora: sin ella, " +
                 "las horas se pagarían a $10.000 sin avisar." };
      }
      hoja.appendRow([nombre, chacra, String(c.rol || "").trim(), si(c.admin), si(c.ve_todo),
                      tarifa, "SÍ", new Date(), quienCambia || ""]);
      // Y en Config de la planilla de horas, que es de donde cobra (etapa 3).
      if (conTarifa) {
        try { aviso = anotarEnConfigDeHoras_(nombre, tarifa, String(c.rol || "").trim()); }
        catch (e) {
          aviso = "⚠ No se pudo anotar en Config de la planilla de horas (" + e.message +
                  "): anotalo a mano con $" + tarifa + ".";
        }
      }
    } else {
      if (fila < 0) return { ok: false, error: nombre + " no está en el equipo." };
      var r = fila + 2;
      if (c.accion === "cambio") {
        hoja.getRange(r, 3, 1, 3).setValues([[String(c.rol || "").trim(), si(c.admin), si(c.ve_todo)]]);
        if (conTarifa) rolEnConfigDeHoras_(nombre, String(c.rol || "").trim());
      } else if (c.accion === "tarifa") {
        // Config y "Cambios de tarifa" juntas; si algo no cierra, no se toca
        // nada y vuelve el motivo.
        if (!conTarifa) return { ok: false, error: "Esta chacra no lleva tarifas." };
        if (!(siNo_(filas[fila][6]) || filas[fila][6] === "")) {
          return { ok: false, error: filas[fila][0] + " está dado de baja." };
        }
        var res;
        try {
          res = cambiarTarifaEnHoras_(filas[fila][0], Number(c.tarifa) || 0, String(c.desde || ""),
                                      quienCambia);
        } catch (e) { return { ok: false, error: e.message }; }
        if (res.igual && Number(filas[fila][5]) === res.tarifa) {
          return { ok: false, error: filas[fila][0] + " ya cobra $" + res.tarifa + "." };
        }
        hoja.getRange(r, 6).setValue(res.tarifa);
        aviso = res.aviso;
      } else if (c.accion === "baja") {
        // Nadie se saca a si mismo de administrador por error dandose de baja.
        if (claveNombre(nombre) === claveNombre(quienCambia)) {
          return { ok: false, error: "No te podés dar de baja a vos mismo." };
        }
        hoja.getRange(r, 7).setValue("NO");
        var bajados = darDeBajaTelefonos_(chacra, nombre);
        aviso = bajados ? plural_(bajados, "teléfono dejó", "teléfonos dejaron") +
                          " de poder cargar." : "";
      } else if (c.accion === "reactivar") {
        hoja.getRange(r, 7).setValue("SÍ");
        aviso = "Sus teléfonos viejos siguen de baja: generale un código nuevo.";
      } else {
        return { ok: false, error: "No sé hacer «" + c.accion + "»." };
      }
      hoja.getRange(r, 8, 1, 2).setValues([[new Date(), quienCambia || ""]]);
    }
    olvidarEquipo_(chacra);
    return { ok: true, aviso: aviso };
  } finally {
    lock.releaseLock();
  }
}

function plural_(n, uno, varios) { return n + " " + (n === 1 ? uno : varios); }

// Los telefonos de esa persona en esa chacra quedan en NO, y se olvida su
// acceso recordado para que la baja corra en el acto y no a los dos minutos.
function darDeBajaTelefonos_(chacra, nombre) {
  var hoja = SpreadsheetApp.openById(PLANILLA_ACCESOS_ID).getSheetByName("Dispositivos");
  if (!hoja || hoja.getLastRow() < 2) return 0;
  var filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, DISPOSITIVOS_ENCABEZADOS.length).getValues();
  var cache = CacheService.getScriptCache();
  var n = 0;
  for (var i = 0; i < filas.length; i++) {
    if (String(filas[i][1] || "").toLowerCase() !== chacra) continue;
    if (claveNombre(filas[i][2]) !== claveNombre(nombre) || !siNo_(filas[i][3])) continue;
    hoja.getRange(i + 2, 4).setValue("NO");
    if (filas[i][7]) cache.remove("acceso_" + String(filas[i][7]).slice(0, 40) + "_" + chacra);
    n++;
  }
  return n;
}

// Un codigo de invitacion para alguien del equipo: va a la hoja Invitaciones
// con su nombre en "Para quién", que es el que queda al activar. Mismo formato
// que tools/crear_invitaciones.py (TICA-4F2K).
function nuevoCodigo(chacra, nombre, quienCambia) {
  chacra = String(chacra || "").toLowerCase();
  var m = deEquipo_(chacra, nombre);
  if (!m) return { ok: false, error: "«" + nombre + "» no está en el equipo." };
  if (!m.activo) return { ok: false, error: m.nombre + " está dado de baja: reactivalo primero." };
  var codigo = chacra.toUpperCase().slice(0, 5) + "-" + alAzar(4);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    hojaAccesos("Invitaciones", INVITACIONES_ENCABEZADOS)
      .appendRow([codigo, chacra, m.nombre, "Libre", new Date(), "", ""]);
  } finally {
    lock.releaseLock();
  }
  return { ok: true, codigo: codigo, nombre: m.nombre };
}

// ---------- Equipo → planilla de horas de Tica (etapa 3, 01/12) ----------
//
// bioma-db calcula lo que cobra cada uno con dos hojas de la planilla de horas:
//   Config              la tarifa de HOY (tabla Trabajador · Tarifa · Rol)
//   Cambios de tarifa   cada aumento con su fecha: las horas anteriores se
//                       siguen pagando con la tarifa vieja
// Si se cambia Config sin anotar el cambio, se recalcula la temporada entera.
// Por eso desde la pantalla Equipo las dos se escriben JUNTAS, en el mismo
// paso, y nunca una sola.
//
// Reglas:
//   · Una persona nueva se inserta DEBAJO de la ultima de la tabla de Config:
//     "Resumen General de Horas" la lee con formulas fila por fila, y un
//     renglon metido en el medio le correria las referencias.
//   · Una baja NO toca Config: si se le debe plata, bioma-db necesita su
//     tarifa (sin ella cobraria la de defecto, $10.000).
//   · El nombre se escribe como esta en Config si ya figura ahi.
var HOJA_CAMBIOS_TARIFA = "Cambios de tarifa";
var CAMBIOS_TARIFA_ENCABEZADOS = ["Trabajador", "Desde", "Tarifa anterior ($/h)",
                                  "Tarifa nueva ($/h)", "Nota"];

// La tabla de Config: la fila que dice "Trabajador" y "Tarifa", y debajo las
// personas hasta el primer renglon vacio.
function tablaConfigHoras_(hoja) {
  var v = hoja.getDataRange().getValues();
  for (var i = 0; i < v.length && i < 40; i++) {
    var cN = -1, cT = -1, cR = -1;
    for (var c = 0; c < v[i].length; c++) {
      var k = claveNombre(v[i][c]);
      if (cN < 0 && k.indexOf("trabajador") === 0) cN = c;
      if (cT < 0 && k.indexOf("tarifa") > -1) cT = c;
      if (cR < 0 && k.indexOf("rol") === 0) cR = c;
    }
    if (cN < 0 || cT < 0) continue;
    var personas = [];
    for (var j = i + 1; j < v.length; j++) {
      var n = String(v[j][cN] || "").trim();
      if (!n) break;
      personas.push({ fila: j + 1, nombre: n, tarifa: Number(v[j][cT]) || 0 });
    }
    return { cNombre: cN + 1, cTarifa: cT + 1, cRol: cR > -1 ? cR + 1 : 0, personas: personas,
             ultima: personas.length ? personas[personas.length - 1].fila : i + 1 };
  }
  return null;
}

function configDeHoras_() {
  var hoja = SpreadsheetApp.openById(PLANILLA_HORAS_TICA).getSheetByName("Config");
  if (!hoja) throw new Error("La planilla de horas no tiene la hoja Config.");
  var t = tablaConfigHoras_(hoja);
  if (!t) throw new Error("No encontré la tabla Trabajador / Tarifa en Config de la planilla de horas.");
  t.hoja = hoja;
  t.buscar = function (nombre) {
    for (var i = 0; i < t.personas.length; i++) {
      if (claveNombre(t.personas[i].nombre) === claveNombre(nombre)) return t.personas[i];
    }
    return null;
  };
  return t;
}

// Alta: la suma a Config con su tarifa y su rol. Si ya estaba, no la pisa.
// Devuelve el texto para el aviso.
function anotarEnConfigDeHoras_(nombre, tarifa, rol) {
  var t = configDeHoras_();
  var ya = t.buscar(nombre);
  if (ya) {
    if (ya.tarifa === tarifa) return "Ya estaba en Config de la planilla de horas con $" + tarifa + ".";
    return "⚠ Ya estaba en Config de la planilla de horas con $" + ya.tarifa +
           ", y eso no se cambió. Si cobra distinto, usá «Cambiar tarifa».";
  }
  t.hoja.insertRowAfter(t.ultima);
  var r = t.ultima + 1;
  t.hoja.getRange(r, t.cNombre).setValue(nombre);
  t.hoja.getRange(r, t.cTarifa).setValue(tarifa);
  if (t.cRol && rol) t.hoja.getRange(r, t.cRol).setValue(rol);
  return "Anotado en Config de la planilla de horas con $" + tarifa + ".";
}

// El rol tambien esta en Config ("Rol / Notas"): se mantiene igual. Sin
// drama si no esta: es informativo.
function rolEnConfigDeHoras_(nombre, rol) {
  try {
    var t = configDeHoras_();
    var p = t.buscar(nombre);
    if (p && t.cRol) t.hoja.getRange(p.fila, t.cRol).setValue(rol || "");
  } catch (e) { /* el rol no cambia lo que cobra nadie */ }
}

function cambiosDeTarifaHoja_() {
  var libro = SpreadsheetApp.openById(PLANILLA_HORAS_TICA);
  var h = libro.getSheetByName(HOJA_CAMBIOS_TARIFA);
  if (!h) {
    h = libro.insertSheet(HOJA_CAMBIOS_TARIFA);
    h.getRange(1, 1, 1, CAMBIOS_TARIFA_ENCABEZADOS.length).setValues([CAMBIOS_TARIFA_ENCABEZADOS])
     .setFontWeight("bold");
    h.setFrozenRows(1);
  }
  return h;
}

function fechaDesdeTexto_(iso) {
  var m = String(iso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

function textoFecha_(d) {
  return Utilities.formatDate(d, Session.getScriptTimeZone(), "dd/MM/yyyy");
}

// Cambio de tarifa con fecha: Config pasa a la nueva y "Cambios de tarifa"
// anota desde cuando, con la anterior. Asi las horas de antes no cambian.
// Devuelve { tarifa, aviso } o lanza un error con el motivo.
function cambiarTarifaEnHoras_(nombre, nueva, desdeIso, quien) {
  var desde = fechaDesdeTexto_(desdeIso);
  if (!desde) throw new Error("Falta desde qué día rige la tarifa nueva.");
  if (!(nueva > 0)) throw new Error("Poné la tarifa nueva.");

  var t = configDeHoras_();
  var p = t.buscar(nombre);
  if (!p) throw new Error(nombre + " no está en Config de la planilla de horas.");
  if (!(p.tarifa > 0)) throw new Error(nombre + " no tiene tarifa en Config: ponela a mano primero.");
  // Config ya dice eso: lo que cobra no cambia, asi que no se anota ningun
  // cambio (seria un aumento que no existio). Solo se corrige Equipo (01/12:
  // Jota figuraba $8.000 en Equipo y $10.000 en Config).
  if (p.tarifa === nueva) {
    return { tarifa: nueva, igual: true,
             aviso: "En Config ya cobraba $" + nueva + ": solo se corrigió la hoja Equipo, " +
                    "sin anotar un cambio de tarifa." };
  }

  // Un cambio con fecha anterior a otro ya anotado desordenaria la historia:
  // la "anterior" de uno no coincidiria con la "nueva" del otro.
  var h = cambiosDeTarifaHoja_();
  if (h.getLastRow() >= 2) {
    var filas = h.getRange(2, 1, h.getLastRow() - 1, 2).getValues();
    for (var i = 0; i < filas.length; i++) {
      if (claveNombre(filas[i][0]) !== claveNombre(nombre)) continue;
      var otra = filas[i][1] instanceof Date ? filas[i][1] : fechaDesdeTexto_(filas[i][1]);
      if (otra && otra.getTime() >= desde.getTime()) {
        throw new Error("Ya hay un cambio de tarifa de " + p.nombre + " desde el " + textoFecha_(otra) +
                        ". Uno nuevo tiene que ser posterior; para corregir aquel, editá la hoja " +
                        "«Cambios de tarifa».");
      }
    }
  }

  var r = h.getLastRow() + 1;
  h.getRange(r, 1, 1, 5).setValues([[p.nombre, desde, p.tarifa, nueva,
                                     "desde AMA" + (quien ? " · " + quien : "")]]);
  h.getRange(r, 2).setNumberFormat("dd/mm/yyyy");
  h.getRange(r, 3, 1, 2).setNumberFormat('"$"#,##0');
  t.hoja.getRange(p.fila, t.cTarifa).setValue(nueva);

  return { tarifa: nueva,
           aviso: "Desde el " + textoFecha_(desde) + " cobra $" + nueva + "; lo trabajado antes sigue a $" +
                  p.tarifa + ". AMA Economía lo toma en la próxima importación de horas." };
}

// ---------- A que planilla escribe cada chacra ----------

// La chacra que vive en la planilla del script: es la unica que no necesita
// figurar en la propiedad CHACRAS.
var CHACRA_DE_ESTA_PLANILLA = "tica";

function mapaDeChacras_() {
  try {
    return JSON.parse(PropertiesService.getScriptProperties().getProperty("CHACRAS") || "{}");
  } catch (err) { return {}; }
}

function chacraExiste_(chacra) {
  var c = String(chacra || "").trim().toLowerCase();
  return !!c && (c === CHACRA_DE_ESTA_PLANILLA || !!mapaDeChacras_()[c]);
}

// Un codigo que no esta en CHACRAS ya no cae en la planilla de Tica (21/12):
// asi, una invitacion de una chacra sin registrar o un error de tipeo en una
// herramienta (sembrar_config.py vgea) no escriben en la planilla equivocada.
function planillaDe(chacra) {
  var c = String(chacra || "").trim().toLowerCase();
  var id = mapaDeChacras_()[c];
  if (id) return SpreadsheetApp.openById(id);
  if (c === CHACRA_DE_ESTA_PLANILLA) return SpreadsheetApp.getActiveSpreadsheet();
  throw new Error(c ? "No existe la chacra «" + c + "»." : "Falta la chacra.");
}

function chacrasConocidas() {
  try {
    return Object.keys(JSON.parse(
      PropertiesService.getScriptProperties().getProperty("CHACRAS") || "{}"));
  } catch (err) { return []; }
}

// ---------- Las chacras: cuales hay y como se llaman (21/12) ----------
//
// La hoja "Chacras" de la planilla de accesos dice el nombre de cada chacra.
// Antes la lista estaba escrita en la app (js/base.js) y sumar una chacra
// obligaba a publicar la app. Ahora la app se entera por el servicio: al
// canjear el codigo y con la configuracion. El id de cada planilla sigue en la
// propiedad CHACRAS; la columna Planilla es solo el enlace, para abrirla a mano.
var CHACRAS_ENCABEZADOS = ["Código", "Nombre", "Alta", "Administrador inicial", "Planilla"];

// Con que se llena la hoja la primera vez: las seis que ya estaban.
var NOMBRES_INICIALES = {
  tica: "Chacra Tica", milpa: "La Milpa", focoverde: "Foco Verde",
  huerma: "Huerma", huertota: "La Huertota", tierralinda: "Tierra Linda",
};

function hojaChacras_() {
  var hoja = hojaAccesos("Chacras", CHACRAS_ENCABEZADOS);
  if (hoja.getLastRow() < 2) {
    var codigos = chacrasConocidas();
    if (codigos.indexOf(CHACRA_DE_ESTA_PLANILLA) < 0) codigos.unshift(CHACRA_DE_ESTA_PLANILLA);
    var filas = codigos.map(function (c) {
      return [c, NOMBRES_INICIALES[c] || c, "", "", ""];
    });
    if (filas.length) hoja.getRange(2, 1, filas.length, CHACRAS_ENCABEZADOS.length).setValues(filas);
  }
  return hoja;
}

// { codigo: nombre }, recordado diez minutos.
function nombresDeChacras_() {
  var cache = CacheService.getScriptCache();
  var guardado = cache.get("chacras_nombres");
  if (guardado) { try { return JSON.parse(guardado); } catch (e) { /* se vuelve a leer */ } }
  var nombres = {};
  var hoja = hojaChacras_();
  if (hoja.getLastRow() >= 2) {
    hoja.getRange(2, 1, hoja.getLastRow() - 1, 2).getValues().forEach(function (f) {
      var c = String(f[0] || "").trim().toLowerCase();
      if (c) nombres[c] = String(f[1] || "").trim() || c;
    });
  }
  cache.put("chacras_nombres", JSON.stringify(nombres), 600);
  return nombres;
}

// Lo que el telefono necesita saber de su chacra.
function datosDeChacra_(chacra) {
  var c = String(chacra || "").trim().toLowerCase();
  var nombre = c;
  try { nombre = nombresDeChacras_()[c] || NOMBRES_INICIALES[c] || c; }
  catch (e) { nombre = NOMBRES_INICIALES[c] || c; }
  return { codigo: c, nombre: nombre, horasAparte: c === CHACRA_CON_HORAS_APARTE };
}

// Dar de alta una chacra en un solo paso (tools/alta_chacra.py, con la clave
// de administracion). Con probar=1 revisa todo y no crea nada.
//   1. crea la planilla "AMA Producción · <nombre>" en el Drive del script
//   2. la anota en la propiedad CHACRAS (no hace falta Nueva version: las
//      propiedades se leen en cada pedido)
//   3. suma la fila en la hoja Chacras
//   4. pone al administrador en Equipo
//   5. deja su invitacion en Invitaciones y devuelve el codigo
// Si algo falla a mitad de camino, la respuesta dice que pasos se hicieron.
function altaDeChacra(p) {
  var codigo = String(p.codigo || "").trim().toLowerCase();
  var nombre = String(p.nombre || "").trim().replace(/\s+/g, " ");
  var admin = String(p.admin || "").trim().replace(/\s+/g, " ");

  if (!/^[a-z][a-z0-9]{2,14}$/.test(codigo)) {
    return { ok: false, error: "El código de la chacra va en minúsculas, sin espacios ni tildes, " +
             "de 3 a 15 letras o números (ej: vega, lavega2)." };
  }
  if (nombre.length < 2 || nombre.length > 40) return { ok: false, error: "Falta el nombre de la chacra (hasta 40 letras)." };
  if (!admin || admin.length > 40) return { ok: false, error: "Falta el nombre del administrador (hasta 40 letras)." };
  if (/^(trabajador|operador|encargado|integrante|persona|nombre|admin)\s*\d*$/i.test(admin)) {
    return { ok: false, error: "Poné el nombre de la persona, no «" + admin + "»." };
  }
  if (chacraExiste_(codigo)) return { ok: false, error: "Ya hay una chacra con el código «" + codigo + "»." };

  var nombres = nombresDeChacras_();
  var avisos = [];
  for (var c in nombres) {
    if (claveNombre(nombres[c]) === claveNombre(nombre)) {
      return { ok: false, error: "Ya hay una chacra que se llama «" + nombres[c] + "» (" + c + ")." };
    }
    if (c.slice(0, 5) === codigo.slice(0, 5)) {
      avisos.push("Sus códigos de invitación empiezan igual que los de «" + nombres[c] +
                  "» (" + codigo.toUpperCase().slice(0, 5) + "-). Funciona igual, pero se " +
                  "pueden confundir al leerlos.");
    }
  }
  var titulo = "AMA Producción · " + nombre;
  if (p.probar === "1") {
    return { ok: true, probar: true, codigo: codigo, nombre: nombre, admin: admin,
             planilla: titulo, avisos: avisos };
  }

  var hecho = [];
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    if (chacraExiste_(codigo)) return { ok: false, error: "Ya hay una chacra con el código «" + codigo + "»." };

    var libro = SpreadsheetApp.create(titulo);
    hecho.push("planilla creada: " + libro.getUrl());

    var props = PropertiesService.getScriptProperties();
    var mapa = mapaDeChacras_();
    mapa[codigo] = libro.getId();
    props.setProperty("CHACRAS", JSON.stringify(mapa));
    hecho.push("anotada en la propiedad CHACRAS");

    hojaChacras_().appendRow([codigo, nombre, new Date(), admin, libro.getUrl()]);
    CacheService.getScriptCache().remove("chacras_nombres");
    hecho.push("fila en la hoja Chacras");

    hojaAccesos("Equipo", EQUIPO_ENCABEZADOS)
      .appendRow([admin, codigo, "Administrador", "SÍ", "", "", "SÍ", new Date(), "alta de la chacra"]);
    olvidarEquipo_(codigo);
    hecho.push(admin + " de administrador en Equipo");

    var invitacion = codigo.toUpperCase().slice(0, 5) + "-" + alAzar(4);
    hojaAccesos("Invitaciones", INVITACIONES_ENCABEZADOS)
      .appendRow([invitacion, codigo, admin, "Libre", new Date(), "", ""]);
    hecho.push("invitación " + invitacion);

    return { ok: true, codigo: codigo, nombre: nombre, admin: admin, invitacion: invitacion,
             planilla: libro.getUrl(), avisos: avisos, hecho: hecho };
  } catch (err) {
    return { ok: false, error: "Se cortó el alta: " + err, hecho: hecho };
  } finally {
    lock.releaseLock();
  }
}

// ---------- Entradas del servicio ----------

// Todo va envuelto: si algo falla, Apps Script devuelve una pagina HTML de
// error que no dice nada. Asi al menos vuelve el motivo en el JSON.
function doGet(e) {
  try {
    return atender((e && e.parameter) || {});
  } catch (err) {
    return respuesta({ ok: false, error: String(err), donde: "doGet" });
  }
}

function atender(p) {
  var chacra = p.chacra || "";

  // Canjear el codigo de invitacion por la credencial de este telefono.
  if (p.canjear) {
    return respuesta(canjearInvitacion(chacra, p.canjear, p.persona || "", p.dispositivo || "",
                                       p.porcodigo === "1"));
  }

  // El panel y exportar son cosa de la administracion: van con la clave de
  // admin, que solo esta en las herramientas de escritorio de Martin.
  if (p.panel || p.exportar || p.diagfechas || p.lugares || p.lugaresverificados || p.altachacra) {
    if (!esAdmin(p.clave)) return respuesta(rechazo("Esto es solo para la administración."));
    // Sumar una chacra en un solo paso (tools/alta_chacra.py, 21/12).
    if (p.altachacra) return respuesta(altaDeChacra(p));
    // Corregir los lugares registrados despues de partir o renombrar sectores
    // (tools/corregir_sectores.py). Sin aplicar=1 solo dice que cambiaria.
    if (p.lugares) return respuesta(corregirLugares(chacra, JSON.parse(p.lugares), p.aplicar === "1"));
    // Llevar Trasplantes y Siembras al lugar verificado en el mapa
    // (tools/corregir_bancales.py, 07/12). Sin aplicar=1 solo dice que cambiaria.
    if (p.lugaresverificados) return respuesta(corregirSegunLoVerificado(chacra, p.aplicar === "1", p.solo === "espejo"));
    if (p.diagfechas) return respuesta(diagnosticoFechas());
    if (p.panel) return respuesta(actualizarPanel(chacra));
    return respuesta({ ok: true, hoja: p.exportar, filas: exportarHoja(chacra, p.exportar) });
  }

  // La proyeccion la pide el servidor de AMA Economia, no un telefono: no tiene
  // credencial de dispositivo sino una clave propia que solo abre esto.
  if (p.proyeccion) {
    if (!esAdmin(p.clave) && !tokenDeProyeccionValido(chacra, p.token)) {
      return respuesta(rechazo("Esta clave no abre la proyección de esta chacra."));
    }
    return respuesta(proyeccionDe(chacra));
  }

  // El stock de la chacra para armar la oferta de la semana en AMA Economia
  // (31/10). Lo pide el mismo servidor y con la misma clave que la proyeccion.
  // Sale sin quien relevo ni quien cargo: alla no hace falta saberlo.
  if (p.stockcomercial) {
    if (!esAdmin(p.clave) && !tokenDeProyeccionValido(chacra, p.token)) {
      return respuesta(rechazo("Esta clave no abre el stock de esta chacra."));
    }
    return respuesta(stockParaComercializar(chacra, p.fecha));
  }

  // Todo lo que entregue datos de una chacra exige credencial de esa chacra.
  // La clave de administracion tambien sirve: es la que usan las herramientas
  // de escritorio, que no tienen un telefono asociado.
  if (p.config || p.resumen || p.tareas || p.ranking || p.ultimos || p.micuenta
      || p.catalogo || p.almacigos || p.ficha || p.generaciones || p.columnas || p.stock
      || p.seguimiento || p.versiones || p.temporada || p.equipo || p.equipo_cambio
      || p.nuevocodigo) {
    var permiso = esAdmin(p.clave) ? { ok: true }
                                   : permitido(chacra, p.credencial, p.dispositivo);
    if (!permiso.ok) return respuesta(permiso);

    // Las cuentas de sueldos van con la persona del telefono, que sale de la
    // credencial: nadie puede pedir la cuenta de otro escribiendo otro nombre.
    // Con clave de admin no hay persona asociada, asi que se pide el nombre.
    if (p.micuenta) {
      var quien = permiso.persona || p.persona || "";
      if (!quien) return respuesta(rechazo("No se pudo saber de quién es este teléfono."));
      try {
        return respuesta(cuentasParaElTelefono(chacra, quien,
                                               p.refrescar && esAdmin(p.clave)));
      } catch (err) {
        return respuesta({ ok: false, error: "No se pudieron leer las cuentas: " + err });
      }
    }

    // El equipo completo, con telefonos y tarifas (30/11): solo para los
    // administradores de esa chacra. Quien es admin sale de la credencial.
    // Cambiarlo y generar codigos tambien: van en el acto, no por la cola,
    // porque quien da el alta necesita ver el codigo para pasarlo.
    if (p.equipo || p.equipo_cambio || p.nuevocodigo) {
      if (!esAdmin(p.clave) && !esAdminDeChacra(chacra, permiso.persona)) {
        return respuesta(rechazo("El equipo lo manejan solo los administradores de la chacra."));
      }
      var quienCambia = permiso.persona || (esAdmin(p.clave) ? "clave admin" : "");
      if (p.nuevocodigo) return respuesta(nuevoCodigo(chacra, p.nuevocodigo, quienCambia));
      if (p.equipo_cambio) {
        var cambio;
        try { cambio = JSON.parse(p.equipo_cambio); }
        catch (e) { return respuesta({ ok: false, error: "El cambio llegó mal escrito." }); }
        return respuesta(cambiarEquipo(chacra, cambio, quienCambia));
      }
      if (p.refrescar) olvidarEquipo_(chacra);
      return respuesta(equipoParaAdmin(chacra));
    }

    if (p.catalogo) {
      return respuesta(Object.assign({ ok: true },
        cultivosAgregados(p.refrescar && esAdmin(p.clave))));
    }

    if (p.almacigos) {
      return respuesta({ ok: true, almacigos: recordado_("almacigos", chacra, almacigosEsperando) });
    }

    if (p.ficha) {
      return respuesta(fichaDeCultivo(chacra, p.ficha));
    }

    if (p.generaciones) {
      return respuesta({ ok: true, generaciones: recordado_("plan", chacra, generacionesDelPlan) });
    }

    if (p.stock) return respuesta(stockDe(chacra, p.fecha, p.desde));

    // El tablero de Inicio (10/11): los hechos de la temporada que el telefono
    // no puede contar con sus ultimas 15 filas. Ver seguimientoDe.
    if (p.seguimiento) return respuesta(recordado_("seguimiento", chacra, seguimientoDe));

    // La temporada en el telefono (22/11): que hojas cambiaron, y una hoja
    // entera de la temporada. Ver temporadaDeHoja.
    if (p.versiones) return respuesta({ ok: true, versiones: versionesDeHojas_(chacra) });
    if (p.temporada) return respuesta(temporadaDeHoja(chacra, p.temporada));

    // Diagnostico para las herramientas: las hojas cuyas columnas no estan
    // donde el codigo las espera (ver revisarColumnas).
    if (p.columnas) {
      if (!esAdmin(p.clave)) return respuesta(rechazo("Solo con clave de administración."));
      return respuesta({ ok: true, chacra: chacra, hojas: revisarColumnas(chacra) });
    }

    if (p.config) {
      var cfg = leerConfig(chacra);
      // Nombre de la chacra y si manda las horas aparte (21/12): la app ya no
      // tiene la lista escrita, se entera por aca.
      cfg.chacra_datos = datosDeChacra_(chacra);
      // Le avisa a la app si esta chacra tiene cuentas de sueldos. Las que no,
      // ni siquiera ven la seccion.
      cfg.cuentas = !!urlCuentasDe(chacra);
      // El equipo de la hoja Equipo (30/11): solo nombre y rol de los activos,
      // para el desplegable "¿Quién trabajó?". Nunca tarifas: eso va por
      // ?equipo=1, solo para administradores. Si la hoja todavia no tiene a
      // nadie de esta chacra no viaja, y la app sigue como antes.
      try {
        var equipo = leerEquipo_(chacra).filter(function (m) { return m.activo; });
        if (equipo.length) {
          cfg.equipo = equipo.map(function (m) { return { nombre: m.nombre, rol: m.rol }; });
        }
      } catch (e) { cfg.equipo_error = String(e).slice(0, 200); }
      cfg.es_admin = esAdmin(p.clave) || esAdminDeChacra(chacra, permiso.persona);
      // Sabe dar altas, bajas y codigos (?equipo_cambio, ?nuevocodigo; 30/11).
      // Sin esto la app no muestra la pantalla Equipo.
      cfg.equipo_pantalla = true;
      // Este servicio sabe corregir y borrar registros. La app muestra los
      // botones solo si lo dice: contra una version anterior quedarian en la
      // cola, fallando para siempre.
      cfg.corregir = true;
      // Y corregir una tarea ya anotada (26/12, tipo "tareas_editar").
      cfg.tareas_editar = true;
      // Sabe guardar la configuracion de a una parte (config_plan,
      // config_sector). Contra una version anterior la app guarda entera.
      cfg.parcial = true;
      // Guarda el largo de bancal de cada sector (03/10). Contra una versión
      // anterior la app no ofrece el campo: se perdería al guardar.
      cfg.largo_por_sector = true;
      // Plan contra real (03/10): las generaciones traen su trasplante real y
      // Siembras / Trasplantes guardan la fecha planificada y el origen.
      cfg.seguimiento = true;
      // Tiene la hoja Stock y sabe responder ?stock=1 (23/10). Sin esto la
      // app no muestra la seccion: lo cargado quedaria en la cola para siempre.
      cfg.stock = true;
      // Y guarda el apuro de cada cosa relevada (22/11, columna "Apuro"). Sin
      // esto la app no ofrece el campo: se perderia al guardar.
      cfg.stock_apuro = true;
      // Y la marca de los elaborados y el tamano de los plantines (20/12,
      // columnas "Marca" y "Tamaño"). Sin esto la app no ofrece los campos.
      cfg.stock_detalle = true;
      // Sabe responder ?versiones=1 y ?temporada=<hoja> (22/11): cada
      // telefono baja la temporada entera de cada hoja y la guarda. Contra
      // una version anterior la app sigue con las ultimas 15 filas.
      cfg.copia_local = true;
      // Sabe responder ?seguimiento=1 (10/11): la cosecha semana por semana y
      // las senales de datos para revisar, para el tablero de Inicio.
      cfg.tablero = true;
      // Siembras guarda "Repetición" (11/11): resiembras y otras tandas de una
      // generacion. Contra una version anterior la app no ofrece el campo: la
      // fila se guardaria como una siembra comun.
      cfg.repeticion = true;
      // Tiene la hoja Cierres y Cosechas guarda la generacion (12/11). Sin
      // esto la app no ofrece terminar una generacion: quedaria en la cola.
      cfg.cierres = true;
      // Y el dia en que se dio por perdida (20/11, columna "Se perdió"). Sin
      // esto la app no ofrece el campo: se perderia al guardar.
      cfg.cierre_perdida = true;
      // Cosechas guarda de que sector y bancales salio (15/11). Sin esto la
      // app no ofrece el campo: se perderia al guardar.
      cfg.cosecha_lugar = true;
      // Y en atados o unidades, con su peso (20/11): Formato, Cantidad y
      // Peso unidad kg. Sin esto la app igual manda los kilos totales.
      cfg.cosecha_formato = true;
      // Las generaciones traen donde se plantaron de verdad (13/11): el mapa
      // dibuja lo plantado sobre lo planificado.
      cfg.lugar_real = true;
      // Y sabe guardar el lugar verificado en el campo (lugar_verificado).
      cfg.lugar_verificado = true;
      // Guarda las fechas de helada (seccion clima de Config) y donde crece
      // cada sector (21/12). Sin esto la app no ofrece los campos: contra una
      // version anterior se perderian al guardar la configuracion.
      cfg.guarda_clima = true;
      // Los productos que se venden, para el stock de elaborados, fruta y
      // plantines (10/11). Sin precios. Solo si la chacra tiene su planilla
      // en PRODUCTOS_PLANILLAS; si falla la lectura, la app sigue sin lista.
      try {
        var productos = productosParaStock(chacra);
        if (productos) cfg.productos = productos;
      } catch (e) { cfg.productos_error = String(e).slice(0, 200); }
      // Los encabezados de cada hoja, como los escribe este codigo. La app
      // lee los datos por esos nombres: si alguno que usa no esta, avisa en
      // vez de mostrar huecos en silencio.
      cfg.esquema = {};
      Object.keys(HOJAS).forEach(function (k) { cfg.esquema[k] = HOJAS[k].encabezados; });
      // Tica: sus horas entran por este servicio, y los nombres del equipo
      // salen de la planilla de horas, como antes los daba el script aparte.
      if (String(chacra).toLowerCase() === CHACRA_CON_HORAS_APARTE) {
        cfg.horas_por_servicio = true;
        try { cfg.nombres_horas = nombresDeHorasTica(); } catch (e) { cfg.nombres_horas = []; }
      }
      return respuesta({ ok: true, config: cfg });
    }
    if (p.resumen) return respuesta(calcularResumen(chacra));
    if (p.tareas) return respuesta({ ok: true, tareas: listaDeTareas(chacra) });
    if (p.ranking) return respuesta({ ok: true, ranking: rankingDelJuego(chacra) });
    return respuesta({ ok: true, hoja: p.ultimos,
                       filas: ultimosDeHoja(chacra, p.ultimos, Number(p.n) || 15) });
  }

  // Sin credencial solo se sabe que el servicio existe.
  var faltan = IDS_EN_PROPIEDADES.filter(function (k) { return !PROPIEDADES_[k]; });
  return respuesta({ ok: true, servicio: "AMA Producción", chacras: chacrasConocidas(),
                     alta_chacras: true, faltan: faltan, hora: new Date().toISOString() });
}

function rechazo(motivo) {
  return { ok: false, sin_permiso: true, error: motivo };
}

function doPost(e) {
  try {
    var cuerpo = JSON.parse(e.postData.contents);
    var chacra = cuerpo.chacra || "";
    var registros = cuerpo.registros || [];

    // Nada se escribe sin credencial. Antes, cualquiera con la direccion podia
    // inventar registros o borrar la configuracion de una temporada entera.
    var permiso = esAdmin(cuerpo.clave)
      ? { ok: true, fila: 0 }
      : permitido(chacra, cuerpo.credencial, cuerpo.dispositivo);
    if (!permiso.ok) return respuesta(permiso);

    var libro = planillaDe(chacra);
    var guardados = 0;

    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      // Cada uno en su propio try: si uno falla, los demas se guardan igual.
      // Antes un solo registro problematico tumbaba el lote entero, y como la
      // app no borra nada de la cola cuando la respuesta no es ok, ese telefono
      // dejaba de poder subir siembras, cosechas y tareas hasta que alguien
      // arreglara la causa. Los que fallan viajan de vuelta por id para que la
      // app los conserve y reintente, en lugar de perderlos en silencio.
      var noGuardados = [];
      // Marcar, reabrir o corregir una tarea va DESPUES de escribir las tareas
      // nuevas del lote (26/12): anotada y tildada sin señal, viajan juntas, y
      // antes la marca llegaba cuando la fila todavia no existia y se perdia.
      var SOBRE_UNA_TAREA = { tareas_hecha: marcarTareaHecha, tareas_reabrir: reabrirTarea,
                              tareas_editar: editarTarea };
      registros.forEach(function (r) {
        try {
          if (SOBRE_UNA_TAREA[r.tipo]) return;       // van al final, ver abajo
          else if (r.tipo === "config") { guardarConfig(libro, r.datos); guardados++; }
          else if (r.tipo === "puntaje") { guardarPuntaje(chacra, r); guardados++; }
          else if (r.tipo === "sugerencia") { guardarSugerencia(chacra, r); guardados++; }
          else if (r.tipo === "cultivo") { guardarCultivo(chacra, r, esAdmin(cuerpo.clave)); guardados++; }
          // Las generaciones del plan no se agregan: se pisan por id. Un plan
          // se corrige muchas veces antes de ejecutarse, y si cada correccion
          // dejara una fila nueva, la hoja terminaria con cinco versiones de
          // la misma generacion y nadie sabria cual vale.
          else if (r.tipo === "generaciones") { guardarGeneracion(libro, r); guardados++; }
          else if (r.tipo === "generacion_borrar") { borrarGeneracion(libro, r); guardados++; }
          else if (r.tipo === "lugar_verificado") { verificarLugar(libro, r); guardados++; }
          // Corregir o borrar un registro ya cargado: desde la lista de
          // "ultimos movimientos" de cada seccion.
          else if (r.tipo === "registro_editar") { corregirRegistro(chacra, libro, r, false); guardados++; }
          // La configuracion de a una parte: un cultivo del plan, o donde esta
          // un sector en el mapa. Ver cambiarPlanDeCultivo.
          else if (r.tipo === "config_plan") { cambiarPlanDeCultivo(libro, r.datos || {}); guardados++; }
          else if (r.tipo === "config_sector") { cambiarPosicionDeSector(libro, r.datos || {}); guardados++; }
          else if (r.tipo === "registro_borrar") { corregirRegistro(chacra, libro, r, true); guardados++; }
        } catch (err) {
          noGuardados.push({ id: r.id, tipo: r.tipo, error: String(err) });
        }
      });

      // Los tipos que ya atendio el bucle de arriba no vuelven a pasar por la
      // escritura por hoja: o no tienen hoja propia, o se escriben distinto.
      var SIN_HOJA = { tareas_hecha: 1, tareas_reabrir: 1, tareas_editar: 1, config: 1,
                       puntaje: 1, sugerencia: 1, cultivo: 1,
                       generaciones: 1, generacion_borrar: 1, lugar_verificado: 1,
                       registro_editar: 1, registro_borrar: 1,
                       config_plan: 1, config_sector: 1 };
      var porTipo = {};
      registros.forEach(function (r) {
        if (SIN_HOJA[r.tipo]) return;
        if (HOJAS[r.tipo]) { (porTipo[r.tipo] = porTipo[r.tipo] || []).push(r); return; }
        // Un tipo desconocido se descartaba en silencio: no entraba en
        // guardados ni en no_guardados, la respuesta salia ok, y la app lo
        // borraba de la cola dandolo por enviado. Se perdia sin que nadie se
        // enterara. Ahora vuelve por id, la app lo conserva y muestra por que.
        noGuardados.push({ id: r.id, tipo: r.tipo,
                           error: "El servicio no conoce el tipo '" + r.tipo +
                                  "'. Puede estar corriendo una version anterior." });
      });

      Object.keys(porTipo).forEach(function (tipo) {
        // Las horas de Tica van a la planilla de Bioma, pero ahora entran por
        // aca, con credencial, en vez de por el script de horas abierto.
        // Si la planilla de Bioma falla, vuelven como no guardadas y el resto
        // del lote se guarda igual.
        if (tipo === "horas" && String(chacra).toLowerCase() === CHACRA_CON_HORAS_APARTE) {
          try {
            guardados += escribirHorasDeTica(porTipo[tipo], permiso.persona);
          } catch (err) {
            porTipo[tipo].forEach(function (r) {
              noGuardados.push({ id: r.id, tipo: r.tipo, error: String(err) });
            });
          }
          return;
        }
        var def = HOJAS[tipo];
        var hoja = obtenerHoja(libro, def);
        columnasComoTexto(hoja, def);
        var existentes = idsExistentes(hoja);
        var filas = [];
        porTipo[tipo].forEach(function (r) {
          if (existentes[r.id]) return;      // reintento de algo que ya llego
          existentes[r.id] = true;
          filas.push(def.fila(r));
        });
        if (filas.length) {
          hoja.getRange(hoja.getLastRow() + 1, 1, filas.length, def.encabezados.length)
              .setValues(filas);
          guardados += filas.length;
        }
      });
      // En el orden de la cola: si la marco, la corrigio y la reabrio, vale lo ultimo.
      registros.forEach(function (r) {
        if (!SOBRE_UNA_TAREA[r.tipo]) return;
        try { SOBRE_UNA_TAREA[r.tipo](libro, r); guardados++; }
        catch (err) { noGuardados.push({ id: r.id, tipo: r.tipo, error: String(err) }); }
      });
      // Las hojas que este lote toco cambian de numero: los telefonos las
      // vuelven a bajar (ver temporadaDeHoja). Si alguno fallo, marcar de
      // mas solo cuesta una bajada.
      try { marcarHojasCambiadas_(chacra, hojasQueToca_(registros)); } catch (err) { /* no frena lo guardado */ }
    } finally {
      lock.releaseLock();
    }
    CacheService.getScriptCache().remove("resumen_" + chacra);
    // El tablero cambia con cualquier siembra, trasplante o cosecha.
    CacheService.getScriptCache().remove("seguimiento_" + String(chacra).toLowerCase());
    if (permiso.fila) marcarActividad(permiso.fila, guardados, permiso.huella);
    // El plan y los almacigos se recuerdan unos minutos (ver recordado_):
    // cualquier cosa que los cambie los borra para que el proximo pedido los
    // lea de nuevo.
    var CAMBIAN_EL_PLAN = { siembras: 1, trasplantes: 1, generaciones: 1, generacion_borrar: 1,
                            lugar_verificado: 1,
                            registro_editar: 1, registro_borrar: 1 };
    if (registros.some(function (r) { return CAMBIAN_EL_PLAN[r.tipo]; })) olvidarPlan_(chacra);
    return respuesta({ ok: true, recibidos: registros.length, guardados: guardados,
                       no_guardados: noGuardados });
  } catch (err) {
    return respuesta({ ok: false, error: String(err) });
  }
}

// ---------- Configuracion de la chacra (hoja Config) ----------
// Formato plano y legible, una fila por dato:
//   Sección | Clave | Valor 1 | Valor 2 | Valor 3
// Ejemplos:
//   chacra     | nombre    | Chacra Tica
//   temporada  | nombre    | 2026-27
//   bancal     | largo_m   | 30
//   sector     | A         | 10      | Aspersión | fila | columna | largo m
//   integrante | Marto     |
//   plan       | Lechuga   | 150     | 720
//   clima      | otono_ligera | 2027-03-06   (21/12: fechas de helada)

// Las filas de "plan" usan todos los valores:
//   plan | Lechuga | superficie m2 | kg esperados | rinde kg/m2 | lineas | distancia cm | plantas
var CONFIG_ENCABEZADOS = ["Sección", "Clave", "Valor 1", "Valor 2", "Valor 3",
                          "Valor 4", "Valor 5", "Valor 6"];
var CONFIG_COLS = CONFIG_ENCABEZADOS.length;
var CLAVES_CLIMA = ["primavera_fuerte", "primavera_ligera", "otono_ligera", "otono_fuerte",
                    "latitud", "longitud"];

function hojaConfig(libro) {
  var hoja = libro.getSheetByName("Config");
  if (!hoja) hoja = libro.insertSheet("Config");
  // El encabezado se rehace siempre: la configuracion se reescribe entera, asi
  // que no hay datos que se puedan correr de lugar.
  ponerEncabezados(hoja, CONFIG_ENCABEZADOS);
  return hoja;
}

function leerConfig(chacra) {
  return leerConfigDe(planillaDe(chacra), chacra);
}

// Igual que leerConfig, pero con la planilla ya abierta. Abrirla una sola vez
// hace toda la diferencia cuando hay que recorrer varias chacras seguidas.
function leerConfigDe(libro, chacra) {
  var hoja = libro.getSheetByName("Config");
  // La direccion de la planilla viaja con la configuracion: la app la usa para
  // el enlace "ver todo en la planilla".
  var cfg = { chacra: chacra, planilla: libro.getUrl(), temporada: {}, bancal: {},
              sectores: [], integrantes: [], areas: [], plan: [], clima: {} };
  if (!hoja || hoja.getLastRow() < 2) return cfg;

  // Las fechas la planilla las guarda como fecha de verdad, no como texto: hay
  // que devolverlas como 2026-07-07 y no como "Tue Jul 07 2026 00:00:00 GMT…".
  var tz = Session.getScriptTimeZone();
  var texto = function (v) {
    return (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || "");
  };

  hoja.getRange(2, 1, hoja.getLastRow() - 1, CONFIG_COLS).getValues().forEach(function (f) {
    var seccion = String(f[0]), clave = String(f[1]);
    if (!seccion) return;
    if (seccion === "chacra") cfg[clave] = texto(f[2]);
    else if (seccion === "temporada") cfg.temporada[clave] = texto(f[2]);
    else if (seccion === "bancal") cfg.bancal[clave] = Number(f[2]) || 0;
    else if (seccion === "sector") {
      /* Fila y columna dicen donde esta el sector en el lienzo del mapa, en
         pasos de 25 px: columna = x / 25 + 1, fila = y / 25 + 1 (desde el
         28/09; antes eran fila y columna de una grilla, que nadie llego a
         usar). 0 = nunca se acomodo: el mapa lo pone solo. */
      // Valor 5: el largo de sus bancales, si no es el de la chacra (03/10).
      // Valor 6: donde crece (21/12): Campo, Invernadero, Macrotúnel o Túnel
      // bajo. Vacío = campo.
      cfg.sectores.push({ sector: clave, bancales: Number(f[2]) || 0,
                          tipo_riego: String(f[3] || ""),
                          fila: Number(f[4]) || 0, columna: Number(f[5]) || 0,
                          largo_m: Number(f[6]) || "", lugar: String(f[7] || "") });
    }
    // Las fechas de helada de la chacra (21/12). Valen el dia y el mes: el
    // año es el de la temporada en que se cargaron.
    else if (seccion === "clima") cfg.clima[clave] = texto(f[2]);
    else if (seccion === "integrante") cfg.integrantes.push(clave);
    // "proyecto" es como se llamaba antes: las filas viejas se siguen leyendo.
    else if (seccion === "area" || seccion === "proyecto") {
      cfg.areas.push({
        nombre: clave, tipo: String(f[2] || ""), estado: String(f[3] || "activo"),
        actividades: String(f[4] || "").split(";").map(function (a) { return a.trim(); })
                     .filter(function (a) { return a; }),
      });
    }
    else if (seccion === "plan") {
      cfg.plan.push({ cultivo: clave, superficie_m2: Number(f[2]) || 0,
                      cosecha_esperada_kg: Number(f[3]) || 0,
                      rinde_kg_m2: Number(f[4]) || 0, lineas: Number(f[5]) || 0,
                      distancia_cm: Number(f[6]) || 0, plantas: Number(f[7]) || 0 });
    }
  });
  return cfg;
}

// Se reescribe entera: la app siempre manda la configuracion completa. Por eso
// antes se guarda una copia: si algo llega mal —o alguien manda una vacia— la
// anterior queda a un clic, sin depender del historial de Google.
function respaldarConfig(libro) {
  try {
    var hoja = libro.getSheetByName("Config");
    if (!hoja || hoja.getLastRow() < 2) return;

    var vieja = libro.getSheetByName("Config anterior");
    if (vieja) libro.deleteSheet(vieja);
    var copia = hoja.copyTo(libro).setName("Config anterior");
    copia.hideSheet();
  } catch (err) { /* si no se puede respaldar, igual se guarda la nueva */ }
}

function guardarConfig(libro, cfg) {
  respaldarConfig(libro);
  var hoja = hojaConfig(libro);
  var filas = [];
  var vacios = function (fila) {                 // completa hasta CONFIG_COLS
    while (fila.length < CONFIG_COLS) fila.push("");
    return fila;
  };

  filas.push(vacios(["chacra", "nombre", cfg.nombre || ""]));
  ["nombre", "inicio", "fin"].forEach(function (k) {
    filas.push(vacios(["temporada", k, (cfg.temporada || {})[k] || ""]));
  });
  ["largo_m", "ancho_m", "pasillo_m", "n_bancales"].forEach(function (k) {
    filas.push(vacios(["bancal", k, (cfg.bancal || {})[k] || 0]));
  });
  (cfg.sectores || []).forEach(function (s) {
    filas.push(vacios(["sector", s.sector, s.bancales || 0, s.tipo_riego || "",
                       s.fila || 0, s.columna || 0, Number(s.largo_m) || "", s.lugar || ""]));
  });
  // Lista fija: lo que no esta aca no se guarda. Latitud y longitud todavia
  // no las usa la app (seran para el pronostico); se guardan desde ya para no
  // pedir otra Nueva version.
  CLAVES_CLIMA.forEach(function (k) {
    var v = (cfg.clima || {})[k];
    if (v) filas.push(vacios(["clima", k, v]));
  });
  (cfg.integrantes || []).forEach(function (n) {
    filas.push(vacios(["integrante", n]));
  });
  // Solo las areas propias de la chacra. Las seis estandar viven en la app,
  // iguales para todos, asi que no se guardan aca ni se pueden editar.
  (cfg.areas || cfg.proyectos || []).forEach(function (a) {
    filas.push(vacios(["area", a.nombre, a.tipo || "", a.estado || "activo",
                       (a.actividades || []).join("; ")]));
  });
  (cfg.plan || []).forEach(function (p) {
    filas.push(vacios(["plan", p.cultivo, p.superficie_m2 || 0, p.cosecha_esperada_kg || 0,
                       p.rinde_kg_m2 || 0, p.lineas || 0, p.distancia_cm || 0, p.plantas || 0]));
  });

  if (hoja.getLastRow() > 1) {
    hoja.getRange(2, 1, hoja.getLastRow() - 1, CONFIG_COLS).clearContent();
  }
  if (filas.length) hoja.getRange(2, 1, filas.length, CONFIG_COLS).setValues(filas);
}

// ---------- Resumen de la temporada ----------

function calcularResumen(chacra) {
  var cache = CacheService.getScriptCache();
  var clave = "resumen_" + chacra;
  var guardado = cache.get(clave);
  if (guardado) return JSON.parse(guardado);

  var libro = planillaDe(chacra);
  var res = { ok: true, kg_cosechados: 0, kg_por_cultivo: {}, siembras: 0, plantines: 0,
              horas: 0, horas_por_integrante: {}, horas_por_area: {}, actualizado: new Date().toISOString() };

  var cosechas = libro.getSheetByName("Cosechas");
  if (cosechas && cosechas.getLastRow() > 1) {
    var c = cosechas.getRange(2, 4, cosechas.getLastRow() - 1, 2).getValues();  // Cultivo, Kg
    c.forEach(function (f) {
      var kg = Number(f[1]) || 0;
      res.kg_cosechados += kg;
      res.kg_por_cultivo[f[0]] = (res.kg_por_cultivo[f[0]] || 0) + kg;
    });
  }

  var siembras = libro.getSheetByName("Siembras");
  if (siembras && siembras.getLastRow() > 1) {
    var s = siembras.getRange(2, 10, siembras.getLastRow() - 1, 1).getValues();  // Plantines
    res.siembras = s.length;
    s.forEach(function (f) { res.plantines += Number(f[0]) || 0; });
  }

  sumarHoras(chacra, libro, res);

  res.kg_cosechados = Math.round(res.kg_cosechados * 100) / 100;
  res.horas = Math.round(res.horas * 100) / 100;
  cache.put(clave, JSON.stringify(res), 300);   // 5 minutos
  return res;
}

// "Choclo" y "choclos", "Hortícola" y "Horticolas": lo mismo escrito por
// personas distintas. Para comparar cultivos y areas se usa UNA regla, la misma
// que la app (claveArea en js/catalogo.js) y que las herramientas: sin tildes,
// sin mayusculas y sin la s final. Para mostrar se usa el nombre como esta.
//
// Hasta el 01/10 habia dos: esta, y claveNombre (que no saca la s) en el cruce
// de siembras con el plan, la ficha y la proyeccion. Una siembra de "Choclos"
// no marcaba sembrada una generacion de "Choclo", y la app si los juntaba.
//
// claveNombre sigue para PERSONAS: ahi la s no se saca ("Andrés", "Andre").
function claveCultivo(nombre) {
  var s = String(nombre || "").trim().toLowerCase();
  s = s.replace(/[áàä]/g, "a").replace(/[éèë]/g, "e").replace(/[íìï]/g, "i")
       .replace(/[óòö]/g, "o").replace(/[úùü]/g, "u").replace(/ñ/g, "n");
  // Cualquier otra marca sobre una letra, igual que la app.
  if (s.normalize) s = s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return s.replace(/s$/, "");
}
function claveArea(nombre) { return claveCultivo(nombre); }

// Las seis areas estandar. Viven en la app, que es donde se eligen, pero el
// servidor necesita la lista para escribir bien el nombre al agrupar: en las
// planillas viejas el area se tipeo a mano y viene de mil formas.
var AREAS_FIJAS = ["Hortícola", "Frutícola", "Fungis", "Comercialización",
                   "Administración", "Mantenimiento"];

// Diccionario clave comparable -> nombre para mostrar, armado con los proyectos
// que la chacra tiene cargados. Lo que no figure ahi se muestra como vino.
function nombresDeArea(libro, chacra) {
  var mapa = {};
  AREAS_FIJAS.forEach(function (n) { mapa[claveArea(n)] = n; });
  try {
    var cfg = leerConfigDe(libro, chacra);
    (cfg.areas || cfg.proyectos || []).forEach(function (a) {
      if (a && a.nombre) mapa[claveArea(a.nombre)] = a.nombre;
    });
  } catch (err) { /* sin configuracion se muestra el texto crudo */ }
  return mapa;
}

// Tica lee la planilla del proyecto; el resto, su propia hoja Horas.
function sumarHoras(chacra, libro, res) {
  try {
    var hoja = null, colNombre = 3, colHoras = 4, colProyecto = 7;
    if (String(chacra).toLowerCase() === CHACRA_CON_HORAS_APARTE) {
      var hojas = SpreadsheetApp.openById(PLANILLA_HORAS_TICA).getSheets();
      for (var i = 0; i < hojas.length; i++) {
        if (hojas[i].getName().indexOf("Respuestas de formulario") === 0) { hoja = hojas[i]; break; }
      }
    } else {
      hoja = libro.getSheetByName("Horas");
      colNombre = 4; colHoras = 5; colProyecto = 7;
    }
    if (!hoja || hoja.getLastRow() < 2) return;

    var nombres = nombresDeArea(libro, chacra);
    var ancho = colProyecto - colNombre + 1;
    var filas = hoja.getRange(2, colNombre, hoja.getLastRow() - 1, ancho).getValues();
    var iHoras = colHoras - colNombre, iProyecto = colProyecto - colNombre;
    filas.forEach(function (f) {
      var quien = String(f[0]).trim();
      var n = Number(f[iHoras]) || 0;
      if (!quien || !n) return;
      res.horas += n;
      res.horas_por_integrante[quien] = (res.horas_por_integrante[quien] || 0) + n;
      // Los registros anteriores a los proyectos no tienen ninguno: se agrupan
      // aparte para que el total por proyecto siga cerrando con el total.
      var crudo = String(f[iProyecto] || "").trim();
      var proy = crudo ? (nombres[claveArea(crudo)] || crudo) : "Sin área";
      res.horas_por_area[proy] = (res.horas_por_area[proy] || 0) + n;
    });
  } catch (err) {
    res.horas_error = String(err);
  }
}

// ---------- Tareas ----------

function marcarTareaHecha(libro, r) {
  var hoja = libro.getSheetByName(HOJAS.tareas.nombre);
  if (!hoja || hoja.getLastRow() < 2) return;
  var ids = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) !== String(r.datos.tarea_id)) continue;
    var fila = i + 2;
    if (String(hoja.getRange(fila, 8).getValue()) === "Hecha") return;
    hoja.getRange(fila, 8).setValue("Hecha");
    hoja.getRange(fila, 11, 1, 2).setValues([[r.datos.hecha_el || "", r.datos.hecha_por || ""]]);
    return;
  }
}

// Alguien se arrepintio: la tarea vuelve a estar pendiente.
function reabrirTarea(libro, r) {
  var hoja = libro.getSheetByName(HOJAS.tareas.nombre);
  if (!hoja || hoja.getLastRow() < 2) return;
  var ids = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) !== String(r.datos.tarea_id)) continue;
    var fila = i + 2;
    hoja.getRange(fila, 8).setValue("Pendiente");
    hoja.getRange(fila, 11, 1, 2).setValues([["", ""]]);
    return;
  }
}

// Corregir una tarea ya anotada (26/12). Toca solo lo que se corrige: el
// estado, la temporada y quien la cargo quedan. Como en los demas registros,
// la fila como estaba queda copiada en la hoja Cambios.
function editarTarea(libro, r) {
  var d = r.datos || {};
  if (!String(d.tarea || "").trim() || !d.fecha) throw new Error("A la corrección le falta la tarea o la fecha.");
  var def = HOJAS.tareas;
  var hoja = libro.getSheetByName(def.nombre);
  if (!hoja || hoja.getLastRow() < 2) return;
  var ids = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) !== String(d.tarea_id)) continue;
    var fila = i + 2;
    var antes = hoja.getRange(fila, 1, 1, def.encabezados.length).getValues()[0];
    var obj = {};
    def.encabezados.forEach(function (c, j) { obj[c] = antes[j]; });
    anotarCambio(libro, def.nombre, d.tarea_id, "corregido", r.dispositivo, obj);
    // 3 Área · 4 Para cuándo · 5 Tarea · 6 Importancia · 7 Personas
    hoja.getRange(fila, 3, 1, 5).setValues([[d.area || "", d.fecha, d.tarea,
      d.importancia || "Media", Number(d.personas) || 1]]);
    // 9 Quién la toma · 10 Anotó
    hoja.getRange(fila, 9, 1, 2).setValues([[d.asignada || "", d.creada_por || ""]]);
    // 11 Hecha el · 12 Hecha por, solo si ya estaba hecha.
    if (String(antes[7]) === "Hecha" && d.hecha_el) {
      hoja.getRange(fila, 11, 1, 2).setValues([[d.hecha_el, d.hecha_por || ""]]);
    }
    return;
  }
}

function listaDeTareas(chacra) {
  var hoja = planillaDe(chacra).getSheetByName(HOJAS.tareas.nombre);
  if (!hoja || hoja.getLastRow() < 2) return [];
  var tz = Session.getScriptTimeZone();
  var texto = function (v) {
    return (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || "");
  };
  var lista = [];
  // Columnas: 1 Id · 3 Proyecto · 4 Para cuando · 5 Tarea · 6 Importancia
  // 7 Personas · 8 Estado · 9 Quien la toma · 10 Anoto · 11 Hecha el · 12 Hecha por
  hoja.getRange(2, 1, hoja.getLastRow() - 1, 12).getValues().forEach(function (f) {
    if (!f[0]) return;
    var estado = String(f[7] || "Pendiente");
    var hecha = estado === "Hecha";
    if (hecha && texto(f[10]) < corrimientoDias(-10)) return;
    lista.push({
      id: String(f[0]), proyecto: String(f[2] || ""), fecha: texto(f[3]),
      tarea: String(f[4]), importancia: String(f[5] || "Media"),
      personas: Number(f[6]) || 1, estado: estado, hecha: hecha,
      asignada: String(f[8] || ""), creada_por: String(f[9] || ""),
      hecha_el: texto(f[10]), hecha_por: String(f[11] || ""),
    });
  });
  return lista;
}

function corrimientoDias(dias) {
  var d = new Date();
  d.setDate(d.getDate() + dias);
  return Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd");
}

// ---------- El juego (Pac-Farm) ----------

// ---------- Panel compartido entre chacras ----------
// Se puede llamar a mano (?panel=1) o con un activador diario desde el editor.

// Con ?panel=1 se actualizan todas; con ?panel=1&chacra=tica, solo esa. Cada
// chacra va en su propio try: si una falla, las demas igual se actualizan y el
// motivo vuelve en la respuesta.
function actualizarPanel(soloChacra) {
  var libro = SpreadsheetApp.openById(PLANILLA_PANEL_ID);
  var codigos = soloChacra ? [soloChacra] : chacrasConocidas();
  var hechas = [], sinPlan = [], fallaron = {};

  codigos.forEach(function (codigo) {
    try {
      // La planilla de la chacra se abre UNA vez y se reusa: abrirla de nuevo
      // en cada cuenta hacia que el panel tardara una eternidad.
      var origen = planillaDe(codigo);
      var cfg = leerConfigDe(origen, codigo);
      if (!cfg.plan || !cfg.plan.length) { sinPlan.push(codigo); return; }
      escribirHojaDeChacra(libro, codigo, cfg, origen);
      // Tica ademas mantiene su copia local de las horas de Bioma. Va aparte:
      // si la planilla de Bioma no responde, el panel se arma igual.
      if (codigo === CHACRA_CON_HORAS_APARTE) {
        try { espejarHorasDeTica(); } catch (e) { fallaron["espejo-horas"] = String(e); }

      }
      hechas.push(codigo);
    } catch (err) {
      fallaron[codigo] = String(err);
    }
  });

  var sobrante = libro.getSheetByName("Hoja 1") || libro.getSheetByName("Sheet1");
  if (sobrante && libro.getSheets().length > 1) libro.deleteSheet(sobrante);

  return { ok: true, actualizadas: hechas, sin_plan: sinPlan, fallaron: fallaron };
}

function escribirHojaDeChacra(libro, codigo, cfg, origen) {
  var titulo = cfg.nombre || codigo;
  var hoja = libro.getSheetByName(titulo) || libro.insertSheet(titulo);
  hoja.clear();

  var m2Bancal = (cfg.bancal.largo_m || 0) * (cfg.bancal.ancho_m || 0);
  var kg = kgPorCultivo(origen);
  var siembras = siembrasPorCultivo(origen);

  var filas = cfg.plan.map(function (p) {
    var cosechado = kg[p.cultivo] || 0;
    var s = siembras[p.cultivo] || { veces: 0, plantines: 0 };
    return [
      p.cultivo,
      m2Bancal ? Math.round((p.superficie_m2 / m2Bancal) * 10) / 10 : "",
      p.superficie_m2,
      p.cosecha_esperada_kg,
      Math.round(cosechado * 100) / 100,
      p.cosecha_esperada_kg ? Math.round((cosechado / p.cosecha_esperada_kg) * 1000) / 10 : "",
      p.superficie_m2 ? Math.round((cosechado / p.superficie_m2) * 100) / 100 : "",
      s.veces, s.plantines,
    ];
  });

  var totalEsperado = 0, totalCosechado = 0, totalM2 = 0;
  cfg.plan.forEach(function (p) {
    totalEsperado += p.cosecha_esperada_kg || 0;
    totalM2 += p.superficie_m2 || 0;
    totalCosechado += kg[p.cultivo] || 0;
  });

  // Encabezado de la chacra: el resumen de un vistazo
  hoja.getRange(1, 1, 1, 2).setValues([[titulo, "temporada " + (cfg.temporada.nombre || "")]]);
  hoja.getRange(1, 1).setFontWeight("bold").setFontSize(13);
  hoja.getRange(2, 1, 1, 6).setValues([[
    "Superficie", totalM2 + " m²",
    "Esperado", Math.round(totalEsperado) + " kg",
    "Cosechado", Math.round(totalCosechado) + " kg",
  ]]);
  hoja.getRange(3, 1, 1, 2).setValues([[
    "Horas de trabajo", Math.round(horasTotales(codigo, origen) * 10) / 10]]);
  hoja.getRange(4, 1).setValue("Actualizado: " +
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm"));
  hoja.getRange(2, 1, 3, 1).setFontWeight("bold");

  ponerEncabezadosEn(hoja, 6, PANEL_ENCABEZADOS);
  if (filas.length) hoja.getRange(7, 1, filas.length, PANEL_ENCABEZADOS.length).setValues(filas);
  hoja.setFrozenRows(6);
  hoja.autoResizeColumns(1, PANEL_ENCABEZADOS.length);
}

function kgPorCultivo(origen) {
  var hoja = origen.getSheetByName("Cosechas");
  var total = {};
  if (!hoja || hoja.getLastRow() < 2) return total;
  hoja.getRange(2, 4, hoja.getLastRow() - 1, 2).getValues().forEach(function (f) {
    if (f[0]) total[f[0]] = (total[f[0]] || 0) + (Number(f[1]) || 0);
  });
  return total;
}

function siembrasPorCultivo(origen) {
  var hoja = origen.getSheetByName("Siembras");
  var total = {};
  if (!hoja || hoja.getLastRow() < 2) return total;
  // Columnas: 4 Cultivo · 10 Plantines
  hoja.getRange(2, 4, hoja.getLastRow() - 1, 7).getValues().forEach(function (f) {
    var c = f[0];
    if (!c) return;
    if (!total[c]) total[c] = { veces: 0, plantines: 0 };
    total[c].veces++;
    total[c].plantines += Number(f[6]) || 0;
  });
  return total;
}

function horasTotales(chacra, origen) {
  var res = { horas: 0, horas_por_integrante: {} };
  sumarHoras(chacra, origen, res);
  return res.horas;
}

function ponerEncabezadosEn(hoja, fila, encabezados) {
  hoja.getRange(fila, 1, 1, encabezados.length).setValues([encabezados])
      .setFontWeight("bold").setBackground("#DCE9DD");
}

// ---------- Sugerencias ----------

function guardarSugerencia(chacra, r) {
  var hoja = hojaSuelta(PLANILLA_SUGERENCIAS_ID, "Sugerencias", SUGERENCIAS_ENCABEZADOS);
  var d = r.datos;
  hoja.appendRow([r.id, chacra, String(d.quien || ""), d.fecha, String(d.texto || ""),
                  r.dispositivo || "", new Date()]);
}

// ---------- El juego (Pac-Farm) ----------

function hojaDelJuego() {
  return hojaSuelta(PLANILLA_JUEGO_ID, "Puntajes", JUEGO_ENCABEZADOS);
}

// Una hoja en una planilla que no es la de la chacra (el juego, las
// sugerencias): si la planilla esta recien creada se aprovecha su hoja vacia.
function hojaSuelta(planillaId, nombre, encabezados) {
  var libro = SpreadsheetApp.openById(planillaId);
  var hoja = libro.getSheetByName(nombre);
  if (!hoja) {
    var primera = libro.getSheets()[0];
    hoja = (libro.getSheets().length === 1 && primera.getLastRow() === 0)
      ? primera.setName(nombre)
      : libro.insertSheet(nombre);
    ponerEncabezados(hoja, encabezados);
    hoja.autoResizeColumns(1, encabezados.length);
  }
  return hoja;
}

function guardarPuntaje(chacra, r) {
  var hoja = hojaDelJuego();
  var d = r.datos;
  hoja.appendRow([r.id, chacra, String(d.jugador), Number(d.puntos) || 0,
                  Number(d.nivel) || 1, d.fecha, r.dispositivo || "", new Date()]);
}

// El mejor puntaje de cada jugador de esa chacra, de mayor a menor. Se guardan
// todas las partidas, pero en el ranking cada uno figura una sola vez.
function rankingDelJuego(chacra) {
  var hoja = SpreadsheetApp.openById(PLANILLA_JUEGO_ID).getSheetByName("Puntajes");
  if (!hoja || hoja.getLastRow() < 2) return [];
  var tz = Session.getScriptTimeZone();
  var mejores = {};

  // Columnas: 2 Chacra · 3 Jugador · 4 Puntos · 5 Nivel · 6 Fecha
  hoja.getRange(2, 2, hoja.getLastRow() - 1, 5).getValues().forEach(function (f) {
    if (String(f[0]).toLowerCase() !== String(chacra).toLowerCase()) return;
    var jugador = String(f[1]).trim();
    var puntos = Number(f[2]) || 0;
    if (!jugador) return;
    var fecha = (f[4] instanceof Date) ? Utilities.formatDate(f[4], tz, "yyyy-MM-dd")
                                       : String(f[4] || "");
    if (!mejores[jugador]) mejores[jugador] = { jugador: jugador, puntos: 0, nivel: 1,
                                                fecha: "", partidas: 0 };
    mejores[jugador].partidas++;
    if (puntos > mejores[jugador].puntos) {
      mejores[jugador].puntos = puntos;
      mejores[jugador].nivel = Number(f[3]) || 1;
      mejores[jugador].fecha = fecha;
    }
  });

  return Object.keys(mejores).map(function (k) { return mejores[k]; })
    .sort(function (a, b) { return b.puntos - a.puntos; });
}

// ---------- Los últimos movimientos de cada sección ----------
// Para que en el celular se vea lo que viene cargando todo el equipo, no solo
// lo de ese teléfono. Se leen nada más las últimas filas: no importa cuánto
// crezca la planilla, siempre pesa lo mismo.
/* Guarda una generacion del plan pisando la que ya estuviera con ese id. El
   plan se corrige muchas veces antes de ejecutarse: correr una fecha dos
   semanas, cambiar los bancales, sacar una generacion. Si cada correccion
   agregara una fila, quedarian cinco versiones de la misma y ninguna manera de
   saber cual manda. */
/* ---- El lugar plantado, verificado en el campo (13/11) ----
   Tres columnas al final de "Plan generaciones", DESPUES de las que escribe
   guardarGeneracion (que rearma solo las 14 primeras, asi que estas no las
   toca): donde esta plantada la generacion y que dia alguien lo verifico.

   Por que no se deduce de Trasplantes: en Tica, despues de partir los
   sectores, de 24 generaciones con registro y lugar en el mapa coincidian 4.
   Los bancales se habian contado mal al cargar, cada vez de una forma
   distinta, y ninguna formula lo arreglaba. Martin recorrio el campo y lo
   que vale es lo que vio. Sector y Bancales (columnas 9 y 10) siguen siendo
   EL PLAN y no cambian al verificar: queda "planificado aca, plantado alla".
   Es tambien lo que escribe La Recorrida al confirmar un bancal. */
var LUGAR_VERIFICADO = { desde: 15, encabezados: ["Sector plantado", "Bancales plantados", "Lugar verificado"] };

// r.datos: { fecha, items: [{ generacion_id, sector, bancales }] }. Un item
// con sector vacio borra la verificacion. Toca solo esas tres celdas.
function verificarLugar(libro, r) {
  var d = r.datos || {};
  var items = d.items || [];
  var hoja = libro.getSheetByName(HOJAS.generaciones.nombre);
  if (!hoja || hoja.getLastRow() < 2 || !items.length) return;
  var c = LUGAR_VERIFICADO.desde;
  if (!hoja.getRange(1, c).getValue()) {
    hoja.getRange(1, c, 1, 3).setValues([LUGAR_VERIFICADO.encabezados])
        .setFontWeight("bold").setBackground("#DCE9DD");
  }
  // Los bancales, como texto: "4, 5" a secas la planilla lo vuelve una fecha.
  hoja.getRange(1, c + 1, hoja.getMaxRows(), 1).setNumberFormat("@");
  var ids = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues();
  var fila = {};
  ids.forEach(function (x, i) { if (x[0] && !fila[String(x[0])]) fila[String(x[0])] = i + 2; });
  items.forEach(function (it) {
    var n = fila[String(it.generacion_id)];
    if (!n) return;
    var sector = String(it.sector || "").trim();
    var bancales = String(it.bancales || "").split(",")
      .map(function (b) { return parseInt(b, 10); }).filter(function (b) { return b > 0; }).join(", ");
    var vale = sector && bancales;
    hoja.getRange(n, c, 1, 3).setValues([[vale ? sector : "", vale ? bancales : "", vale ? (d.fecha || "") : ""]]);
  });
}

function guardarGeneracion(libro, r) {
  var def = HOJAS.generaciones;
  var hoja = obtenerHoja(libro, def);
  var fila = def.fila(r);
  var n = def.encabezados.length;
  var id = String((r.datos && r.datos.generacion_id) || r.id);

  /* La columna de bancales va como texto a la fuerza. Guarda listas como
     "1, 2, 3" y la planilla, librada a su criterio, las interpreta como una
     fecha: "1, 2, 3" se convertia en el 1 de febrero de 2003 y la generacion
     quedaba sin lugar asignado aunque tuviera sector. */
  hoja.getRange(1, 10, hoja.getMaxRows(), 1).setNumberFormat("@");
  // La hoja ya existia sin la columna Variedad: se le pone el encabezado.
  if (!hoja.getRange(1, n).getValue()) hoja.getRange(1, n).setValue(def.encabezados[n - 1]);

  if (hoja.getLastRow() > 1) {
    var ids = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === id) {
        hoja.getRange(i + 2, 1, 1, n).setValues([fila]);
        return;
      }
    }
  }
  hoja.getRange(hoja.getLastRow() + 1, 1, 1, n).setValues([fila]);
}

/* Saca una generacion del plan. Se borra la fila entera y no se marca como
   anulada: el plan es una intencion, no un registro historico. Lo que de
   verdad paso vive en Siembras y eso no se toca nunca. */
function borrarGeneracion(libro, r) {
  var def = HOJAS.generaciones;
  var hoja = libro.getSheetByName(def.nombre);
  if (!hoja || hoja.getLastRow() < 2) return;
  var id = String((r.datos && r.datos.generacion_id) || r.id);
  var ids = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues();
  for (var i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === id) { hoja.deleteRow(i + 2); return; }
  }
}

/* El plan de generaciones entero. Son unas ochenta filas por temporada, asi
   que viaja completo: no tiene sentido paginarlo, y el grafico las necesita
   todas para dibujar la temporada. */
function generacionesDelPlan(chacra) {
  var def = HOJAS.generaciones;
  var libro = planillaDe(chacra);
  var hoja = libro.getSheetByName(def.nombre);
  if (!hoja || hoja.getLastRow() < 2) return [];
  var tz = Session.getScriptTimeZone();
  var texto = function (v) {
    return (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || "");
  };

  /* Que una generacion este sembrada no lo dice el plan sino la hoja Siembras.
     La columna Estado es una foto del dia en que se importo el plan: si se
     sigue creyendo en ella, una generacion ya sembrada queda pidiendo que la
     siembren para siempre. Se cruza por cultivo y generacion, que es la unica
     llave que comparten las dos hojas. */
  /* Cruzar el plan con lo sembrado: manda el NUMERO DE GENERACION y la fecha
     queda de respaldo.

     Se probaron las dos reglas por separado y ninguna sola alcanza. Cruzando
     solo por fecha, una siembra de habas cargada con 29 dias de atraso quedo
     pegada a las generaciones 3 y 4 -las mas cercanas en el calendario- y la
     1, que era la que decia el registro, siguio figurando como pendiente. La
     persona habia escrito "generacion 1" y el cruce ignoraba ese dato, que es
     el unico explicito que hay.

     Asi que: si quien carga la siembra anoto la generacion, se le cree. La
     fecha solo decide cuando nadie anoto ninguna generacion de ese cultivo,
     que es el caso de los registros viejos. */
  /* DONDE SE PLANTO de verdad cada generacion (13/11): lo que dicen
     Trasplantes y, en siembra directa, Siembras. "Plan generaciones" guarda
     donde se PLANIFICO; son dos cosas, como con las fechas. El mapa dibuja lo
     plantado sobre lo planificado, y calcula con lo plantado que bancal se
     libera y cuando. Se junta por cultivo y generacion. */
  var lugares = {};
  var anotarLugar = function (llave, sector, bancal) {
    var s = String(sector || "").trim(), b = Number(bancal) || 0;
    if (!s || !b) return;
    if (!lugares[llave]) lugares[llave] = {};
    if (!lugares[llave][s]) lugares[llave][s] = {};
    lugares[llave][s][b] = true;
  };
  var lugarReal = function (llave) {
    var porSector = lugares[llave] || {};
    return Object.keys(porSector).sort().map(function (s) {
      return { sector: s, bancales: Object.keys(porSector[s]).map(Number).sort(function (a, b) { return a - b; }) };
    });
  };

  var ANTES = 10, DESPUES = 25;
  var siembras = [];
  var hs = libro.getSheetByName(HOJAS.siembras.nombre);
  if (hs && hs.getLastRow() > 1) {
    hs.getRange(2, 1, hs.getLastRow() - 1, HOJAS.siembras.encabezados.length)
      .getValues().forEach(function (f) {
        if (!f[0] || !f[3] || !f[2]) return;
        siembras.push({ id: String(f[0]), cultivo: claveCultivo(f[3]),
                        fecha: texto(f[2]), generacion: Number(f[6]) || 0,
                        resiembra: esResiembra_(f[21]) });
        // Siembra directa: la siembra ES la ida al campo, y dice el bancal.
        if (/directa/i.test(String(f[5] || ""))) {
          anotarLugar(claveCultivo(f[3]) + "|" + (Number(f[6]) || 1), f[10], f[11]);
        }
      });
  }
  /* La siembra de una generacion es la MAS TEMPRANA de las suyas, sin contar
     las resiembras (11/11). Antes era la primera fila de la hoja: el
     Zapallito G1, sembrado el 29/09 y resembrado el 30/10 porque germino
     poco, figuraba sembrado un mes tarde. Si solo hay resiembras cargadas
     (falta la original), vale la mas temprana de esas: sembrada esta. */
  var laPrimera = function (lista) {
    var originales = lista.filter(function (s) { return !s.resiembra; });
    var de = originales.length ? originales : lista;
    var mejor = null;
    de.forEach(function (s) { if (!mejor || (s.fecha && s.fecha < mejor.fecha)) mejor = s; });
    return mejor;
  };
  var resiembras = {};
  siembras.forEach(function (s) {
    if (s.resiembra && s.generacion) {
      var k = s.cultivo + "|" + s.generacion;
      resiembras[k] = (resiembras[k] || 0) + 1;
    }
  });
  // De que cultivos se anoto al menos una generacion: ahi la fecha no decide.
  var conGeneracion = {};
  siembras.forEach(function (s) {
    if (s.generacion) conGeneracion[s.cultivo] = true;
  });

  var buscarSiembra = function (cultivo, gen, cuando) {
    var k = claveCultivo(cultivo);
    var i;
    // 1) por numero de generacion, que es lo que alguien escribio a proposito
    var suyas = siembras.filter(function (s) { return s.cultivo === k && s.generacion === gen; });
    if (suyas.length) return laPrimera(suyas);
    // 2) si de este cultivo nadie anoto generacion, se cae en la fecha
    if (conGeneracion[k] || !cuando) return null;
    var objetivo = new Date(cuando + "T12:00:00").getTime();
    for (i = 0; i < siembras.length; i++) {
      if (siembras[i].cultivo !== k || !siembras[i].fecha || siembras[i].resiembra) continue;
      var d = (new Date(siembras[i].fecha + "T12:00:00").getTime() - objetivo) / 86400000;
      if (d >= -ANTES && d <= DESPUES) return siembras[i];
    }
    return null;
  };

  /* Cuando se trasplanto de verdad cada generacion (03/10). Con esto el plan
     corre solo: la barra se acomoda a la fecha real, y la cosecha se cuenta
     desde ahi. Se cruza por la siembra de origen, que es el vinculo firme; si
     el trasplante no la tiene (se puede cargar sin elegir almacigo), por
     cultivo y generacion. Si una generacion se planto en varios dias, vale el
     primero: es cuando empezo a ocupar el campo. */
  var trasplantadas = { porSiembra: {}, porGeneracion: {} };
  var ht = libro.getSheetByName(HOJAS.trasplantes.nombre);
  if (ht && ht.getLastRow() > 1) {
    ht.getRange(2, 1, ht.getLastRow() - 1, 13).getValues().forEach(function (f) {
      if (!f[0] || !f[2]) return;
      anotarLugar(claveCultivo(f[8]) + "|" + (Number(f[10]) || 1), f[11], f[12]);
      var cuando = texto(f[2]);
      var poner = function (mapa, llave) {
        if (llave && (!mapa[llave] || cuando < mapa[llave])) mapa[llave] = cuando;
      };
      poner(trasplantadas.porSiembra, String(f[3] || ""));
      poner(trasplantadas.porGeneracion, claveCultivo(f[8]) + "|" + (Number(f[10]) || 1));
    });
  }

  return hoja.getRange(2, 1, hoja.getLastRow() - 1, LUGAR_VERIFICADO.desde + 2)
    .getValues()
    .filter(function (f) { return f[0] && f[2]; })
    .map(function (f) {
      var gen = Number(f[3]) || 1;
      // Lo verificado en el campo le gana a lo que dicen los registros.
      var vSector = String(f[14] || "").trim();
      var vBancales = String(f[15] instanceof Date ? "" : f[15] || "").split(",")
        .map(function (b) { return parseInt(b, 10); }).filter(function (b) { return b > 0; });
      var verificado = vSector && vBancales.length ? (texto(f[16]) || "sin fecha") : "";
      // El dia que toca sembrar: la bandeja si va por almacigo, el bancal si
      // es siembra directa.
      var real = buscarSiembra(String(f[2]), gen, texto(f[5]) || texto(f[6]));
      var trasplantada = (real && trasplantadas.porSiembra[real.id])
        || trasplantadas.porGeneracion[claveCultivo(f[2]) + "|" + gen] || "";
      return {
        id: String(f[0]), cultivo: String(f[2]), generacion: gen,
        metodo: String(f[4] || ""), fecha_almacigo: texto(f[5]),
        fecha_campo: texto(f[6]), camas: Number(f[7]) || 0,
        sector: String(f[8] || ""),
        // Si una fila vieja quedo con la fecha que invento la planilla al leer
        // "1, 2, 3", se devuelve vacia: mejor sin lugar que con uno falso.
        // Solo una lista de numeros. Una celda que la planilla convirtio en
        // fecha, o el texto de esa fecha guardado despues, se devuelve vacia:
        // mejor sin lugar que con uno falso.
        bancales: /^\s*\d+(\s*,\s*\d+)*\s*$/.test(String(f[9] instanceof Date ? "x" : f[9] || ""))
          ? String(f[9]) : "",
        estado: String(f[10] || "Planificado"),
        // Lo que de verdad paso, calculado contra la hoja Siembras.
        sembrada: !!real,
        siembra_id: real ? real.id : "",
        sembrada_el: real ? real.fecha : "",
        // Solo en almacigo: en siembra directa la siembra ES la ida al campo.
        trasplantada_el: texto(f[5]) ? trasplantada : "",
        // Cuantas veces se resembro (11/11).
        resiembras: resiembras[claveCultivo(f[2]) + "|" + gen] || 0,
        // Donde se planto (vacio si todavia no fue al campo).
        lugar_real: verificado ? [{ sector: vSector, bancales: vBancales }]
                               : lugarReal(claveCultivo(f[2]) + "|" + gen),
        // Que dia se verifico en el campo; vacio = lo de arriba sale de los
        // registros y nadie lo confirmo.
        lugar_verificado: verificado,
        variedad: String(f[13] || ""),
      };
    });
}

/* Todo lo que la chacra hizo con UN cultivo esta temporada: sus siembras, sus
   trasplantes y sus cosechas. Es lo que alimenta la ficha del cultivo.

   Va aca y no en la app por lo de siempre: el telefono recibe las ultimas 15
   filas de cada hoja, y la ficha tiene que mirar la temporada entera. Se pide
   de a un cultivo, asi que lo que viaja es chico aunque la planilla crezca. */
function fichaDeCultivo(chacra, cultivo) {
  var libro = planillaDe(chacra);
  var k = claveCultivo(cultivo);
  var tz = Session.getScriptTimeZone();
  var texto = function (v) {
    return (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || "");
  };

  var leer = function (def, columnaCultivo, armar) {
    var hoja = libro.getSheetByName(def.nombre);
    if (!hoja || hoja.getLastRow() < 2) return [];
    return hoja.getRange(2, 1, hoja.getLastRow() - 1, def.encabezados.length)
      .getValues()
      .filter(function (f) { return f[0] && claveCultivo(f[columnaCultivo]) === k; })
      .map(armar);
  };

  var siembras = leer(HOJAS.siembras, 3, function (f) {
    return {
      id: String(f[0]), fecha: texto(f[2]), variedad: String(f[4] || ""),
      tipo: String(f[5] || ""), generacion: Number(f[6]) || 1,
      plantines: Number(f[9]) || 0, sector: String(f[10] || ""),
      bancal: String(f[11] || ""), trasplante_estimado: texto(f[12]),
      cosecha_estimada: texto(f[13]), operador: String(f[14] || ""),
      origen: String(f[18] || ""), fecha_planificada: texto(f[19]),
      diferencia_plan: f[20] === "" ? "" : Number(f[20]),
      repeticion: String(f[21] || ""),
    };
  });

  var trasplantes = leer(HOJAS.trasplantes, 8, function (f) {
    return {
      id: String(f[0]), fecha: texto(f[2]), siembra_id: String(f[3] || ""),
      dias_reales: Number(f[5]) || 0, dias_teoricos: Number(f[6]) || 0,
      diferencia: Number(f[7]) || 0, variedad: String(f[9] || ""),
      generacion: Number(f[10]) || 1, sector: String(f[11] || ""),
      bancal: String(f[12] || ""), lineas: Number(f[13]) || 0,
      distancia_cm: Number(f[14]) || 0, marco: String(f[16] || ""),
      plantines: Number(f[17]) || 0,
      fecha_planificada: texto(f[22]),
      diferencia_plan: f[23] === "" ? "" : Number(f[23]),
    };
  });

  var cosechas = leer(HOJAS.cosechas, 3, function (f) {
    return { id: String(f[0]), fecha: texto(f[2]), kg: Number(f[4]) || 0,
             operador: String(f[5] || ""), generacion: Number(f[8]) || "" };
  });

  var kg = 0;
  cosechas.forEach(function (c) { kg += c.kg; });

  return { ok: true, cultivo: cultivo, siembras: siembras,
           trasplantes: trasplantes, cosechas: cosechas,
           kg_cosechados: Math.round(kg * 100) / 100 };
}

/* Los almacigos que todavia esperan trasplante, mirando la hoja ENTERA.
   La app no puede calcularlo: solo recibe las ultimas 15 siembras, y un
   almacigo de agosto que se trasplanta en septiembre queda afuera de esa
   ventana. Es el mismo error que tenian las horas cuando se sumaban las
   ultimas diez. Lo que se cuenta sobre todo el historial se cuenta aca. */
function almacigosEsperando(chacra) {
  var libro = planillaDe(chacra);
  var siembras = libro.getSheetByName(HOJAS.siembras.nombre);
  if (!siembras || siembras.getLastRow() < 2) return [];

  // Las siembras que ya tienen trasplante salen de la lista. La hoja puede no
  // existir todavia: la primera temporada no hay ninguno.
  var hechos = {};
  var tras = libro.getSheetByName(HOJAS.trasplantes.nombre);
  if (tras && tras.getLastRow() > 1) {
    tras.getRange(2, 4, tras.getLastRow() - 1, 1).getValues()
        .forEach(function (f) { if (f[0]) hechos[String(f[0])] = true; });
  }

  var tz = Session.getScriptTimeZone();
  var texto = function (v) {
    return (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || "");
  };

  var cols = HOJAS.siembras.encabezados.length;
  return siembras.getRange(2, 1, siembras.getLastRow() - 1, cols).getValues()
    .filter(function (f) {
      return f[0] && !hechos[String(f[0])] && /alm.cigo/i.test(String(f[5] || ""));
    })
    .map(function (f) {
      return {
        Id: String(f[0]), Fecha: texto(f[2]), Cultivo: String(f[3] || ""),
        Variedad: String(f[4] || ""), Tipo: String(f[5] || ""),
        "Generación": Number(f[6]) || 1, Plantines: Number(f[9]) || 0,
        "Trasplante estimado": texto(f[12]),
        // Encargado o comprado: su fecha de siembra es teorica y el
        // trasplante no mide dias reales en bandeja.
        Origen: String(f[18] || ""),
        // Una resiembra tambien espera en bandeja: se muestra como tal.
        "Repetición": String(f[21] || ""),
      };
    });
}

// "Resiembra: Germinó poco" en la columna Repetición de Siembras.
function esResiembra_(valor) {
  return /^\s*resiembra/i.test(String(valor || ""));
}

// ---------- Seguimiento: los hechos de la temporada para el tablero ----------
//
// La temporada va del 1 de julio al 30 de junio. Sale de la fecha de inicio
// que cargo la chacra, igual que en la app (inicioDeTemporada, js/base.js); si
// no la cargo, es la temporada de hoy.
function temporadaDe_(libro, chacra) {
  var tz = Session.getScriptTimeZone();
  var hoy = Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  var inicio = "";
  try { inicio = String((leerConfigDe(libro, chacra).temporada || {}).inicio || ""); }
  catch (e) { /* sin configuracion: la temporada de hoy */ }
  var base = /^\d{4}-\d{2}/.test(inicio) ? inicio : hoy;
  var anio = Number(base.slice(0, 4));
  if (Number(base.slice(5, 7)) < 7) anio--;
  return { desde: anio + "-07-01", hasta: (anio + 1) + "-07-01", hoy: hoy };
}

/* Lo que el tablero de Inicio necesita y el telefono no puede contar (10/11):
   recibe las ultimas 15 filas de cada hoja, y esto mira la temporada entera.
   Son HECHOS, chicos: lo esperado lo calcula la app con las mismas cuentas
   que dibujan el plan, asi el tablero y el plan no pueden decir cosas
   distintas.

   - cosechas: [lunes de la semana, cultivo, kg], sumado por semana y cultivo.
     Una cosecha con el id repetido cuenta una vez (01/10: hubo duplicadas).
   - no_propias: los ids de las siembras encargadas o compradas. Su fecha de
     siembra es teorica y no sirve para medir si se sembro en fecha.
   - repetidas: generaciones con siembras separadas por mas de una semana
     (seguramente alguna era de otra generacion). No cuentan las que dicen a
     proposito que repiten la generacion (columna Repetición).
   - sembradas: por cultivo, los numeros de generacion que ya tienen siembra.
     Con esto la app propone la generacion que sigue y no deja cargar dos
     veces la misma por error, tambien en cultivos que no estan en el plan.
   - resiembras: cada resiembra, con su motivo.
   - kg_generacion: los kilos cosechados que dicen de que generacion son
     ("hakusai|1": 20); kg_sin_asignar: por cultivo, los que no lo dicen.
   - cierres: las generaciones terminadas, con su motivo y los kilos que
     dieron (hoja Cierres).
   - futuras: registros con fecha posterior a hoy (un mes mal tipeado).
   - ultimo: el ultimo dia con algo cargado en cada hoja.
   Solo cuenta lo fechado dentro de la temporada. */
function seguimientoDe(chacra) {
  var libro = planillaDe(chacra);
  var tz = Session.getScriptTimeZone();
  var t = temporadaDe_(libro, chacra);
  var texto = function (v) {
    return (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || "");
  };
  var esFecha = function (f) { return /^\d{4}-\d{2}-\d{2}$/.test(f); };
  var enTemporada = function (f) { return esFecha(f) && f >= t.desde && f < t.hasta; };
  var lunesDe = function (iso) {
    var d = new Date(iso + "T12:00:00Z");
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  };
  // Las filas de una hoja, una sola vez cada id.
  var filasDe = function (def, ancho) {
    var hoja = libro.getSheetByName(def.nombre);
    if (!hoja || hoja.getLastRow() < 2) return [];
    var vistos = {};
    return hoja.getRange(2, 1, hoja.getLastRow() - 1, ancho).getValues()
      .filter(function (f) {
        var id = String(f[0] || "");
        if (!id || vistos[id]) return false;
        vistos[id] = true;
        return true;
      });
  };

  var res = { ok: true, desde: t.desde, hasta: t.hasta, hoy: t.hoy, cosechas: [],
              kg_cosechados: 0, no_propias: [], repetidas: [], futuras: [], ultimo: {},
              sembradas: {}, resiembras: [], kg_generacion: {}, kg_sin_asignar: {}, cierres: [] };
  var anotar = function (hoja, cultivo, fecha) {
    if (fecha > t.hoy) {
      if (res.futuras.length < 20) res.futuras.push({ hoja: hoja, cultivo: cultivo, fecha: fecha });
      return false;
    }
    if (!res.ultimo[hoja] || fecha > res.ultimo[hoja]) res.ultimo[hoja] = fecha;
    return true;
  };

  // Cosechas: Id, Temporada, Fecha, Cultivo, Kg.
  var porSemana = {}, nombres = {};
  var sumar = function (mapa, llave, kg) { mapa[llave] = Math.round(((mapa[llave] || 0) + kg) * 100) / 100; };
  filasDe(HOJAS.cosechas, 9).forEach(function (f) {
    var fecha = texto(f[2]), cultivo = String(f[3] || "").trim(), kg = Number(f[4]) || 0;
    if (!cultivo || !enTemporada(fecha) || !anotar("cosechas", cultivo, fecha) || !kg) return;
    var k = claveCultivo(cultivo);
    if (!nombres[k]) nombres[k] = cultivo;
    var gen = Number(f[8]) || 0;
    if (gen) sumar(res.kg_generacion, k + "|" + gen, kg);
    else sumar(res.kg_sin_asignar, k, kg);
    var llave = lunesDe(fecha) + "|" + k;
    porSemana[llave] = (porSemana[llave] || 0) + kg;
    res.kg_cosechados += kg;
  });
  res.cosechas = Object.keys(porSemana).sort().map(function (llave) {
    var p = llave.split("|");
    return [p[0], nombres[p[1]], Math.round(porSemana[llave] * 100) / 100];
  });
  res.kg_cosechados = Math.round(res.kg_cosechados * 100) / 100;

  // Siembras: Fecha 2, Cultivo 3, Generacion 6, Origen 18.
  var porGeneracion = {};
  filasDe(HOJAS.siembras, HOJAS.siembras.encabezados.length).forEach(function (f) {
    var fecha = texto(f[2]), cultivo = String(f[3] || "").trim();
    if (!cultivo || !enTemporada(fecha)) return;
    var origen = String(f[18] || "").trim();
    var ajena = origen && origen !== "Propio";
    if (ajena) res.no_propias.push(String(f[0]));
    // La fecha de una encargada es teorica (llegada menos dias de bandeja):
    // puede caer adelante sin ser un error, y no dice cuando se cargo algo.
    if (!ajena && !anotar("siembras", cultivo, fecha)) return;
    var gen = Number(f[6]) || 0;
    if (!gen) return;
    var repite = String(f[21] || "").trim();
    if (esResiembra_(repite)) {
      res.resiembras.push({ cultivo: cultivo, generacion: gen, fecha: fecha,
                            motivo: repite.replace(/^\s*resiembra\s*:?\s*/i, "") });
      return;
    }
    var kc = claveCultivo(cultivo);
    if (!res.sembradas[kc]) res.sembradas[kc] = [];
    if (res.sembradas[kc].indexOf(gen) < 0) res.sembradas[kc].push(gen);
    // Otra tanda de la misma generacion, dicha a proposito: no es para revisar.
    if (repite) return;
    var k = claveCultivo(cultivo) + "|" + gen;
    var g = porGeneracion[k] || (porGeneracion[k] = { cultivo: cultivo, generacion: gen,
                                                      veces: 0, desde: fecha, hasta: fecha });
    g.veces++;
    if (fecha < g.desde) g.desde = fecha;
    if (fecha > g.hasta) g.hasta = fecha;
  });
  Object.keys(porGeneracion).forEach(function (k) {
    var g = porGeneracion[k];
    var dias = (new Date(g.hasta + "T12:00:00Z") - new Date(g.desde + "T12:00:00Z")) / 86400000;
    if (g.veces > 1 && dias > 7) res.repetidas.push(g);
  });

  // Cierres: Fecha 2, Cultivo 3, Generacion 4, Motivo 5, Kg 6, Observaciones 7,
  // Se perdio 11 (20/11).
  filasDe(HOJAS.cierres, 12).forEach(function (f) {
    var fecha = texto(f[2]), cultivo = String(f[3] || "").trim();
    if (!cultivo || !enTemporada(fecha)) return;
    res.cierres.push({ id: String(f[0]), fecha: fecha, cultivo: cultivo,
                       generacion: Number(f[4]) || 1, motivo: String(f[5] || ""),
                       kg: Number(f[6]) || 0, observaciones: String(f[7] || ""),
                       perdida: texto(f[11]) });
  });

  // Trasplantes: Fecha 2, Cultivo 8.
  filasDe(HOJAS.trasplantes, 9).forEach(function (f) {
    var fecha = texto(f[2]), cultivo = String(f[8] || "").trim();
    if (cultivo && enTemporada(fecha)) anotar("trasplantes", cultivo, fecha);
  });

  return res;
}

// ---------- Corregir lugares cuando los sectores cambian ----------
//
// Los registros guardan el sector y el bancal como se llamaban el dia que se
// cargaron. En Tica (13/11) los sectores de 27 bancales, 3 de ellos corredores
// biologicos, pasaron a ser dos de 12 cada uno: "Primavera 14" ya no existe.
// Esto traduce, en Siembras, Trasplantes, Stock y el plan, cada lugar viejo al
// nuevo, y deja en Cambios como decia. Solo toca las dos celdas del lugar.
//
// tabla: { "Primavera": { quitar: [9, 21, 27],            los que ya no son bancal
//                         en: ["Primavera A", "Primavera B"], de_a: 12 } }
// El bancal viejo se corre un lugar por cada uno quitado antes que el, y
// despues se reparte de a `de_a`. Un registro en un bancal quitado, o que cae
// fuera de los sectores nuevos, NO se toca y se informa. Sin `aplicar` no
// escribe nada: devuelve lo que haria.
function corregirLugares(chacra, tabla, aplicar) {
  var reglas = {};
  Object.keys(tabla || {}).forEach(function (s) { reglas[claveNombre(s)] = tabla[s]; });
  var traducir = function (sector, bancal) {
    var r = reglas[claveNombre(sector)];
    var b = Number(bancal) || 0;
    if (!r) return null;                       // ese sector no cambia
    if (!b) return { error: "sin bancal" };
    var quitar = r.quitar || [];
    if (quitar.indexOf(b) >= 0) return { error: "era un bancal quitado" };
    var nuevo = b - quitar.filter(function (q) { return q < b; }).length;
    var destino = (r.en || [])[Math.floor((nuevo - 1) / r.de_a)];
    if (!destino) return { error: "queda fuera de los sectores nuevos" };
    return { sector: destino, bancal: ((nuevo - 1) % r.de_a) + 1 };
  };

  var libro = planillaDe(chacra);
  var informe = { ok: true, aplicado: !!aplicar, cambios: {}, detalle: [], sin_equivalencia: [] };
  var paraCambios = [];
  var anotar = function (hoja, id, de, a) {
    informe.cambios[hoja] = (informe.cambios[hoja] || 0) + 1;
    informe.detalle.push({ hoja: hoja, id: id, de: de, a: a });
    paraCambios.push([new Date(), hoja, id, "lugar corregido", "administración",
                      JSON.stringify({ antes: de, ahora: a })]);
  };

  var lock = LockService.getScriptLock();
  if (aplicar) lock.waitLock(20000);
  try {
    // Una fila, un lugar: Siembras, Trasplantes y Stock.
    [["siembras", 11, 12], ["trasplantes", 12, 13], ["stock", 7, 8]].forEach(function (x) {
      var def = HOJAS[x[0]];
      var hoja = libro.getSheetByName(def.nombre);
      if (!hoja || hoja.getLastRow() < 2) return;
      var n = hoja.getLastRow() - 1;
      var ids = hoja.getRange(2, 1, n, 1).getValues();
      var rango = hoja.getRange(2, x[1], n, 2);       // sector y bancal, juntos
      var valores = rango.getValues();
      var toco = false;
      valores.forEach(function (v, i) {
        if (!ids[i][0] || !v[0]) return;
        var t = traducir(v[0], v[1]);
        if (!t) return;
        var de = String(v[0]) + " " + v[1];
        if (t.error) { informe.sin_equivalencia.push({ hoja: def.nombre, id: String(ids[i][0]), lugar: de, motivo: t.error }); return; }
        anotar(def.nombre, String(ids[i][0]), de, t.sector + " " + t.bancal);
        v[0] = t.sector; v[1] = t.bancal; toco = true;
      });
      if (aplicar && toco) rango.setValues(valores);
    });

    // El plan: un sector y una lista de bancales. Solo si todos caen en un
    // mismo sector nuevo; si no, hay que partir la generacion a mano.
    var dp = HOJAS.generaciones;
    var hp = libro.getSheetByName(dp.nombre);
    if (hp && hp.getLastRow() > 1) {
      var np = hp.getLastRow() - 1;
      var idsP = hp.getRange(2, 1, np, 1).getValues();
      var rangoP = hp.getRange(2, 9, np, 2);
      var vp = rangoP.getValues();
      var tocoP = false;
      vp.forEach(function (v, i) {
        if (!idsP[i][0] || !v[0] || !reglas[claveNombre(v[0])]) return;
        var lista = String(v[1] instanceof Date ? "" : v[1] || "").split(",")
          .map(function (b) { return parseInt(b, 10); }).filter(function (b) { return b > 0; });
        var de = String(v[0]) + " " + lista.join(", ");
        var t = lista.map(function (b) { return traducir(v[0], b); });
        var malo = t.filter(function (y) { return !y || y.error; })[0];
        var sectores = {};
        t.forEach(function (y) { if (y && !y.error) sectores[y.sector] = true; });
        if (!lista.length || malo || Object.keys(sectores).length !== 1) {
          informe.sin_equivalencia.push({ hoja: dp.nombre, id: String(idsP[i][0]), lugar: de,
            motivo: !lista.length ? "sin bancales" : malo ? malo.error : "queda repartida en dos sectores" });
          return;
        }
        var nuevos = t.map(function (y) { return y.bancal; }).join(", ");
        anotar(dp.nombre, String(idsP[i][0]), de, t[0].sector + " " + nuevos);
        v[0] = t[0].sector; v[1] = nuevos; tocoP = true;
      });
      if (aplicar && tocoP) {
        // Como texto: "4, 5" a secas la planilla lo vuelve una fecha.
        hp.getRange(2, 10, np, 1).setNumberFormat("@");
        rangoP.setValues(vp);
      }
    }

    if (aplicar && paraCambios.length) {
      var hc = obtenerHoja(libro, CAMBIOS);
      hc.getRange(hc.getLastRow() + 1, 1, paraCambios.length, 6).setValues(paraCambios);
    }
  } finally {
    if (aplicar) lock.releaseLock();
  }
  if (aplicar) {
    olvidarPlan_(chacra);
    CacheService.getScriptCache().removeAll(["resumen_" + chacra, "seguimiento_" + String(chacra).toLowerCase()]);
    marcarHojasCambiadas_(chacra, ["siembras", "trasplantes", "stock"]);
  }
  return informe;
}

// ---------- Llevar los registros al lugar verificado (07/12) ----------
//
// En Tica, Tomas conto los bancales de Verano desde la otra punta (su 1 era
// el 12) y los trasplantes quedaron anotados con el numero al reves. El mapa
// esta bien, porque Martin verifico cada generacion en el campo y lo
// verificado le gana a los registros; la hoja Trasplantes no. Esto compara
// cada trasplante (y cada siembra directa) con el lugar verificado de su
// generacion y propone corregir el bancal solo cuando la respuesta es una:
//   - "espejo": el bancal contado desde la otra punta (n + 1 - b) cae en lo
//     verificado. Es el error de Tomas.
//   - "unico": un solo registro fuera de lugar y un solo bancal verificado
//     sin registro.
// Todo lo demas sale en "a_mano", con lo registrado y lo verificado, para
// mirarlo. Sin `aplicar` no escribe nada. Con `aplicar`, toca solo el sector
// y el bancal de cada fila, y deja en Cambios como decia.

// La cuenta sola, sin planilla, para poder probarla.
// gens: [{ llave, cultivo, generacion, lugares: [{ sector, bancal }] }]  (verificado)
// filas: [{ hoja, id, llave, fecha, sector, bancal }]
// sectores: { "Verano A": 12, ... }
function propuestaDeLugares_(gens, filas, sectores) {
  var porLlave = {};
  gens.forEach(function (g) {
    if (!g.lugares || !g.lugares.length) return;
    var x = porLlave[g.llave] || (porLlave[g.llave] = { cultivo: g.cultivo, generacion: g.generacion, v: {} });
    g.lugares.forEach(function (l) { x.v[claveNombre(l.sector) + "|" + l.bancal] = { sector: l.sector, bancal: l.bancal }; });
  });
  var nombreDe = {}, cuantos = {};
  Object.keys(sectores).forEach(function (s) { nombreDe[claveNombre(s)] = s; cuantos[claveNombre(s)] = Number(sectores[s]) || 0; });
  var texto = function (l) { return (l.sector || "sin sector") + " " + (l.bancal || "?"); };
  var lista = function (m) { return Object.keys(m).map(function (k) { return texto(m[k]); }).sort().join(" · "); };

  var cambios = [], aMano = [];
  Object.keys(porLlave).forEach(function (llave) {
    var g = porLlave[llave];
    var suyas = filas.filter(function (f) { return f.llave === llave; });
    if (!suyas.length) return;
    var bien = {}, mal = [];
    suyas.forEach(function (f) {
      var k = claveNombre(f.sector) + "|" + (Number(f.bancal) || 0);
      if (g.v[k]) bien[k] = true; else mal.push(f);
    });
    if (!mal.length) return;
    var libres = Object.keys(g.v).filter(function (k) { return !bien[k]; });
    var propuesta = null;
    var espejo = mal.map(function (f) {
      var ks = claveNombre(f.sector), n = cuantos[ks], b = Number(f.bancal) || 0;
      if (!n || !b || b > n) return null;
      var k = ks + "|" + (n + 1 - b);
      return g.v[k] ? { f: f, a: g.v[k] } : null;
    });
    if (espejo.every(function (x) { return x; })) {
      propuesta = espejo.map(function (x) { return { f: x.f, a: x.a, motivo: "contado desde la otra punta" }; });
    } else if (mal.length === 1 && libres.length === 1) {
      propuesta = [{ f: mal[0], a: g.v[libres[0]], motivo: "único bancal verificado sin registro" }];
    }
    if (propuesta) {
      propuesta.forEach(function (p) {
        cambios.push({ hoja: p.f.hoja, id: p.f.id, cultivo: g.cultivo, generacion: g.generacion,
                       fecha: p.f.fecha, de: texto(p.f), a: texto(p.a),
                       de_sector: p.f.sector, de_bancal: Number(p.f.bancal) || "",
                       sector: nombreDe[claveNombre(p.a.sector)] || p.a.sector, bancal: p.a.bancal,
                       motivo: p.motivo });
      });
    } else {
      aMano.push({ cultivo: g.cultivo, generacion: g.generacion,
                   registrado: suyas.map(texto).join(" · "), verificado: lista(g.v) });
    }
  });
  return { cambios: cambios, a_mano: aMano };
}

function corregirSegunLoVerificado(chacra, aplicar, soloEspejo) {
  var libro = planillaDe(chacra);
  var tz = Session.getScriptTimeZone();
  var fechaTexto = function (v) { return (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || ""); };
  var sectores = {};
  (leerConfigDe(libro, chacra).sectores || []).forEach(function (s) { sectores[s.sector] = s.bancales; });

  // Lo verificado, de Plan generaciones (columnas 15 y 16).
  var gens = [];
  var hp = libro.getSheetByName(HOJAS.generaciones.nombre);
  if (hp && hp.getLastRow() > 1) {
    hp.getRange(2, 1, hp.getLastRow() - 1, LUGAR_VERIFICADO.desde + 2).getValues().forEach(function (f) {
      var s = String(f[14] || "").trim();
      var bs = String(f[15] instanceof Date ? "" : f[15] || "").split(",")
        .map(function (b) { return parseInt(b, 10); }).filter(function (b) { return b > 0; });
      if (!f[0] || !f[2] || !s || !bs.length) return;
      var gen = Number(f[3]) || 1;
      gens.push({ llave: claveCultivo(f[2]) + "|" + gen, cultivo: String(f[2]), generacion: gen,
                  lugares: bs.map(function (b) { return { sector: s, bancal: b }; }) });
    });
  }

  // Los registros que ponen una generacion en el campo: [hoja, col. sector, columnas a leer].
  var DONDE = { trasplantes: 12, siembras: 11 };
  var filas = [], rangos = {};
  Object.keys(DONDE).forEach(function (cual) {
    var hoja = libro.getSheetByName(HOJAS[cual].nombre);
    if (!hoja || hoja.getLastRow() < 2) return;
    var n = hoja.getLastRow() - 1;
    var v = hoja.getRange(2, 1, n, HOJAS[cual].encabezados.length).getValues();
    rangos[cual] = { hoja: hoja, n: n };
    v.forEach(function (f, i) {
      if (!f[0]) return;
      var cultivo, gen;
      if (cual === "trasplantes") { cultivo = f[8]; gen = Number(f[10]) || 1; }
      else {
        if (!/directa/i.test(String(f[5] || ""))) return;
        cultivo = f[3]; gen = Number(f[6]) || 1;
      }
      var c = DONDE[cual] - 1;
      filas.push({ hoja: cual, id: String(f[0]), fila: i + 2, llave: claveCultivo(cultivo) + "|" + gen,
                   fecha: fechaTexto(f[2]), sector: String(f[c] || "").trim(), bancal: Number(f[c + 1]) || 0 });
    });
  });

  var informe = propuestaDeLugares_(gens, filas, sectores);
  // Con solo=espejo se corrige unicamente lo contado desde la otra punta.
  if (soloEspejo) {
    informe.dejados = informe.cambios.filter(function (c) { return c.motivo !== "contado desde la otra punta"; });
    informe.cambios = informe.cambios.filter(function (c) { return c.motivo === "contado desde la otra punta"; });
  }
  informe.ok = true;
  informe.aplicado = !!aplicar;
  if (!aplicar || !informe.cambios.length) return informe;

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var paraCambios = [];
    informe.cambios.forEach(function (c) {
      var r = rangos[c.hoja];
      // Todas las filas con ese id que todavia dicen lo de antes: si alguien
      // ya lo corrigio, no se pisa.
      filas.filter(function (f) {
        return f.hoja === c.hoja && f.id === c.id && f.sector === c.de_sector && f.bancal === c.de_bancal;
      }).forEach(function (f) {
        r.hoja.getRange(f.fila, DONDE[c.hoja], 1, 2).setValues([[c.sector, c.bancal]]);
        paraCambios.push([new Date(), HOJAS[c.hoja].nombre, c.id, "lugar corregido", "administración",
                          JSON.stringify({ antes: c.de, ahora: c.sector + " " + c.bancal, motivo: c.motivo })]);
      });
    });
    if (paraCambios.length) {
      var hc = obtenerHoja(libro, CAMBIOS);
      hc.getRange(hc.getLastRow() + 1, 1, paraCambios.length, 6).setValues(paraCambios);
    }
  } finally {
    lock.releaseLock();
  }
  olvidarPlan_(chacra);
  CacheService.getScriptCache().removeAll(["resumen_" + chacra, "seguimiento_" + String(chacra).toLowerCase()]);
  marcarHojasCambiadas_(chacra, ["siembras", "trasplantes"]);
  return informe;
}

// ---------- La temporada en el telefono (22/11) ----------
//
// Hasta el 22/11 el telefono recibia solo las ultimas 15 filas de cada hoja
// (ultimosDeHoja), y otras funciones las usaron como si fueran todo: hubo
// trasplantes que no se podian cargar, horas mal sumadas y registros viejos
// que no se podian corregir. Ahora cada telefono baja la temporada entera de
// cada hoja y la guarda (IndexedDB, js/copia.js). La planilla siempre gana:
// el telefono reemplaza su copia entera con lo que llega de aca.
//
// - ?versiones=1: un numero por hoja que cambia con cada escritura,
//   correccion o borrado que pasa por este servicio. Es liviano: no abre
//   ninguna planilla. El telefono vuelve a bajar solo la hoja que cambio.
// - ?temporada=<hoja>: las filas de esa hoja fechadas en la temporada (1/7 a
//   30/6, ver temporadaDe_), mas las que no tienen una fecha que se entienda
//   (si no, no habria forma de corregirlas desde la app), y su numero.
// Lo editado a mano en la planilla no mueve el numero: por eso el telefono
// ademas baja todo una vez por dia.
var HOJAS_DE_LA_COPIA = ["siembras", "trasplantes", "cosechas", "cierres", "stock", "horas"];

// El numero es la hora (en milisegundos) del ultimo cambio de esa hoja, en
// las propiedades del script: {"tica": {"siembras": 1763800000000, ...}}.
// Se escribe dentro del lock de doPost, asi dos pedidos no se pisan.
function versionesDeHojas_(chacra) {
  var todas = {};
  try { todas = JSON.parse(PropertiesService.getScriptProperties().getProperty("COPIA_VERSIONES") || "{}"); }
  catch (e) { todas = {}; }
  var deEsta = todas[String(chacra).toLowerCase()] || {};
  var out = {};
  HOJAS_DE_LA_COPIA.forEach(function (h) { out[h] = Number(deEsta[h]) || 0; });
  return out;
}

function marcarHojasCambiadas_(chacra, hojas) {
  var lista = (hojas || []).filter(function (h) { return HOJAS_DE_LA_COPIA.indexOf(h) >= 0; });
  if (!lista.length) return;
  var props = PropertiesService.getScriptProperties();
  var todas = {};
  try { todas = JSON.parse(props.getProperty("COPIA_VERSIONES") || "{}"); } catch (e) { todas = {}; }
  var c = String(chacra).toLowerCase();
  var deEsta = todas[c] || {};
  var ahora = Date.now();
  lista.forEach(function (h) {
    // Siempre para adelante, aunque dos cambios caigan en el mismo milisegundo.
    deEsta[h] = Math.max(ahora, (Number(deEsta[h]) || 0) + 1);
  });
  todas[c] = deEsta;
  props.setProperty("COPIA_VERSIONES", JSON.stringify(todas));
}

// Las hojas que toca un lote de registros de doPost.
function hojasQueToca_(registros) {
  var hojas = {};
  (registros || []).forEach(function (r) {
    if (r.tipo === "registro_editar" || r.tipo === "registro_borrar") {
      hojas[String((r.datos || {}).hoja || "").toLowerCase()] = true;
    } else if (HOJAS[r.tipo]) {
      hojas[r.tipo] = true;
    }
  });
  return Object.keys(hojas);
}

function temporadaDeHoja(chacra, cual) {
  cual = String(cual || "").toLowerCase();
  if (HOJAS_DE_LA_COPIA.indexOf(cual) < 0) {
    return { ok: false, error: "Esa hoja no se baja al teléfono: " + cual };
  }
  // El numero se lee ANTES que las filas: si algo se escribe mientras tanto,
  // el telefono se queda con un numero viejo y la vuelve a bajar. Al reves se
  // quedaria con filas viejas y un numero nuevo, y no se enteraria nunca.
  var version = versionesDeHojas_(chacra)[cual];
  var libro = planillaDe(chacra);
  var t = temporadaDe_(libro, chacra);
  var filas;
  if (cual === "horas" && String(chacra).toLowerCase() === CHACRA_CON_HORAS_APARTE) {
    filas = horasDeTicaComoFilas_(0);
  } else {
    var def = HOJAS[cual];
    var hoja = libro.getSheetByName(def.nombre);
    filas = [];
    if (hoja && hoja.getLastRow() >= 2) {
      var tz = Session.getScriptTimeZone();
      filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, def.encabezados.length).getValues()
        .map(function (f) {
          var obj = {};
          def.encabezados.forEach(function (c, i) {
            var v = f[i];
            obj[c] = (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : v;
          });
          return obj;
        });
    }
  }
  var esFecha = function (f) { return /^\d{4}-\d{2}-\d{2}$/.test(String(f || "")); };
  filas = filas.filter(function (o) {
    if (!o.Id) return false;
    var f = String(o.Fecha || "");
    return !esFecha(f) || (f >= t.desde && f < t.hasta);
  }).reverse();          // el mas nuevo primero, como ultimosDeHoja
  return { ok: true, hoja: cual, version: version, desde: t.desde, hasta: t.hasta, filas: filas };
}

function ultimosDeHoja(chacra, cual, cuantos) {
  var def = HOJAS[String(cual).toLowerCase()];
  if (!def) return [];
  // Las horas de Tica viven en la planilla de Bioma: se leen de ahi, con los
  // mismos encabezados que las de las demas chacras.
  if (def === HOJAS.horas && String(chacra).toLowerCase() === CHACRA_CON_HORAS_APARTE) {
    return ultimasHorasDeTica(cuantos);
  }
  var hoja = planillaDe(chacra).getSheetByName(def.nombre);
  if (!hoja || hoja.getLastRow() < 2) return [];

  var disponibles = hoja.getLastRow() - 1;
  var n = Math.min(Math.max(cuantos, 1), Math.min(disponibles, 30));
  var desde = hoja.getLastRow() - n + 1;
  var tz = Session.getScriptTimeZone();

  return hoja.getRange(desde, 1, n, def.encabezados.length).getValues().map(function (f) {
    var obj = {};
    def.encabezados.forEach(function (c, i) {
      var v = f[i];
      obj[c] = (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : v;
    });
    return obj;
  }).reverse();          // el más nuevo primero
}

// ---------- Stock ----------
//
// Lo vigente a una fecha: la ULTIMA fila de cada lugar hasta ese dia (ver
// HOJAS.stock). Se calcula aca, sobre la hoja entera: el telefono recibe solo
// las ultimas filas de cada hoja, y contar sobre esa ventana ya rompio dos
// funciones en silencio. Lo que quedo en cero se relevo como agotado y no se
// devuelve. Ademas van los registros de desde..fecha, para descargarlos.
function claveDeStock_(o) {
  return [o["Tipo"] || "En campo", o["Sector"], o["Bancal"], claveNombre(o["Lugar"]),
          claveCultivo(o["Cultivo"]), claveNombre(o["Variedad"]),
          claveNombre(o["Marca"]), claveNombre(o["Tamaño"])].join("|");
}

function stockDe(chacra, fecha, desde) {
  var tz = Session.getScriptTimeZone();
  var esFecha = function (t) { return /^\d{4}-\d{2}-\d{2}$/.test(String(t || "")); };
  var hasta = esFecha(fecha) ? fecha : Utilities.formatDate(new Date(), tz, "yyyy-MM-dd");
  var inicio = esFecha(desde) && desde <= hasta ? desde : hasta;
  var vacio = { ok: true, fecha: hasta, desde: inicio, vigente: [], agotados: [], registros: [] };

  var def = HOJAS.stock;
  var hoja = planillaDe(chacra).getSheetByName(def.nombre);
  if (!hoja || hoja.getLastRow() < 2) return vacio;
  var filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, def.encabezados.length).getValues()
    .map(function (f, i) {
      var o = { _orden: i };
      def.encabezados.forEach(function (c, j) {
        var v = f[j];
        o[c] = (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : v;
      });
      return o;
    })
    .filter(function (o) { return o.Id && esFecha(o.Fecha) && o.Fecha <= hasta; });

  // Por fecha y, el mismo dia, en el orden en que llegaron: gana lo ultimo.
  filas.sort(function (a, b) {
    return a.Fecha < b.Fecha ? -1 : a.Fecha > b.Fecha ? 1 : a._orden - b._orden;
  });
  var ultima = {};
  filas.forEach(function (o) { ultima[claveDeStock_(o)] = o; });
  var limpia = function (o) { var c = Object.assign({}, o); delete c._orden; return c; };
  var hayAlgo = function (o) { return Number(o.Kg) > 0 || Number(o.Cantidad) > 0; };
  var ultimas = Object.keys(ultima).map(function (k) { return ultima[k]; });
  // En el campo, el ultimo dia de relevamiento es la foto de TODO el campo
  // (22/11): lo que no se anoto ese dia no esta. Antes era por cultivo
  // (14/11) y lo que nadie volvia a nombrar quedaba vigente para siempre (el
  // rabanito ya cosechado, una lechuga para semilla del 30/10). Lo cosechado
  // se registra en Cosechas. Ademas, lo relevado en los bancales de una
  // generacion terminada, hasta el dia del cierre, ya no esta. Igual que
  // fotoDelCampo y apagadoPorCierres en stock.js.
  var deCampo = function (o) { return (o.Tipo || "En campo") === "En campo"; };
  // El dia de relevamiento es el ultimo con algo anotado: un "Agotado" suelto
  // apaga su bancal y nada mas (el 22/11, marcar dos bancales agotados
  // borraba todo lo relevado el 21/11).
  // Desde el 05/12 vale para TODOS los tipos, cada uno con su ultimo dia: los
  // plantines de lechuga del 21/11 seguian aunque el 03/12 ya no habia.
  var ultimoDiaDe = {};
  ultimas.filter(hayAlgo).forEach(function (o) {
    var t = o.Tipo || "En campo";
    if (o.Fecha > (ultimoDiaDe[t] || "")) ultimoDiaDe[t] = o.Fecha;
  });
  var ultimoDia = ultimoDiaDe["En campo"] || "";
  var apagado = stockApagadoPorCierres_(chacra, ultimoDia, hasta);
  var vigente = ultimas.filter(hayAlgo)
    .filter(function (o) {
      return o.Fecha >= (ultimoDiaDe[o.Tipo || "En campo"] || "") && !(deCampo(o) && apagado(o));
    })
    .map(limpia);
  // Lo ultimo de un lugar que quedo en cero (24/10): la vista por semanas lo
  // necesita para no volver a mostrar ese bancal como "lo que dice el plan".
  var agotados = ultimas.filter(function (o) { return !hayAlgo(o); }).map(limpia);
  var registros = filas.filter(function (o) { return o.Fecha >= inicio; })
    .reverse().slice(0, 1000).map(limpia);
  return { ok: true, fecha: hasta, desde: inicio, vigente: vigente, agotados: agotados,
           registros: registros };
}

/* Terminar una generacion apaga su stock en el campo (22/11): lo relevado de
   ese cultivo en sus bancales (lo plantado o, si no fue al campo, lo
   planificado) hasta el dia del cierre. Solo importan los cierres desde el
   ultimo dia de relevamiento: lo anterior ya lo saco la foto del campo, asi
   que casi nunca hace falta leer el plan. Sin lugar conocido no se apaga
   nada. Si algo falla, el stock sale igual, sin apagar. */
function stockApagadoPorCierres_(chacra, desde, hasta) {
  var nada = function () { return false; };
  try {
    var hoja = planillaDe(chacra).getSheetByName(HOJAS.cierres.nombre);
    if (!desde || !hoja || hoja.getLastRow() < 2) return nada;
    var tz = Session.getScriptTimeZone();
    var texto = function (v) {
      return (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || "");
    };
    // Cierres: Fecha 2, Cultivo 3, Generacion 4.
    var cierres = hoja.getRange(2, 1, hoja.getLastRow() - 1, 5).getValues()
      .map(function (f) {
        return { id: String(f[0] || ""), fecha: texto(f[2]), k: claveCultivo(f[3]), gen: Number(f[4]) || 1 };
      })
      .filter(function (c) { return c.id && c.k && c.fecha >= desde && c.fecha <= hasta; });
    if (!cierres.length) return nada;
    var gens = generacionesDelPlan(chacra);
    var reglas = cierres.map(function (c) {
      var lugares = {};
      gens.filter(function (g) { return claveCultivo(g.cultivo) === c.k && (Number(g.generacion) || 1) === c.gen; })
        .forEach(function (g) {
          var lr = (g.lugar_real && g.lugar_real.length) ? g.lugar_real
            : (g.sector && g.bancales ? [{ sector: g.sector, bancales: String(g.bancales).split(",") }] : []);
          lr.forEach(function (l) {
            (l.bancales || []).forEach(function (b) { lugares[l.sector + "|" + Number(b)] = true; });
          });
        });
      return { k: c.k, hasta: c.fecha, lugares: lugares };
    }).filter(function (r) { return Object.keys(r.lugares).length; });
    if (!reglas.length) return nada;
    return function (o) {
      var k = claveCultivo(o.Cultivo), lugar = o.Sector + "|" + Number(o.Bancal);
      return reglas.some(function (r) { return r.k === k && o.Fecha <= r.hasta && r.lugares[lugar]; });
    };
  } catch (e) {
    return nada;
  }
}

// ---------- Corregir y borrar registros ----------
//
// Antes, para arreglar una siembra mal cargada habia que abrir la planilla.
// Ahora se corrige desde la lista de "ultimos movimientos" de cada seccion.
//
// Nada se pierde: cada cambio deja la fila COMO ESTABA en la hoja "Cambios"
// de la chacra, con quien lo hizo y cuando. Si alguien borra algo por error,
// se recupera copiando esa fila de vuelta.
var CORREGIBLES = { siembras: 1, trasplantes: 1, cosechas: 1, horas: 1, stock: 1, cierres: 1 };
var CAMBIOS = { nombre: "Cambios",
                encabezados: ["Cuándo", "Hoja", "Id", "Qué", "Quién", "Cómo estaba"] };

function anotarCambio(libro, cual, id, que, quien, antes) {
  var hoja = obtenerHoja(libro, CAMBIOS);
  hoja.appendRow([new Date(), cual, id, que, quien || "", JSON.stringify(antes)]);
}

function corregirRegistro(chacra, libro, r, borrar) {
  var d = r.datos || {};
  var cual = String(d.hoja || "").toLowerCase();
  var id = String(d.id || "");
  if (!CORREGIBLES[cual] || !id) throw new Error("Ese registro no se puede corregir desde la app.");
  if (cual === "horas" && String(chacra).toLowerCase() === CHACRA_CON_HORAS_APARTE) {
    return corregirHoraDeTica(libro, id, d.datos || {}, borrar, r.dispositivo);
  }
  var def = HOJAS[cual];
  var hoja = libro.getSheetByName(def.nombre);
  if (!hoja || hoja.getLastRow() < 2) throw new Error("No encontré la hoja " + def.nombre + ".");
  // Corregir puede escribir columnas que la hoja todavia no tenia (Sector y
  // Bancales en Cosechas): se les pone el titulo antes.
  hoja = obtenerHoja(libro, def);
  columnasComoTexto(hoja, def);
  var n = def.encabezados.length;

  /* TODAS las filas con ese id, no solo la primera. Hasta el 01/10 se
     corregía o borraba la primera y se paraba: en Tica había dos cosechas de
     prueba cargadas dos veces con el mismo id (del 24/09), y al borrarlas se
     iba una copia y la otra quedaba. En la app parecía que el borrado no
     andaba: "intenté borrarlos pero regresan". Ahora borrar saca todas las
     copias, y corregir arregla la primera y saca las sobrantes. Cada fila que
     se toca queda anotada en Cambios, como estaba. */
  var ids = hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues();
  var filas = [];
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === id) filas.push(i + 2);
  }
  // Ya no esta: otro telefono lo borro antes. No es un error que haya que
  // reintentar para siempre.
  if (!filas.length) return;

  var comoEstaba = function (fila) {
    var antes = hoja.getRange(fila, 1, 1, n).getValues()[0];
    var obj = {};
    def.encabezados.forEach(function (c, j) { obj[c] = antes[j]; });
    return { valores: antes, obj: obj };
  };
  var sobran = borrar ? filas : filas.slice(1);
  if (!borrar) {
    var primera = comoEstaba(filas[0]);
    anotarCambio(libro, def.nombre, id, "corregido", r.dispositivo, primera.obj);
    // La fila se rearma con la misma receta que al cargarla. Se conservan el
    // id, la temporada y quien la cargo: corregir no es cargar de nuevo.
    var iCargado = def.encabezados.indexOf("Cargado por");
    var nueva = def.fila({ id: id, temporada: primera.valores[1], datos: d.datos || {},
                           dispositivo: iCargado >= 0 ? primera.valores[iCargado] : "" });
    hoja.getRange(filas[0], 1, 1, n).setValues([nueva]);
  }
  // De abajo hacia arriba, así los números de fila no se corren.
  sobran.slice().reverse().forEach(function (fila) {
    anotarCambio(libro, def.nombre, id, borrar ? "borrado" : "borrado (copia repetida)",
                 r.dispositivo, comoEstaba(fila).obj);
    hoja.deleteRow(fila);
  });
}

// Las horas de Tica estan en la planilla de Bioma, en la hoja de respuestas:
// Marca(1) Fecha(2) Trabajador(3) Horas(4) Actividad(5) Obs(6) Area(7). Se
// identifican por la marca temporal, que no cambia aunque se reordenen.
function hojaHorasDeTica() {
  var hojas = SpreadsheetApp.openById(PLANILLA_HORAS_TICA).getSheets();
  for (var i = 0; i < hojas.length; i++) {
    if (hojas[i].getName().indexOf("Respuestas de formulario") === 0) return hojas[i];
  }
  throw new Error("No encontré las horas de Bioma.");
}

function ultimasHorasDeTica(cuantos) {
  return horasDeTicaComoFilas_(Math.min(Math.max(cuantos, 1), 30)).reverse();
}

// Las ultimas `cuantos` horas de Tica (0 = todas), en el orden de la hoja y
// con los mismos encabezados que la hoja Horas de las demas chacras.
function horasDeTicaComoFilas_(cuantos) {
  var hoja = hojaHorasDeTica();
  if (hoja.getLastRow() < 2) return [];
  var disponibles = hoja.getLastRow() - 1;
  var n = cuantos > 0 ? Math.min(cuantos, disponibles) : disponibles;
  var tz = Session.getScriptTimeZone();
  var fecha = function (v) { return (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || ""); };
  return hoja.getRange(hoja.getLastRow() - n + 1, 1, n, 8).getValues().map(function (f) {
    return { "Id": (f[0] instanceof Date) ? "bioma-" + f[0].getTime() : "",
             "Fecha": fecha(f[1]), "Integrante": String(f[2] || ""), "Horas": f[3],
             "Actividad": String(f[4] || ""), "Área": String(f[6] || ""),
             "Observaciones": String(f[5] || ""), "Cargado por": String(f[7] || "planilla de horas") };
  });
}

function corregirHoraDeTica(libro, id, datos, borrar, quien) {
  var marca = Number(String(id).replace("bioma-", ""));
  if (!marca) throw new Error("Esa hora no tiene marca: se corrige en la planilla.");
  var hoja = hojaHorasDeTica();
  var filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, 7).getValues();
  for (var i = filas.length - 1; i >= 0; i--) {
    var m = filas[i][0];
    if (!(m instanceof Date) || m.getTime() !== marca) continue;
    anotarCambio(libro, "Horas (planilla de Bioma)", id, borrar ? "borrado" : "corregido", quien,
                 { marca: m, fecha: filas[i][1], trabajador: filas[i][2], horas: filas[i][3],
                   actividad: filas[i][4], obs: filas[i][5], area: filas[i][6] });
    if (borrar) { hoja.deleteRow(i + 2); return; }
    var p = String(datos.fecha || "").split("-");
    var f = p.length === 3 ? new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12, 0, 0) : filas[i][1];
    hoja.getRange(i + 2, 1, 1, 7).setValues([[m, f, String(datos.integrante || filas[i][2]),
      Number(datos.horas) || filas[i][3], String(datos.actividad || ""),
      String(datos.observaciones || ""), String(datos.area || "")]]);
    return;
  }
}

// ---------- Lo que se recuerda unos minutos ----------
//
// El plan (generaciones cruzadas con la hoja Siembras) y los almacigos que
// esperan trasplante releian la hoja Siembras entera en cada pedido, y son lo
// que mas se pide: Inicio, Plan, Proyeccion de Economia. Se recuerdan cinco
// minutos por chacra; doPost los olvida apenas llega algo que los cambia.
// Lo que alguien edite a mano en la planilla tarda hasta cinco minutos en
// verse. Si no entra en la cache (100 KB por llave), se calcula siempre.
function recordado_(que, chacra, calcular) {
  var cache = CacheService.getScriptCache();
  var llave = que + "_" + String(chacra).toLowerCase();
  var guardado = cache.get(llave);
  if (guardado) { try { return JSON.parse(guardado); } catch (e) { /* se recalcula */ } }
  var valor = calcular(chacra);
  var texto = JSON.stringify(valor);
  if (texto.length < 95000) { try { cache.put(llave, texto, 300); } catch (e) { /* no entra */ } }
  return valor;
}

function olvidarPlan_(chacra) {
  var c = String(chacra).toLowerCase();
  CacheService.getScriptCache().removeAll(["plan_" + c, "almacigos_" + c]);
}

// ---------- Columnas en su lugar ----------
//
// Este codigo lee y escribe las hojas POR POSICION: la columna 4 de Siembras
// es el cultivo porque asi lo dice HOJAS.siembras. Si alguien inserta o mueve
// una columna a mano en la planilla, los datos se leen y se escriben corridos,
// sin ningun error. Esto lo detecta: compara la fila 1 de cada hoja con los
// encabezados esperados. Lo usa tools/version_servicio.py.
//
// Columnas de mas al final no molestan. Que falten al final tampoco: las
// filas nuevas las completan. Lo grave es un nombre distinto en una posicion.
function revisarColumnas(chacra) {
  var libro = planillaDe(chacra);
  var salida = [];
  Object.keys(HOJAS).forEach(function (k) {
    var def = HOJAS[k];
    var hoja = libro.getSheetByName(def.nombre);
    if (!hoja || !hoja.getLastColumn()) return;
    var ancho = Math.min(hoja.getLastColumn(), def.encabezados.length);
    var reales = hoja.getRange(1, 1, 1, ancho).getValues()[0];
    var distintas = [];
    for (var i = 0; i < ancho; i++) {
      if (claveCultivo(reales[i]) !== claveCultivo(def.encabezados[i])) {
        distintas.push({ columna: i + 1, espera: def.encabezados[i], hay: String(reales[i]) });
      }
    }
    // Ids repetidos: una misma fila cargada dos veces. Corregir y borrar ya
    // tocan todas las copias, pero conviene saber si aparecen, y de dónde.
    var repetidos = [];
    if (hoja.getLastRow() > 1) {
      var vistos = {};
      hoja.getRange(2, 1, hoja.getLastRow() - 1, 1).getValues().forEach(function (f) {
        var id = String(f[0] || "");
        if (!id) return;
        if (vistos[id] === 1) repetidos.push(id);
        vistos[id] = (vistos[id] || 0) + 1;
      });
    }
    salida.push({ hoja: def.nombre, filas: Math.max(hoja.getLastRow() - 1, 0),
                  faltan_al_final: Math.max(def.encabezados.length - hoja.getLastColumn(), 0),
                  distintas: distintas, repetidos: repetidos });
  });
  return salida;
}

// ---------- La configuracion de a una parte ----------
//
// Guardar la configuracion reescribe la hoja Config entera con la copia del
// telefono. Para lo que se edita a cada rato —el plan de un cultivo, que se
// recalcula con cada generacion, y la posicion de un sector en el mapa— eso
// era un riesgo: un telefono con una copia de la mañana, al guardar su
// cultivo, borraba lo que otro habia cambiado despues (un sector movido, el
// plan de otro cultivo). Estas dos tocan una sola fila y nada mas.

function filasDeConfig_(libro) {
  var hoja = hojaConfig(libro);
  var n = hoja.getLastRow();
  return { hoja: hoja, filas: n > 1 ? hoja.getRange(2, 1, n - 1, 2).getValues() : [] };
}

// Un cultivo del plan: se reemplaza su fila, se agrega si no estaba, o se
// saca si viene { borrar: true }.
function cambiarPlanDeCultivo(libro, p) {
  if (!p.cultivo) throw new Error("Falta el cultivo.");
  var c = filasDeConfig_(libro);
  var fila = ["plan", p.cultivo, p.superficie_m2 || 0, p.cosecha_esperada_kg || 0,
              p.rinde_kg_m2 || 0, p.lineas || 0, p.distancia_cm || 0, p.plantas || 0];
  for (var i = 0; i < c.filas.length; i++) {
    if (String(c.filas[i][0]) !== "plan" || claveCultivo(c.filas[i][1]) !== claveCultivo(p.cultivo)) continue;
    if (p.borrar) c.hoja.deleteRow(i + 2);
    else c.hoja.getRange(i + 2, 1, 1, CONFIG_COLS).setValues([fila]);
    return;
  }
  if (!p.borrar) c.hoja.getRange(c.hoja.getLastRow() + 1, 1, 1, CONFIG_COLS).setValues([fila]);
}

// Donde esta un sector en el mapa: solo su fila y columna. El resto del
// sector (bancales, riego) se cambia en Configuracion.
function cambiarPosicionDeSector(libro, s) {
  var c = filasDeConfig_(libro);
  for (var i = 0; i < c.filas.length; i++) {
    if (String(c.filas[i][0]) !== "sector" || String(c.filas[i][1]) !== String(s.sector)) continue;
    c.hoja.getRange(i + 2, 5, 1, 2).setValues([[Number(s.fila) || 0, Number(s.columna) || 0]]);
    return;
  }
}

// ---------- Las horas de Tica, por este servicio ----------
//
// Antes el telefono las mandaba directo al script de la planilla de horas,
// que no pedia credencial y cuya direccion estaba en el codigo publico: con
// ella cualquiera podia cargar horas, y de las horas salen los sueldos. Ahora
// entran por aca, que ya sabe de que telefono vienen, y se escriben en la
// misma hoja y con el mismo formato: bioma-db las sigue importando igual.
//
// Suma una columna: "Cargado por", la persona del telefono. bioma-db ubica
// las columnas por nombre, asi que una mas al final no le cambia nada.
function escribirHorasDeTica(registros, persona) {
  var hoja = hojaHorasDeTica();
  if (!hoja.getRange(1, 8).getValue()) hoja.getRange(1, 8).setValue("Cargado por").setFontWeight("bold");

  // Un reintento no duplica: se miran las marcas de las ultimas filas.
  var n = Math.min(hoja.getLastRow() - 1, 300);
  var ya = {};
  if (n > 0) {
    hoja.getRange(hoja.getLastRow() - n + 1, 1, n, 3).getValues().forEach(function (f) {
      if (f[0] instanceof Date) ya[Math.round(f[0].getTime() / 1000) + "|" + String(f[2])] = true;
    });
  }
  var filas = [];
  registros.forEach(function (r) {
    var d = r.datos || {};
    var marca = r.creado_en ? new Date(r.creado_en) : new Date();
    // Al segundo: la planilla no siempre devuelve los milisegundos iguales.
    var clave = Math.round(marca.getTime() / 1000) + "|" + String(d.integrante || "");
    if (ya[clave]) return;
    ya[clave] = true;
    // Mediodia: una diferencia de zona horaria nunca cambia el dia.
    var p = String(d.fecha || "").split("-");
    var fecha = p.length === 3 ? new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12, 0, 0) : new Date();
    filas.push([marca, fecha, String(d.integrante || ""), Number(d.horas) || 0,
                String(d.actividad || ""), String(d.observaciones || ""),
                String(d.area || d.proyecto || ""), persona || r.dispositivo || ""]);
  });
  if (filas.length) hoja.getRange(hoja.getLastRow() + 1, 1, filas.length, 8).setValues(filas);
  return filas.length;
}

// Los nombres del equipo: la hoja Config de la planilla de horas, como los
// daba el script aparte (sin los de relleno de la plantilla vieja).
function nombresDeHorasTica() {
  var hoja = SpreadsheetApp.openById(PLANILLA_HORAS_TICA).getSheetByName("Config");
  if (!hoja || hoja.getLastRow() < 1) return [];
  return hoja.getRange(1, 1, hoja.getLastRow(), 1).getValues()
    .map(function (f) { return String(f[0]).trim(); })
    .filter(function (v) {
      return v && v !== "Trabajador" && v.indexOf("Configuración") !== 0
        && v.indexOf("Editá") !== 0 && v.indexOf("Editár") !== 0
        && !/^(Trabajador|Operador|Encargado|Integrante|Persona)\s*\d+$/i.test(v);
    });
}

// ---------- Espejo de las horas de Chacra Tica ----------
//
// Tica carga sus horas en la planilla del proyecto Bioma, que es donde esta el
// historial desde julio, y eso se mantiene: es la fuente. Pero era la unica
// chacra sin sus horas en su propia planilla, asi que su carpeta no se parecia
// a la de las demas y no se podia leer todo de un solo lado.
//
// Esta funcion copia las filas de Bioma a la hoja Horas de Tica, con los
// mismos encabezados que usan las otras chacras. Es una COPIA: se reescribe
// entera en cada pasada, asi que lo que se edite ahi a mano se pierde. Para
// corregir una hora hay que hacerlo en la planilla de Bioma.
//
// El resumen sigue sumando desde Bioma, no desde esta hoja: si sumara las dos,
// las horas de Tica se contarian dos veces.
function espejarHorasDeTica() {
  var origen = null;
  var hojas = SpreadsheetApp.openById(PLANILLA_HORAS_TICA).getSheets();
  for (var i = 0; i < hojas.length; i++) {
    if (hojas[i].getName().indexOf("Respuestas de formulario") === 0) { origen = hojas[i]; break; }
  }
  if (!origen || origen.getLastRow() < 2) return { ok: false, error: "No encontre las horas de Bioma." };

  // Bioma: Marca(1) Fecha(2) Trabajador(3) Horas(4) Actividad(5) Obs(6) Area(7)
  // Cargado por(8), desde el 30/09: las anteriores lo tienen vacio.
  var filas = origen.getRange(2, 1, origen.getLastRow() - 1, 8).getValues();
  var libro = planillaDe(CHACRA_CON_HORAS_APARTE);
  var cfg = leerConfigDe(libro, CHACRA_CON_HORAS_APARTE);
  var temporada = (cfg.temporada && cfg.temporada.nombre) || "";
  var desde = (cfg.temporada && cfg.temporada.inicio) ? new Date(cfg.temporada.inicio) : null;
  var tz = Session.getScriptTimeZone();
  var comoFecha = function (v) {
    return (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : String(v || "");
  };

  var salida = [];
  filas.forEach(function (f) {
    var quien = String(f[2] || "").trim();
    var horas = Number(f[3]) || 0;
    if (!quien || !horas) return;                       // filas vacias o de relleno
    var fecha = f[1];
    // El id sale de la marca temporal: es estable aunque se reordenen las filas.
    var marca = (f[0] instanceof Date) ? f[0].getTime() : 0;
    salida.push([
      "bioma-" + (marca || Utilities.getUuid().slice(0, 8)),
      (desde && fecha instanceof Date && fecha < desde) ? "" : temporada,
      comoFecha(fecha), quien, horas,
      String(f[4] || ""), String(f[6] || ""), String(f[5] || ""),
      String(f[7] || "planilla de horas"), f[0] instanceof Date ? f[0] : ""
    ]);
  });

  var def = HOJAS.horas;
  var hoja = libro.getSheetByName(def.nombre);
  if (!hoja) {
    hoja = libro.insertSheet(def.nombre);
    ponerEncabezados(hoja, def.encabezados);
  }
  // Se borra y se reescribe entera: asi una fila corregida o borrada en Bioma
  // queda igual de este lado, sin duplicados ni sobrantes.
  if (hoja.getLastRow() > 1) {
    hoja.getRange(2, 1, hoja.getLastRow() - 1, def.encabezados.length).clearContent();
  }
  if (salida.length) hoja.getRange(2, 1, salida.length, def.encabezados.length).setValues(salida);
  return { ok: true, copiadas: salida.length };
}

// ---------- Cuentas de sueldos, leidas del proyecto Bioma ----------
//
// La deuda la calcula bioma-db, que es el unico lugar que tiene los dos lados:
// las horas y los pagos. AMA no calcula ni guarda nada de esto: lo pide y
// lo muestra. Llevar la cuenta en dos lados daria dos verdades sobre la misma
// plata, que es justo lo que este arreglo viene a evitar.
//
// Esto es SOLO de Chacra Tica. Las demas chacras no tienen esta seccion: sus
// horas van a su propia planilla y no hay ninguna economia compartida. Por eso
// la direccion vive en una propiedad con el codigo de chacra adelante, y si una
// chacra no figura ahi, para ella la seccion no existe.
//
// Propiedades del script (Configuracion del proyecto > Propiedades):
//   CUENTAS_URLS      {"tica":"https://script.google.com/macros/s/..../exec"}
//   CUENTAS_VEN_TODO  {"tica":["Marto","Tomi"]}
//
// La direccion NO va en el codigo: el repositorio es publico.
function urlCuentasDe(chacra) {
  try {
    var p = PropertiesService.getScriptProperties().getProperty("CUENTAS_URLS");
    if (!p) return "";
    return JSON.parse(p)[String(chacra).toLowerCase()] || "";
  } catch (e) { return ""; }
}

// Quienes pueden ver las cuentas de todo el equipo. El resto ve la suya y nada
// mas. El endpoint de Bioma no puede distinguir quien pregunta, pero AMA
// si: sabe de quien es cada telefono por su credencial, no por el nombre que
// eligio en una lista. Por eso el filtro se hace aca.
function puedeVerTodasLasCuentas(chacra, persona) {
  // La hoja Equipo (30/11): la casilla "Ve todas las cuentas". Mientras dure
  // la transicion, la propiedad de abajo sigue valiendo tambien.
  try {
    var yo = deEquipo_(chacra, persona);
    if (yo && yo.ve_todo && yo.activo) return true;
  } catch (e) { /* sin hoja Equipo: vale la propiedad */ }
  try {
    var p = PropertiesService.getScriptProperties().getProperty("CUENTAS_VEN_TODO");
    if (!p) return false;
    var lista = JSON.parse(p)[String(chacra).toLowerCase()] || [];
    for (var i = 0; i < lista.length; i++) {
      if (claveNombre(lista[i]) === claveNombre(persona)) return true;
    }
  } catch (e) { /* si la propiedad esta mal escrita, nadie ve de mas */ }
  return false;
}

// ---------- Resumen economico del proyecto ----------
//
// Mismo trato que las cuentas: bioma-db calcula, AMA muestra. Otro endpoint de
// solo lectura, otra propiedad, y solo para las chacras que lo tengan.
//   ECONOMIA_URLS      {"tica":"https://script.google.com/macros/s/..../exec"}
//   ECONOMIA_VEN_TODO  {"tica":["Marto","Tomi"]}
//
// Si ECONOMIA_VEN_TODO no esta, vale la lista de las cuentas: quien ya ve la
// plata de todo el equipo no descubre nada nuevo viendo el balance. Se puede
// separar despues sin tocar codigo.
function urlEconomiaDe(chacra) {
  try {
    var p = PropertiesService.getScriptProperties().getProperty("ECONOMIA_URLS");
    if (!p) return "";
    return JSON.parse(p)[String(chacra).toLowerCase()] || "";
  } catch (e) { return ""; }
}

function puedeVerLaEconomia(chacra, persona) {
  try {
    var p = PropertiesService.getScriptProperties().getProperty("ECONOMIA_VEN_TODO");
    if (p) {
      var lista = JSON.parse(p)[String(chacra).toLowerCase()] || [];
      for (var i = 0; i < lista.length; i++) {
        if (claveNombre(lista[i]) === claveNombre(persona)) return true;
      }
      return false;
    }
  } catch (e) { /* mal escrita: se cae a la lista de las cuentas */ }
  return puedeVerTodasLasCuentas(chacra, persona);
}

function traerEconomiaDeBioma(chacra, forzar) {
  var url = urlEconomiaDe(chacra);
  if (!url) return null;
  var cache = CacheService.getScriptCache();
  var llave = "economia_" + chacra;
  var guardado = forzar ? null : cache.get(llave);
  if (guardado) return JSON.parse(guardado);

  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  var datos = JSON.parse(r.getContentText());
  if (!datos || datos.api !== 1) {
    throw new Error(datos && datos.error ? datos.error : "Respuesta inesperada de Bioma.");
  }
  cache.put(llave, JSON.stringify(datos), 600);
  return datos;
}

// Lo que ve este telefono del estado economico. Quien no esta habilitado ve
// como viene la liquidacion de sueldos y en que se trabajo: eso responde "el
// proyecto esta pagando?" y "en que se nos fue la temporada?", que es lo que
// legitimamente le importa a alguien que trabaja, sin abrir ingresos, egresos
// ni margen.
function economiaParaElTelefono(chacra, persona, forzar) {
  var d = traerEconomiaDeBioma(chacra, forzar);
  if (!d) return null;
  var todo = puedeVerLaEconomia(chacra, persona);
  var base = {
    actualizado: d.actualizado, moneda: d.moneda || "ARS",
    temporada: d.temporada || "", ve_todo: todo,
    sueldos: d.sueldos || null, horas: d.horas || null,
  };
  if (!todo) return base;
  base.resumen = d.resumen || null;
  base.meses = d.meses || [];
  base.ingresos_por_concepto = d.ingresosPorConcepto || [];
  base.egresos_por_concepto = d.egresosPorConcepto || [];
  return base;
}

// ---------- Proyeccion de la temporada, para AMA Economia ----------
//
// El camino inverso al de las cuentas: aca AMA Produccion es quien sabe y
// Economia quien pregunta. Produccion dice que se planto, cuanto y con que
// rinde; Economia le pone los precios. Cada lado decide lo suyo y ninguno
// copia al otro, asi no hay dos verdades.
//
// Lo pide el SERVIDOR de bioma-db con UrlFetchApp, nunca un navegador. La clave
// va en una propiedad del script, una por chacra, y solo abre esta respuesta:
//   PROYECCION_TOKENS  {"tica":"<clave larga al azar>"}
// Una chacra sin clave no se puede consultar, que es lo que corresponde a las
// cuatro que no tienen nada que ver con la economia de Bioma.
function tokenDeProyeccionValido(chacra, token) {
  if (!token) return false;
  try {
    var p = PropertiesService.getScriptProperties().getProperty("PROYECCION_TOKENS");
    if (!p) return false;
    // Sin espacios de los costados: al pegar en la propiedad se cuelan solos.
    var esperado = String(JSON.parse(p)[String(chacra).toLowerCase()] || "").trim();
    return !!esperado && esperado === String(token).trim();
  } catch (e) { return false; }
}

// Se ejecuta A MANO desde el editor cuando AMA Economia dice que la clave no
// abre la proyeccion. Dice que tiene la propiedad sin mostrar la clave entera,
// para compararla con tools/token_proyeccion.txt. No hace falta implementar
// para correrla: alcanza con guardar.
function revisarClaveProyeccion() {
  var p = PropertiesService.getScriptProperties().getProperty("PROYECCION_TOKENS");
  if (p === null) {
    Logger.log("No existe la propiedad PROYECCION_TOKENS (revisar el nombre, en mayusculas).");
    return;
  }
  var datos;
  try { datos = JSON.parse(p); } catch (e) {
    Logger.log("PROYECCION_TOKENS no es un JSON. Tiene que ser {\"tica\": \"<clave>\"}, con");
    Logger.log("llaves y comillas rectas. Hoy empieza con: " + String(p).slice(0, 6) + "...");
    return;
  }
  Object.keys(datos).forEach(function (k) {
    var t = String(datos[k] || "");
    Logger.log("chacra '" + k + "': clave de " + t.trim().length + " caracteres, empieza con "
               + t.trim().slice(0, 4) + " y termina con " + t.trim().slice(-4)
               + (t !== t.trim() ? " (tiene espacios de mas)" : ""));
  });
  if (!datos.tica) Logger.log("OJO: no hay clave para 'tica' (en minusculas).");
}

// Lo que la chacra decidio producir: el plan de la configuracion, cultivo por
// cultivo. Viaja la superficie, el rinde y los kilos ya calculados: si Economia
// rehiciera la cuenta, algun dia daria distinto que la pantalla de Plan.
function proyeccionDe(chacra) {
  var libro = planillaDe(chacra);
  var cfg = leerConfigDe(libro, chacra);
  var b = cfg.bancal || {};
  var m2Bancal = (Number(b.largo_m) || 0) * (Number(b.ancho_m) || 0);

  // Cuantas generaciones tiene cada cultivo en el plan: dice si el numero es
  // una siembra grande o varias escalonadas.
  var gens = {};
  try {
    generacionesDelPlan(chacra).forEach(function (g) {
      var k = claveCultivo(g.cultivo);
      gens[k] = (gens[k] || 0) + 1;
    });
  } catch (e) { /* sin hoja de generaciones la proyeccion igual sirve */ }

  var redondo = function (n, d) { var f = Math.pow(10, d); return Math.round(n * f) / f; };
  var plan = (cfg.plan || []).map(function (p) {
    var sup = Number(p.superficie_m2) || 0;
    var rinde = Number(p.rinde_kg_m2) || 0;
    return {
      cultivo: p.cultivo,
      superficie_m2: redondo(sup, 2),
      bancales: m2Bancal ? redondo(sup / m2Bancal, 2) : 0,
      rinde_kg_m2: rinde,
      kg: Number(p.cosecha_esperada_kg) || Math.round(sup * rinde),
      generaciones: gens[claveCultivo(p.cultivo)] || 0,
    };
  });

  return {
    ok: true, api: 1,
    chacra: chacra, nombre: cfg.nombre || chacra,
    temporada: (cfg.temporada || {}).nombre || "",
    bancal_m2: m2Bancal,
    plan: plan,
    actualizado: new Date().toISOString(),
  };
}

// Lo vigente del stock (la ultima foto de cada lugar, ver stockDe), para que
// AMA Economia arme la oferta de la semana. Solo lo que sirve para vender:
// que hay, cuanto y desde cuando. Ni quien lo relevo ni el registro completo.
function stockParaComercializar(chacra, fecha) {
  var s = stockDe(chacra, fecha, "");
  var numero = function (v) { return v === "" || v == null ? "" : Number(v); };
  return {
    ok: true, api: 1, chacra: chacra, fecha: s.fecha,
    vigente: s.vigente.map(function (o) {
      return {
        fecha: o["Fecha"], tipo: o["Tipo"] || "En campo",
        cultivo: o["Cultivo"], variedad: o["Variedad"] || "",
        sector: o["Sector"] || "", bancal: o["Bancal"] || "", lugar: o["Lugar"] || "",
        formato: o["Formato"] || "kg", cantidad: numero(o["Cantidad"]),
        peso_unidad: numero(o["Peso unidad kg"]), kg: numero(o["Kg"]),
        disponible: o["Disponible desde"] || o["Fecha"],
        observaciones: o["Observaciones"] || "", apuro: o["Apuro"] || "",
        marca: o["Marca"] || "", tamano: o["Tamaño"] || "",
      };
    }),
  };
}

// Se cachea unos minutos: los numeros cambian cuando se importan horas o se
// registra un pago, no a cada rato, y asi seis telefonos abriendo la seccion no
// son seis viajes a Bioma.
function traerCuentasDeBioma(chacra, forzar) {
  var url = urlCuentasDe(chacra);
  if (!url) return null;
  var cache = CacheService.getScriptCache();
  var llave = "cuentas_" + chacra;
  // Al corregir algo en Bioma se quiere ver el efecto ya, no dentro de diez
  // minutos. Forzar es solo para la administracion: si cualquiera pudiera, seis
  // telefonos abriendo la seccion serian seis viajes y la cache no serviria.
  var guardado = forzar ? null : cache.get(llave);
  if (guardado) return JSON.parse(guardado);

  var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  var datos = JSON.parse(r.getContentText());
  // Si no viene "api", la respuesta no es del contrato que conocemos.
  if (!datos || datos.api !== 1) {
    throw new Error(datos && datos.error ? datos.error : "Respuesta inesperada de Bioma.");
  }
  cache.put(llave, JSON.stringify(datos), 600);
  return datos;
}

// Lo que ve este telefono. Devuelve siempre la cuenta propia; las demas solo si
// la persona esta habilitada.
function cuentasParaElTelefono(chacra, persona, forzar) {
  var datos = traerCuentasDeBioma(chacra, forzar);
  if (!datos) return { ok: false, error: "Esta chacra no tiene cuentas de sueldos." };

  var todo = puedeVerTodasLasCuentas(chacra, persona);
  var mios = (datos.trabajadores || []).filter(function (t) {
    return claveNombre(t.nombre) === claveNombre(persona);
  });

  return {
    ok: true,
    api: datos.api,
    actualizado: datos.actualizado,
    moneda: datos.moneda || "ARS",
    yo: persona,
    ve_todo: todo,
    trabajadores: todo ? (datos.trabajadores || []) : mios,
    // Los totales del proyecto y los pagos sin dueño son del colectivo: solo
    // los ve quien puede ver todo. Al lado de una sola cuenta confundirian.
    totales: todo ? datos.totales : null,
    pagos_sin_persona: todo ? (datos.pagosSinPersona || []) : null,
    // Va en el mismo viaje para no hacer dos pedidos desde un celular con mala
    // señal, pero en su propio try: si la economia falla, las cuentas se ven.
    economia: (function () {
      try { return economiaParaElTelefono(chacra, persona, forzar); }
      catch (e) { return { error: String(e) }; }
    })(),
  };
}

// Se ejecuta A MANO desde el editor, una sola vez, para dos cosas:
//
// 1. Autorizar el permiso de pedidos externos. El script nunca habia llamado a
//    una URL de afuera, y Apps Script no deja hacerlo hasta que alguien aprueba
//    el permiso en el editor. Sin esto la seccion Cuentas responde
//    "No cuentas con el permiso para llamar a UrlFetchApp.fetch".
//
// 2. Avisar si los nombres de Bioma coinciden con las personas registradas en
//    AMA. Es la unica llave que une las dos cosas: si un telefono figura
//    como "Lucas" y en las horas dice "Luqui", esa persona abre Cuentas y no ve
//    nada. Mejor descubrirlo aca que en el celular de alguien.
//
// Elegir probarCuentas en la lista de funciones, Ejecutar, y mirar el registro.
function probarCuentas() {
  var chacra = CHACRA_CON_HORAS_APARTE;
  if (!urlCuentasDe(chacra)) {
    Logger.log("Falta la propiedad CUENTAS_URLS con la direccion de " + chacra + ".");
    return;
  }
  var datos = traerCuentasDeBioma(chacra);
  var nombres = (datos.trabajadores || []).map(function (t) { return t.nombre; });
  Logger.log("Bioma respondio: " + nombres.length + " cuentas, actualizado "
             + datos.actualizado);
  Logger.log("  " + nombres.join(", "));
  if (datos.totales) Logger.log("  totales: " + JSON.stringify(datos.totales));

  // Personas con telefono activo en esta chacra
  var hoja = SpreadsheetApp.openById(PLANILLA_ACCESOS_ID).getSheetByName("Dispositivos");
  var personas = [], vistos = {};
  if (hoja && hoja.getLastRow() > 1) {
    hoja.getRange(2, 1, hoja.getLastRow() - 1, DISPOSITIVOS_ENCABEZADOS.length)
        .getValues().forEach(function (f) {
      var quien = String(f[2] || "").trim();
      if (!quien) return;
      if (String(f[1]).toLowerCase() !== chacra) return;
      if (String(f[3]).toUpperCase().indexOf("S") !== 0) return;
      if (!vistos[claveNombre(quien)]) { vistos[claveNombre(quien)] = true; personas.push(quien); }
    });
  }

  var enBioma = {};
  nombres.forEach(function (n) { enBioma[claveNombre(n)] = true; });
  var sueltos = personas.filter(function (q) { return !enBioma[claveNombre(q)]; });

  Logger.log("Telefonos activos en " + chacra + ": " + personas.join(", "));
  if (sueltos.length) {
    Logger.log("OJO: estas personas tienen telefono pero no tienen cuenta en Bioma,");
    Logger.log("asi que al abrir Cuentas no van a ver nada: " + sueltos.join(", "));
    Logger.log("Se arregla igualando el nombre en la hoja Dispositivos o en la de horas.");
  } else {
    Logger.log("Todos los telefonos activos tienen su cuenta en Bioma.");
  }
}


// Nombre comparable: sin tildes ni mayusculas, para que "Luqui" encuentre su
// tarifa aunque en Config este escrito distinto. Se llama claveNombre y no
// clave porque 'clave' ya se usa como variable en varias funciones de aca.
function claveNombre(n) {
  return String(n || "").trim().toLowerCase()
    .replace(/[áàä]/g, "a").replace(/[éèë]/g, "e").replace(/[íìï]/g, "i")
    .replace(/[óòö]/g, "o").replace(/[úùü]/g, "u").replace(/ñ/g, "n");
}

// ---------- Lista de productos para registrar stock (10/11) ----------
//
// Al registrar stock de algo Elaborado (o Fruta, Plantines, Otro) la app
// ofrecia la lista de verduras. Los productos que se venden ya estan en una
// planilla: la hoja "productos" de bioma-db (la que usa AMA Economia), o la
// planilla de productos que la reemplace. Se lee de ahi, por chacra:
//
// Propiedad del script:  PRODUCTOS_PLANILLAS  {"tica":"<id de la planilla>"}
//
// Una chacra que no figura no recibe lista y la app sigue como antes (texto
// libre). Las columnas se buscan por su encabezado, no por posicion, para
// que sirva con la hoja de bioma-db ("producto", "presentación", "categoría",
// "SKU", "unidad", "activo") o con la planilla AMA - Productos ("Se vende
// por" y "Kg por unidad" en vez de unidad y presentación).
//
// NUNCA viajan los precios: quien trabaja en la chacra no ve plata por AMA
// Produccion. Solo nombre, presentacion, categoria, SKU y unidad.
function planillaDeProductos_(chacra) {
  try {
    var p = PropertiesService.getScriptProperties().getProperty("PRODUCTOS_PLANILLAS");
    if (!p) return "";
    return JSON.parse(p)[String(chacra).toLowerCase()] || "";
  } catch (e) { return ""; }
}

function productosParaStock(chacra, forzar) {
  var id = planillaDeProductos_(chacra);
  if (!id) return null;
  var cache = CacheService.getScriptCache();
  var llave = "productos_" + chacra;
  if (!forzar) {
    var guardado = cache.get(llave);
    if (guardado) return JSON.parse(guardado);
  }
  var libro = SpreadsheetApp.openById(id);
  var hoja = null;
  libro.getSheets().forEach(function (h) {
    if (!hoja && claveNombre(h.getName()) === "productos") hoja = h;
  });
  if (!hoja || hoja.getLastRow() < 2) return [];
  var valores = hoja.getDataRange().getValues();
  var cab = valores[0].map(claveNombre);
  var col = function (nombres) {
    for (var i = 0; i < nombres.length; i++) {
      var j = cab.indexOf(nombres[i]);
      if (j >= 0) return j;
    }
    return -1;
  };
  var c = {
    nombre: col(["producto", "nombre"]), presentacion: col(["presentacion"]),
    categoria: col(["categoria"]), sku: col(["sku"]), unidad: col(["unidad", "se vende por"]),
    kg: col(["kg por unidad", "kg x unidad"]), activo: col(["activo"]),
  };
  if (c.nombre < 0) return [];
  // Cada establecimiento nombra sus categorias como quiere (22/12): la hoja
  // "categorias" del mismo libro dice que es cada una (verdura, fruta,
  // elaborado...). Sin esa hoja, la app se guia por el nombre, como antes.
  var tipos = {};
  libro.getSheets().forEach(function (h) {
    if (claveNombre(h.getName()) !== "categorias") return;
    h.getDataRange().getValues().slice(1).forEach(function (f) {
      if (claveNombre(f[0]) && claveNombre(f[1])) tipos[claveNombre(f[0])] = claveNombre(f[1]);
    });
  });
  var leerCol = function (fila, k) { return c[k] < 0 ? "" : String(fila[c[k]] == null ? "" : fila[c[k]]).trim(); };
  var salida = [];
  for (var i = 1; i < valores.length; i++) {
    var f = valores[i];
    var nombre = leerCol(f, "nombre");
    if (!nombre) continue;
    // Como normBool_ de bioma-db: vacio es activo.
    var a = c.activo < 0 ? "" : f[c.activo];
    if (a === false || /^(no|false|0|inactivo)$/i.test(String(a).trim())) continue;
    salida.push({
      nombre: nombre, presentacion: leerCol(f, "presentacion"),
      categoria: leerCol(f, "categoria").toLowerCase(), sku: leerCol(f, "sku"),
      unidad: leerCol(f, "unidad").toLowerCase(),
      kg: c.kg < 0 ? "" : (Number(String(f[c.kg]).replace(",", ".")) || ""),
      tipo: tipos[claveNombre(leerCol(f, "categoria"))] || "",
    });
  }
  try { cache.put(llave, JSON.stringify(salida), 600); } catch (e) { /* muy grande */ }
  return salida;
}

// ---------- Catalogo de cultivos que aportan las chacras ----------
//
// El catalogo base (docs/catalogo.json) lo definimos nosotros y viaja con la
// app, asi que anda sin señal. Lo que se agrega desde los telefonos vive en una
// planilla aparte y se suma a ese base: un cultivo que carga Huerma queda
// disponible para todas, que es el punto de que lo carguen ellos.
//
// Propiedad del script:  PLANILLA_CATALOGO  <id de la planilla>
// Si no esta, todo sigue funcionando con el catalogo base y nada mas.
// Las dos ultimas se agregaron el 24/09 y van AL FINAL a proposito: la planilla
// ya tenia 38 cultivos cargados, y meter columnas en el medio habria corrido de
// lugar todos los datos que ya estaban.
//
// "Dias en almacigo" sigue siendo el valor unico de siempre, y es el respaldo
// de los cultivos que no tengan los estacionales.
var CATALOGO_ENCABEZADOS = [
  "Cultivo", "Tipo de siembra", "Días en almácigo", "Días de trasplante a cosecha",
  "Días a cosecha", "Días en cosecha", "Líneas por bancal", "Distancia cm",
  "Rinde kg/m²", "Agregado por", "Chacra", "Fecha", "Observaciones",
  "Almácigo otoño-invierno", "Almácigo primavera-verano"];

function idCatalogo() {
  try {
    return PropertiesService.getScriptProperties().getProperty("PLANILLA_CATALOGO") || "";
  } catch (e) { return ""; }
}

function hojaCatalogo() {
  var id = idCatalogo();
  if (!id) return null;
  return hojaSuelta(id, "Cultivos", CATALOGO_ENCABEZADOS);
}

// Los cultivos aportados, con su perfil. Se cachea: cambian muy de vez en
// cuando y los piden todos los telefonos al arrancar.
function cultivosAgregados(forzar) {
  var cache = CacheService.getScriptCache();
  if (!forzar) {
    var guardado = cache.get("catalogo_aportado");
    if (guardado) return JSON.parse(guardado);
  }
  var hoja = hojaCatalogo();
  var salida = { cultivos: [], perfiles: {} };
  if (hoja && hoja.getLastRow() > 1) {
    var filas = hoja.getRange(2, 1, hoja.getLastRow() - 1, CATALOGO_ENCABEZADOS.length)
                    .getValues();
    filas.forEach(function (f) {
      var nombre = String(f[0] || "").trim();
      if (!nombre) return;
      // Si el mismo cultivo se cargo dos veces, vale el ultimo: alguien lo
      // corrigio. Se compara sin tildes para que "Ají" y "Aji" no convivan.
      salida.perfiles[nombre] = {
        tipo_siembra: String(f[1] || ""),
        dias_almacigo: Number(f[2]) || 0,
        dias_trasplante_cosecha: Number(f[3]) || 0,
        dias_a_cosecha: Number(f[4]) || 0,
        dias_en_cosecha: Number(f[5]) || 0,
        lineas_bancal: Number(f[6]) || 0,
        distancia_cm: Number(f[7]) || 0,
        rinde_ref_kg_m2: Number(f[8]) || 0,
        aportado_por: String(f[9] || ""),
        chacra: String(f[10] || ""),
        dias_almacigo_oi: Number(f[13]) || 0,
        dias_almacigo_pv: Number(f[14]) || 0,
      };
    });
    var vistos = {};
    Object.keys(salida.perfiles).forEach(function (n) {
      var k = claveCultivo(n);
      if (!vistos[k]) { vistos[k] = true; salida.cultivos.push(n); }
    });
    salida.cultivos.sort();
  }
  cache.put("catalogo_aportado", JSON.stringify(salida), 600);
  return salida;
}

// Alta de un cultivo desde la app. Se rechaza el repetido antes de escribirlo:
// dos filas del mismo cultivo con datos distintos serian dos verdades.
function guardarCultivo(chacra, r, esAdministrador) {
  var hoja = hojaCatalogo();
  if (!hoja) throw new Error("Falta la propiedad PLANILLA_CATALOGO.");
  var d = r.datos || {};
  var nombre = String(d.cultivo || "").trim();
  if (!nombre) return;

  // Si el cultivo ya esta, se completa en su lugar en vez de agregar otra fila,
  // pero SOLO si estaba sin datos. Los cinco que entraron con el catalogo base
  // (cilantro, pepino, pepinillo, aji, mizuna) existen sin un solo numero, y
  // quien los cultiva tiene que poder llenarlos desde el telefono.
  //
  // Un cultivo con datos NO se sobreescribe: dos chacras discutiendo el marco
  // de plantacion desde sus celulares, sin que nadie vea el cambio, es peor que
  // no poder corregirlo. Esas correcciones van a mano en la planilla.
  var filaExistente = 0;
  if (hoja.getLastRow() > 1) {
    var ya = hoja.getRange(2, 1, hoja.getLastRow() - 1, CATALOGO_ENCABEZADOS.length)
                 .getValues();
    for (var i = 0; i < ya.length; i++) {
      if (claveCultivo(ya[i][0]) !== claveCultivo(nombre)) continue;
      // Columnas 5 a 9: dias a cosecha, dias en cosecha, lineas, distancia, rinde
      var tieneDatos = false;
      for (var c = 4; c <= 8; c++) if (Number(ya[i][c]) > 0) tieneDatos = true;
      // La clave de administracion si puede corregir: la regla es para que dos
      // chacras no se pisen el marco de plantacion desde el celular, no para
      // trabar a quien mantiene el catalogo desde las herramientas.
      if (tieneDatos && !esAdministrador) return;
      filaExistente = i + 2;
      // Se conserva como estaba escrito en el catalogo. Si alguien tipea
      // "cilantro" para completarlo, no tiene por que renombrarlo en minuscula
      // para las seis chacras.
      nombre = String(ya[i][0]).trim();
      break;
    }
  }

  var fila = [
    nombre, String(d.tipo_siembra || ""), d.dias_almacigo || "",
    d.dias_trasplante_cosecha || "", d.dias_a_cosecha || "", d.dias_en_cosecha || "",
    d.lineas_bancal || "", d.distancia_cm || "", d.rinde_ref_kg_m2 || "",
    r.dispositivo || "", String(d.origen || chacra), new Date(),
    String(d.observaciones || ""),
    d.dias_almacigo_oi || "", d.dias_almacigo_pv || "",
  ];
  if (filaExistente) {
    hoja.getRange(filaExistente, 1, 1, CATALOGO_ENCABEZADOS.length).setValues([fila]);
    CacheService.getScriptCache().remove("catalogo_aportado");
    return;
  }
  // El origen marca de donde salio: una chacra, o el catalogo base que venia de
  // la app vieja. Sin eso, los 38 originales figurarian como aportados por
  // Chacra Tica, que no es lo que paso.
  hoja.appendRow(fila);
  CacheService.getScriptCache().remove("catalogo_aportado");
}

// ---------- Diagnostico de las fechas de Registro Horas ----------
//
// En las cuentas de Bioma, julio de Marto daba 32 h cuando el registro tiene
// 45,5. Agosto y septiembre cerraban exactos. Como la columna Fecha se muestra
// sin año en muchas filas ("15/7"), desde afuera no se puede saber que hay
// adentro de la celda. Esto lo dice: si es texto o fecha, y de que año.
function diagnosticoFechas() {
  var bioma = SpreadsheetApp.openById(PLANILLA_HORAS_TICA);
  var hoja = bioma.getSheetByName("Registro Horas");
  if (!hoja) return { ok: false, error: "No encontre 'Registro Horas'." };

  var datos = hoja.getDataRange().getValues();
  var iCab = -1, iFecha = -1, iQuien = -1, iHoras = -1;
  for (var i = 0; i < Math.min(datos.length, 10) && iCab < 0; i++) {
    for (var j = 0; j < datos[i].length; j++) {
      var c = String(datos[i][j]).trim().toLowerCase();
      if (c === "fecha") { iCab = i; iFecha = j; }
      if (c === "trabajador") iQuien = j;
      if (c === "horas") iHoras = j;
    }
  }
  if (iCab < 0) return { ok: false, error: "No encontre la fila de encabezados." };

  var porAnio = {}, textos = [], horasPorAnio = {};
  for (var k = iCab + 1; k < datos.length; k++) {
    var v = datos[k][iFecha];
    var h = Number(datos[k][iHoras]) || 0;
    if (!datos[k][iQuien] && !h) continue;
    if (v instanceof Date) {
      var a = v.getFullYear() + "-" + ("0" + (v.getMonth() + 1)).slice(-2);
      porAnio[a] = (porAnio[a] || 0) + 1;
      horasPorAnio[a] = (horasPorAnio[a] || 0) + h;
    } else {
      porAnio["TEXTO"] = (porAnio["TEXTO"] || 0) + 1;
      horasPorAnio["TEXTO"] = (horasPorAnio["TEXTO"] || 0) + h;
      if (textos.length < 12) {
        textos.push({ fila: k + 1, valor: String(v), quien: String(datos[k][iQuien]), horas: h });
      }
    }
  }
  return { ok: true, filas_por_mes: porAnio, horas_por_mes: horasPorAnio,
           ejemplos_de_texto: textos };
}

// ---------- Exportar a la app de escritorio ----------

function exportarHoja(chacra, cual) {
  var def = HOJAS[String(cual).toLowerCase()];
  if (!def) return [];
  var hoja = planillaDe(chacra).getSheetByName(def.nombre);
  if (!hoja || hoja.getLastRow() < 2) return [];
  var tz = Session.getScriptTimeZone();
  var datos = hoja.getRange(1, 1, hoja.getLastRow(), def.encabezados.length).getValues();
  var cabeceras = datos.shift();
  return datos.map(function (f) {
    var obj = {};
    cabeceras.forEach(function (c, i) {
      var v = f[i];
      obj[c] = (v instanceof Date) ? Utilities.formatDate(v, tz, "yyyy-MM-dd") : v;
    });
    return obj;
  });
}

// ---------- Auxiliares ----------

// Las columnas que guardan listas de bancales ("4, 5") van como texto: si no,
// la planilla las interpreta como una fecha (ver guardarGeneracion).
function columnasComoTexto(hoja, def) {
  (def.columnasTexto || []).forEach(function (c) {
    hoja.getRange(1, c, hoja.getMaxRows(), 1).setNumberFormat("@");
  });
}

function obtenerHoja(libro, def) {
  var hoja = libro.getSheetByName(def.nombre);
  if (!hoja) {
    hoja = libro.insertSheet(def.nombre);
    ponerEncabezados(hoja, def.encabezados);
    hoja.autoResizeColumns(1, def.encabezados.length);
    return hoja;
  }
  // Si las columnas cambiaron y la hoja todavia no tiene datos, se rehace el
  // encabezado: si no, las filas nuevas entrarian corridas de lugar.
  if (hoja.getLastRow() <= 1) {
    var actuales = hoja.getLastColumn()
      ? hoja.getRange(1, 1, 1, hoja.getLastColumn()).getValues()[0].join("|") : "";
    if (actuales !== def.encabezados.join("|")) {
      hoja.clear();
      ponerEncabezados(hoja, def.encabezados);
    }
    return hoja;
  }
  // Con datos: si a la hoja le faltan columnas AL FINAL (las que se suman con
  // el tiempo, como Origen en Siembras el 03/10), se escriben sus titulos. Las
  // que ya estaban no se tocan: los datos se leen por posicion.
  var ancho = hoja.getLastColumn();
  if (ancho < def.encabezados.length) {
    hoja.getRange(1, ancho + 1, 1, def.encabezados.length - ancho)
        .setValues([def.encabezados.slice(ancho)])
        .setFontWeight("bold").setBackground("#DCE9DD");
  }
  return hoja;
}

// Un numero, o vacio si no hay: el cero es un dato ("justo a tiempo") y no
// tiene que quedar como celda vacia.
function numeroOVacio(v) {
  return (v === 0 || v === "0") ? 0 : (v === "" || v == null || isNaN(Number(v)) ? "" : Number(v));
}

function ponerEncabezados(hoja, encabezados) {
  hoja.getRange(1, 1, 1, encabezados.length).setValues([encabezados])
      .setFontWeight("bold").setBackground("#DCE9DD");
  hoja.setFrozenRows(1);
}

function idsExistentes(hoja) {
  var mapa = {};
  var ultima = hoja.getLastRow();
  if (ultima < 2) return mapa;
  var desde = Math.max(2, ultima - 1000);
  hoja.getRange(desde, 1, ultima - desde + 1, 1).getValues().forEach(function (f) {
    if (f[0]) mapa[f[0]] = true;
  });
  return mapa;
}

function respuesta(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
