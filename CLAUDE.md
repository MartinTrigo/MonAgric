# AMA · App de Monitoreo Agrícola Agroecológico — contexto del proyecto

Se lee solo al abrir el proyecto. Es la memoria: qué es esto, cómo está hecho,
qué se decidió y qué errores ya cometimos. Antes de proponer cambios, leer
también `PENDIENTES.md` (dónde quedamos) y `DECISIONES.md` (por qué las cosas
son como son).

## Qué es

App de monitoreo productivo para emprendimientos agroecológicos, usada por
**seis chacras de la Comarca Andina**: Chacra Tica, Huerma, Foco Verde,
La Milpa, La Huertota y Tierra Linda. Cada una tiene su planilla, su configuración y su
gente; comparten el catálogo de cultivos y las áreas de trabajo.

- **App publicada:** <https://martintrigo.github.io/MonAgric/>
- **Repositorio: PÚBLICO**, AGPL-3.0. Nunca subir URLs de Web App ni claves.
- **El nombre es AMA · Aplicaciones para el Manejo Agroecológico** (28/9/2026),
  con tres versiones: **AMA Producción** (esta), **AMA Economía** (bioma-mov) y
  **AMA Salud** (a futuro). La carpeta, el repositorio y las claves internas
  siguen siendo `monagric`: renombrarlas le borraría a cada teléfono su
  credencial y lo que tenga sin enviar. **No tocar.**

## El ecosistema

Desde el 23/10/2026 todo AMA vive en `C:\MARTO\INFORMATICA\AMA\`. El mapa del
sistema y las reglas comunes están en `AMA\CLAUDE.md`. Esta app es
`AMA\produccion` (el repositorio sigue llamándose `MonAgric`).

| Proyecto | Carpeta | Qué hace | Relación |
|---|---|---|---|
| **AMA Producción** (esta) | `AMA\produccion` | Siembras, trasplantes, cosechas, tareas, horas | — |
| **AMA Economía** (`bioma-mov`) | `AMA\economia` | Economía de Proyecto Bioma | Calcula las cuentas y el resumen que AMA muestra |
| **Planilla de horas** (`bioma-horas`) | `AMA\_archivo\horas-bioma` | Planilla histórica de horas | Tica sigue cargando ahí, ahora por `Code.gs` |
| **Cocina Viva** | `INFORMATICA\Cocina Viva` | Ventas y stock de fermentos | Misma arquitectura, más madura |

**Las dos apps se gestionan desde la misma conversación** (desde el 15/9/2026),
abierta en la carpeta `AMA`. El contexto de Economía está en
`AMA\economia\CLAUDE.md`, que es tan importante como este archivo: leerlo antes
de tocar economía.

## Arquitectura

PWA en HTML + CSS + JavaScript puro. **Sin frameworks, sin compilación.**

```
docs/index.html     las pantallas, la barra de secciones y los <script> en orden
docs/styles.css     estilo
docs/js/*.js        el frontend, un archivo por tema (antes un app.js de 6.200
                    líneas; se partió el 30/09 sin cambiar código). Ver
                    ARQUITECTURA.md: qué hay en cada uno y el orden de carga
docs/pruebas.html   pruebas de las cuentas (etapas, plantas, bandejas, cola…):
                    abrirla antes de publicar, tiene que dar todo en verde
docs/sw.js          service worker: red primero, caché de respaldo
docs/catalogo.json  cultivos y perfiles, iguales para todas las chacras
docs/juego/         Pac-Farm, el juego
docs/ayuda/         la guía de uso (botón «Ayuda» de la barra): página aparte, el
                    service worker NO la guarda, así no pesa en el teléfono. Las
                    capturas son de una chacra inventada: rehacerlas con
                    ayuda/capturas/datos-ejemplo.js (instrucciones adentro).
                    Nunca capturas con datos de una chacra real: el repo es público
apps-script/Code.gs            el "servidor" de las seis chacras
apps-script/Codigo-horas-bioma.gs  script aparte, vive en la planilla de horas
                    (Web App archivado el 30/09: Code.gs escribe esas horas)
tools/*.py          herramientas de administración (usan clave de admin)
```

**Dónde vive el servidor:** `Code.gs` está dentro de la planilla
**MonAgric Datos 2026-27** (que es también la de Chacra Tica), en Extensiones →
Apps Script. Atiende a las seis chacras. Es una fragilidad conocida: si esa
planilla se rompe, se cae la app para todos. Mover el script a un proyecto
propio está pendiente y no es urgente.

**Estilo (10/10):** letra **Figtree** (en `docs/fuentes/`, licencia OFL; la
misma que AMA Economía), verdes claros hacia el lima, y **modo claro y
oscuro**: el oscuro sigue al teléfono salvo que se elija a mano en Ajustes
(`monagric_tema` → `data-tema` en `<html>`, aplicado en el `<head>` antes de
dibujar). **Todo color va por las variables de `:root` en `styles.css`**, que
se redefinen para el oscuro: un color escrito a mano en el CSS o en el
JavaScript no cambia con el modo y queda ilegible. Las barras de cultivos
(`colorEtapa`) son la excepción a propósito: se leen en los dos modos.
AMA Economía tiene su propia paleta (trigo y ámbar desde el 21/12), con la misma letra.

**Publicación:** GitHub Pages sirve desde `/docs`. Cada push publica. Al
cambiar archivos hay que subir `CACHE` en `sw.js` y `VERSION_APP` en
`js/base.js`. Un archivo nuevo en `docs/js/` va en `index.html`, en la lista
`ARCHIVOS` de `sw.js` y en `pruebas.html`, en el mismo orden.

La revisión de arquitectura del 30/09 (zonas críticas y el plan de
refactorización en pasos) está en `ARQUITECTURA.md`.

## Reglas duras (romperlas ya causó problemas reales)

1. **Nunca cambiar las claves de `localStorage`** (`monagric_*`) ni la
   dirección del repositorio. Doce teléfonos perderían su credencial y los
   registros sin enviar.
2. **Al actualizar el Apps Script**: Implementar → Administrar implementaciones
   → ✏ → **Nueva versión**. Nunca "Nueva implementación": crea otra URL y la
   app sigue hablando con la vieja. Pasó dos veces.
3. **Guardar y pegar el código no alcanza**: el Web App sirve la versión
   congelada al implementar. `python tools/version_servicio.py` dice si el
   servicio corre código viejo.
4. **Verificar en el navegador antes de publicar.** Levantar el preview y
   ejercitar el cambio de verdad. Los peores errores del proyecto —horas y
   tareas sin poder guardarse durante dos días— pasaron por leer el código en
   vez de probarlo.
5. **Nunca escribir datos de prueba en las planillas de producción.** Usar
   datos simulados en el navegador, interceptando `guardarRegistro`.
6. **Nada de secretos en el repo.** Las URLs de los endpoints de Bioma van en
   las propiedades del script, nunca en el código.
7. **Al pedir datos dentro de `render()`, poner guard.** Sin él, la respuesta
   redibuja, redibujar vuelve a pedir, y queda un lazo que manda la pantalla
   arriba y golpea el servicio. Pasó con `traerCuentas`.
8. **Lo que redibuja porque llegaron datos va por `redibujarConDatos()`,
   nunca `render(vista)` a secas.** `render` sin `true` vuelve la pantalla
   arriba y borra los formularios; al terminar cada sincronización eso hacía
   saltar la pantalla después de cada cosa guardada (28/09, "no me deja
   trabajar"). `redibujarConDatos` conserva el scroll y no redibuja si la
   persona tocó un campo o está arrastrando en el mapa.
9. **En una pantalla nueva, lo que muestra datos del servicio va en una
   parte** (`parte()` o `data-parte`, ver ARQUITECTURA 4.5) y el formulario
   afuera: así al llegar datos se cambia la lista y no se borra lo que la
   persona está cargando.

## El plan y la carga de datos, juntos (29/09)

- **"Para sembrar" y "Para trasplantar" viven en su sección**, arriba del
  formulario, como listas desplegables. Inicio solo muestra cuántas hay.
  Tocar una completa el formulario con el plan: fecha de hoy (contra ella se
  compara después lo planificado), cultivo, variedad, generación, bandejas
  (plantas del marco ÷ alvéolos, una planta por alvéolo), y en trasplantes los
  bancales que el plan le dio en el mapa. Todo queda editable.
- **Lo que se registra es lo que se hizo, tal cual**: fecha real, marco real.
  La diferencia con el plan sale de comparar las hojas, no se anota aparte.
- **Corregir y borrar registros** desde "Últimos movimientos" (siembras,
  trasplantes, cosechas, horas; las de Tica en la planilla de Bioma). El
  servicio rearma la fila con la misma receta que al cargarla y deja copia de
  cómo estaba en la hoja **Cambios** de la chacra: un borrado por error se
  recupera de ahí. Borrar y corregir tocan **todas** las filas con ese id
  (01/10: dos cosechas repetidas "volvían" porque se borraba solo la primera
  copia). Los botones aparecen solo si la configuración trae
  `corregir: true` (servicio nuevo); contra uno viejo quedarían en la cola.
- **Corregir una tarea** (26/12, v144): lápiz en Tareas. La que no se envió se
  arregla en la cola; la enviada viaja como `tareas_editar` y solo si el
  servicio avisa `cfg.tareas_editar`. No pasa por `corregirRegistro`, que
  rearma la fila entera y la volvería a «Pendiente». Marcar, reabrir y corregir
  se aplican después de escribir las tareas nuevas del mismo envío.
- La generación del plan tiene **Variedad** (columna al final de la hoja).
- **Una generación sembrada no se saca del plan** (sus siembras quedarían
  sueltas). Su ✕ (y «Sacar del plan» en el panel) va tenue y, al tocarla,
  explica por qué y qué hacer: corregir la siembra si tenía otro número, o
  terminarla en Cosechas (`porQueNoSeBorra`, 17/12, v117).

## Planificado, real y previsto (03/10)

Cada etapa de una generación tiene tres fechas. Es el corazón del
seguimiento: ver en tiempo real qué pasa en el campo y, temporada tras
temporada, tener un catálogo con fechas reales.

- **Planificada**: la de *Plan generaciones*. Se mueve (arrastrar, editar)
  solo mientras la generación no se sembró. Después es la **línea de base** y
  no se toca: una sembrada no se arrastra ni se edita su fecha.
- **Real**: Siembras / Trasplantes. Se cambia solo con Corregir.
- **Prevista**: lo que falta = última fecha real + días teóricos. Desde el
  09/10 los días teóricos de lo ya sembrado son los del **catálogo para la
  estación de la siembra real** (`diasBandejaPrevistos`), con el plan de
  respaldo; antes eran los del plan de la generación, y corregir el catálogo
  no movía nada (la coliflor G2 pedía trasplante a los 35 días del plan
  cuando la G1 había tardado 41). Lo **encargado o comprado** va al bancal el
  día que llega (columna "Trasplante estimado"), nunca siembra teórica +
  días (`previstoDesdeSiembra`). Lo planificado sigue con los días del plan
  (`diasBandejaDe`). Ver también `trasplantadaEl` y `tramosDe`. Al
  registrar la siembra o el trasplante, la barra se corre sola y deja una marca
  punteada donde estaba lo planificado.
- **Los datos de los cultivos se corrigen en la planilla «AMA - Catálogo de
  cultivos»** (hoja Cultivos; propiedad `PLANILLA_CATALOGO`): un número ahí
  le gana a `catalogo.json`; vacío o 0 no borra. Los días de almácigo por
  estación son las columnas N (otoño-invierno, abril a septiembre) y O
  (primavera-verano): ganan sobre C. El servidor la recuerda 10 minutos.
- **Lo que dice la planilla le gana a la copia del teléfono.** El teléfono
  guarda lo que envió (`enviados`, los últimos 60); al juntarlo con lo del
  servicio va **después**, solo para sumar lo que el servicio todavía no
  tiene. Al revés (10/10), una siembra corregida en la planilla («Propio» →
  «Encargado») seguía viéndose como estaba en el teléfono que la cargó, y la
  berenjena salía atrasada.
- **En el gráfico del plan**, dentro de cada cultivo las barras van G1, G2,
  G3… de arriba hacia abajo (09/10), aunque se hayan sembrado en otro orden.
- **Dónde queda la diferencia**: en el registro mismo, congelada al cargarlo:
  columnas "Fecha planificada" y "Diferencia plan" en Siembras y Trasplantes
  (cumplimiento del plan). Aparte, Trasplantes guarda "Días en almácigo" contra
  "Días teóricos" del catálogo (calibración). **No mezclar las dos.**
- **Origen** en Siembras: Propio / Encargado / Comprado. Si no es propio, el
  formulario pide cuándo llega listo y guarda una siembra **teórica** (llegada
  − días en bandeja); esa no cuenta para medir días reales en bandeja.
- **Cajón** (sin alvéolos) en Alvéolos: los plantines se cuentan, no se
  multiplican.
- Las columnas "Trasplante estimado" / "Cosecha estimada" de Siembras son una
  foto del día de carga: la pantalla usa siempre lo previsto. (La berenjena
  "atrasada 31 días" del 03/10 salió de ahí.)
- `generaciones` trae `trasplantada_el` del servicio (`cfg.seguimiento`).

## El tablero de Inicio: plan contra real (11/11)

Cuatro relojes y la curva de cosecha acumulada, en `js/tablero.js`. Es la
etapa 1 de `PROMPT-TABLERO.md`.

- **Los hechos los cuenta el servicio** (`?seguimiento=1`, `seguimientoDe`):
  cosecha sumada por semana y cultivo, siembras encargadas, generaciones con
  siembras repetidas, fechas futuras. Solo lo fechado en la temporada (1/7 a
  30/6, por la fecha de inicio de la configuración). El plan cruzado con las
  siembras ya venía en `?generaciones=1`.
- **Lo esperado lo calcula la app con `tramosDe`**, la cuenta que dibuja el
  plan estratégico: el tablero y el plan no pueden decir cosas distintas.
- **Lo esperado usa la fecha PLANIFICADA, no la prevista** (`ventanasDeCosecha`):
  si una siembra se atrasó, lo esperado no se corre con ella. Los kilos de
  cada generación se reparten parejo en sus días de cosecha.
- **Cada reloj dice de qué está hecho** («8 de 19 etapas que tocaban») y al
  tocarlo abre el detalle. Nunca un porcentaje solo.
- **Ritmo**: etapas (siembra y trasplante de cada generación) fechadas hasta
  hoy que ya se hicieron. Una generación partida cuenta una vez.
  **Puntualidad**: mediana de días contra el plan y % dentro de ±7 días; la
  siembra de plantines encargados no se mide. **Confianza del dato**: lo que
  puede hacer mentir a un reloj (almácigo vencido sin trasplante cargado,
  siembra del plan sin registro hace más de 30 días, siembras repetidas,
  fechas futuras, cosecha sin cargar).
- La proyección «a este ritmo» prolonga la proporción de hoy; no se calcula
  hasta que el plan esperaba el 3 % de la temporada.
- Sin generaciones en el plan no hay tablero: queda el Inicio de antes. Contra
  un servicio sin `cfg.tablero`, anda todo menos la línea semanal de cosecha.
- **Falta decidir** qué es «la temporada vigente» cuando la configuración no
  se actualizó: por eso `calcularResumen` sigue sumando las hojas enteras.

**Desde el 30/12 (v145) el Inicio contesta cuatro preguntas** y no muestra siete
relojes. Sale de comparar los relojes con la bibliografía de indicadores en
agroecología (Sarandón 2002 y otros): casi todos medían cumplimiento del plan,
varios se pisaban y ninguno miraba para adelante.

- **¿Vamos al día?** (era Ritmo + Puntualidad), con **siembras y trasplantes
  por separado**: en Tica el atraso estaba en los trasplantes y un número solo
  lo tapaba.
- **¿Cosechamos lo esperado?** (Cosecha a hoy) y **¿Rinden los bancales?**
  (Rinde logrado, ahora también por cultivo, el más bajo primero).
- **¿Qué se viene?** (`js/que-viene.js`, `queSeViene`): bancales que se vacían
  sin nada detrás, lo que hay para sembrar y plantar por semana y cuántos
  cultivos van a estar en cosecha. Los cortes están en `VIENE`. No es un
  porcentaje. Lo atrasado va aparte y corre lo que sigue los mismos días.
- **Confianza del dato** ya no es un reloj: es un aviso que aparece si hay algo
  para revisar. **Siembras logradas** y **Lugar del plan** van plegados en
  «Para el balance de la temporada».
- **Dos preguntas al terminar cualquier generación** (30/12, v148, pedido de
  Martín): **¿quedó algo bueno sin cosechar?** (a ojo, en partes, nunca en kilos:
  no se suma a nada) y **¿qué lo explica?** (`CAUSAS_CIERRE`: no se vendió / el
  cultivo no dio / la cuenta estaba mal; cada grupo lleva a otra decisión).
  Separan lo que el bancal dio de lo que se llevó: el Mix rindió y no se vendió,
  el Pak choi floreció. Con menos del 70 % (`RINDE_BAJO`) la causa es
  obligatoria. Van en Observaciones con marcas (`leerCausas`, `escribirCausas`;
  la vieja «Rindió poco: » se sigue leyendo), sin tocar el servicio ni «¿Cómo
  terminó?». Las ya terminadas se completan con «Anotar», sin reabrirlas
  (`registro_editar` sobre Cierres: va la fila entera, el servicio la rearma).
- **El reloj de adentro** (30/12, v149, pedido de Martín): en «¿Rinden los
  bancales?», un punto por cultivo en su porcentaje (tamaño = kilos esperados).
  Dice si todos andan igual o unos pocos mueven la aguja (`repartoDelRinde`:
  pocos / parejo / varios; cortes en `REPARTO`, a ojo). Por cultivo y no por
  generación: el kilo del cultivo es exacto, el de la generación puede ser un
  reparto. Desde tres cultivos terminados.
- **Los cortes de color (85 y 60) siguen siendo arbitrarios**: cambiarlos cuando
  haya una temporada entera contra la cual comparar.

## Una generación, una siembra (11/11)

- **La app no deja cargar dos veces la misma generación por error.** Al
  elegir el cultivo propone la que sigue (`generacionQueSigue`: la primera del
  plan sin sembrar) y, si esa generación ya tiene siembra, no guarda. Así
  entraron dos Coliflor G1 cuando la segunda era la G2.
- **Repetir una generación se dice a propósito**, en «Esta siembra es»
  (columna **Repetición** de Siembras, al final):
  - *Otra tanda*: otra variedad o más bandejas. Es parte de la siembra.
  - *Resiembra: motivo*: se repuso lo que falló. No corre la fecha de siembra
    de la generación ni se mide contra el plan.
- **La siembra de una generación es la más temprana de las suyas, sin contar
  resiembras** (`laPrimera`, en `generacionesDelPlan`). Antes era la primera
  fila de la hoja: el Zapallito G1, sembrado el 29/09 y resembrado el 30/10,
  figuraba un mes atrasado.
- Qué generaciones ya tienen siembra lo dice el servicio sobre la hoja entera
  (`sembradas`, en `?seguimiento=1`), también para cultivos fuera del plan.
- Una resiembra en bandeja espera trasplante como cualquier almácigo: aparece
  en «Para trasplantar» con la marca «(resiembra)».
- El campo aparece solo si el servicio lo guarda (`cfg.repeticion`).
- Una generación es una **fecha de siembra**, no una variedad: tres variedades
  sembradas el mismo día son una generación con tres tandas.

## Terminar una generación y rinde logrado (12/11)

Dos preguntas distintas, dos medidas: **¿venimos a tiempo?** (Cosecha a hoy,
Ritmo, Puntualidad) y **¿los bancales rinden lo esperado?** (Rinde logrado).
La segunda no mira fechas: el Hakusai que se cosechó antes porque se fue en
flor parecía un éxito en «Cosecha a hoy» y había rendido menos.

- **Una generación se termina** en Cosechas → «Terminar una generación»
  (`js/cierres.js`): cómo terminó (cosecha completa, se fue en flor, plaga o
  enfermedad, malezas, no germinó, clima, otro). Va a la hoja **Cierres**, una fila por generación (cultivo +
  número: las partes de una generación partida se cierran juntas). Reabrir
  es borrar esa fila.
- **Los kilos salen de Cosechas, nunca se escriben al terminar** (30/12, v147,
  pedido de Martín). De memoria no coincidían: el nabo cerró con 256,5 kg y se
  habían cosechado 129. No volver a poner ese casillero. `repartirCosechas`: la
  cosecha con generación va entera a esa; la que no, a las que podían estar
  dándola ese día (en el campo, sin terminar, en ese bancal, con el 80 % de sus
  días a cosecha; si ninguna, la mitad; si no, la más vieja; en una
  terminada con cosecha completa los días los da el cierre, no el catálogo). Si queda más de una, por superficie, y se
  marca «≈» / «unos». El total por cultivo es siempre exacto. La columna Kg de
  Cierres es una foto y el rinde no la lee. Una cosecha completa sin cosechas
  a su nombre no cuenta como 0 %: va a los datos para revisar (`sinCosechas`).
- **Rinde logrado** = esos kilos ÷ kilos esperados de esos bancales
  (`rindeLogrado`, sobre `ventanasDeCosecha`). **Desde el 20/11 el reloj es
  ponderado**: cada pérdida pesa los días de bancal que alcanzó a usar
  (desde que llegó al campo hasta «Se perdió», sobre el `ciclo` previsto).
  Lo que no llegó al bancal pesa cero; una cosecha completa pesa entera
  aunque termine antes (si no, el Hakusai daba 229 %). El porcentaje sin
  ponderar sigue como `pctPlan`, en el detalle. Cada cierre tiene su etapa:
  siembra, campo (antes de cosechar) o cosecha.
- **Siembras logradas** (sexto reloj, 20/11, `siembrasLogradas`): de las
  generaciones sembradas, cuántas llegaron al campo. Fallida = cierre sin
  llegar al campo o con «No germinó». Lo que sigue en bandeja no cuenta.
  Las resiembras se listan aparte. Mide el manejo de siembras, separado del
  rinde de los bancales.
- **Siembra fallida** (23/12, v143, `registrosDeFallo` en cierres.js): el botón
  «Falló» borra la siembra (copia en Cambios) y deja una fila en Cierres con el
  motivo «Siembra fallida: …» y la generación en NEGATIVO (la G1 es -1). Cuenta
  en Siembras logradas (`siembrasFallidas`) y en nada más: `cierresVigentes` las
  aparta. No hizo falta tocar el servicio. **No borrar siembras que salieron mal
  sin marcarlas**: el 23/12 se borraron cinco y el reloj daba 100 %.
- **«Se perdió»** (20/11, columna 12 de Cierres, `cfg.cierre_perdida`): el día
  en que se dio por perdida, que suele ser antes del cierre (el bancal se
  limpia después). Optativa; vacía = la Fecha.
- **La cosecha puede decir de qué generación es** (columna «Generación» de
  Cosechas, optativa). La app la pone sola únicamente cuando ese cultivo
  tiene una sola generación abierta en el campo (`generacionEnCosecha`); si
  no, queda sin asignar y la app la reparte (`repartirCosechas`).
- **Lo que cambia al terminar**: sale de «Para trasplantar», su etapa sin
  hacer deja de contar en el Ritmo, `tramosDe` la corta en la fecha de cierre
  (libera el bancal en el mapa y en Stock por semana; lo previsto queda en
  `sinCierre`) y **se espera todo de ella desde ese día** (`esperadoAl`): así
  la pérdida se ve en «Cosecha a hoy» en vez de borrarse.
- Los cierres llegan con `?seguimiento=1`. La app suma encima los de su cola
  y los enviados hace menos de diez minutos (`cierresVigentes`); después
  manda la planilla.
- Todo aparece solo si el servicio lo guarda (`cfg.cierres`).
- **La lista se elige por lugar, no por número** (17/12, v116, pedido de
  Martín: «no recuerdo qué generación hay en cada bancal»). Un desplegable
  por sector y cada renglón empieza por el bancal: «Bancal 4 · Lechuga G7»
  (`abiertasPorLugar`, con `lugaresDe`: lo plantado si fue al campo). Una
  generación partida en dos sectores aparece en los dos y se cierra entera.
  Al final, «Sin lugar en el mapa» y «En bandeja» (con el lugar del plan).
- **El catálogo no se toca hasta el verano** (decidido el 12/11): los días de
  trasplante a cosecha del Hakusai (105) y del Mix de hojas (52) son mucho
  más de lo que tardaron en Tica. Se sigue registrando y se ajusta con los
  datos de primavera.

## El lugar: planificado y plantado (13/11)

**El mapa es el plan**: dónde y cuándo va cada generación, y qué sigue en cada
bancal cuando se libera. Después se ejecuta, y lo que cambie se rectifica
(pedido de Martín, 12/11). Por eso el lugar tiene dos versiones, igual que
las fechas:

- **Planificado**: sector y bancales de «Plan generaciones». Se arrastra en
  el mapa mientras la generación no fue al campo.
- **Plantado**: lo que dicen los registros —Trasplantes y, en siembra
  directa, Siembras—. Lo arma el servicio sobre las hojas enteras y viaja en
  cada generación como `lugar_real` (`cfg.lugar_real`). Es un hecho: en el
  mapa va lleno. **Desde el 20/11 (v98) se arrastra**: moverlo no reescribe
  el trasplante, deja *verificado* el lugar nuevo. Su ✕ (o «No está
  plantada ahí») quita la verificación si la tenía, y si sale de un
  registro busca ese trasplante o siembra directa en la ficha del cultivo y
  ofrece borrarlo (`quitarPlantada`): así se arregla un trasplante cargado
  por error (la Albahaca G1 figuraba en Verano A 11 por uno del 18/11).
- Si se plantó en otro lado que el planificado, lo planificado queda en el
  mapa **en contorno punteado**, para comparar. No se borra.
- **Lo verificado en el campo le gana a los registros** (13/11, v93). En
  Tica, después de partir los sectores, de 24 generaciones con registro y
  lugar en el mapa coincidían 4: los bancales se habían contado mal al
  cargar, cada vez de una forma distinta, y ninguna fórmula lo arreglaba.
  Por eso el lugar plantado se guarda **en la generación**, con la fecha en
  que alguien lo vio: tres columnas después de las que escribe
  `guardarGeneracion` («Sector plantado», «Bancales plantados», «Lugar
  verificado»; `LUGAR_VERIFICADO` y `verificarLugar` en `Code.gs`, tipo de
  registro `lugar_verificado`, que toca solo esas tres celdas). Si están,
  `lugar_real` sale de ahí y viaja `lugar_verificado` con la fecha; si no,
  sale de los registros y el mapa lo dibuja **rayado**, «sin verificar».
  Los registros de Trasplantes no se reescriben: son lo que se anotó ese día.
- Verificar no toca el plan (Sector y Bancales): queda «planificado acá,
  plantado allá». En el mapa: «Está donde dice el plan», «Está en otro lado»
  (se toca el bancal), «Quitar la verificación», y un aviso para confirmar de
  una vez todo lo sembrado que tiene lugar en el mapa. **Es lo mismo que va a
  escribir La Recorrida al confirmar un bancal** (`cfg.lugar_verificado`).
- Una generación partida en partes: lo verificado es de cada parte, con sus
  bancales; lo que sale de los registros es de la generación entera.
- **Qué bancal está ocupado** se calcula con lo plantado si la generación ya
  fue al campo y con lo planificado si no (`lugaresDe`, en `plan-mapa.js`).
  Lo usan los choques del mapa, los bancales libres, el croquis de Plan y
  «qué hay en este bancal» de Stock. `bancalesPlanificados` (lo que completa
  el formulario de trasplante) sigue siendo el plan.
- Lo plantado es de la generación entera (cultivo y número); si está partida
  en partes se le cuenta a la primera.
- **Sector y bancal no vienen elegidos en ningún formulario**
  (`opcionesBancal`): venía puesto el primero de la lista y hay siembras de
  Tica en «Primavera 1» y «Frutillar 1» que casi seguro son ese valor sin
  tocar.
- **Cuando los sectores cambian**, los registros viejos se traducen con
  `tools/corregir_sectores.py` (`corregirLugares` en el servicio): toca solo
  sector y bancal, deja copia en Cambios, y sin `--aplicar` solo simula.

## Plan contra real en el lugar, y el aviso al trasplantar (07/12, v110)

En Tica, Tomás contó los bancales de Verano desde la otra punta (su 1 era el
12) y los trasplantes quedaron anotados en otro bancal que el del plan. El
mapa estaba bien porque Martín verificó cada generación; la hoja no.

- **En el mapa, lo planificado que no fue al campo va tenue** (clase `plan`,
  borde punteado); lleno queda solo lo plantado. Al elegir una generación
  plantada, una línea dice cuándo fue al campo contra el plan, si quedó en
  su lugar y cuándo libera el bancal (`comparacionDeLaElegida`,
  `fechasContraPlan`).
- **El contorno punteado se esconde, no se borra** (21/12, v129): «Ocultar» al
  lado de la leyenda del mapa, por teléfono (`monagric_sin_fantasmas`). Vaciar
  sector y bancal de la generación también lo saca, pero la deja afuera del
  reloj «Lugar del plan».
- **Reloj «Lugar del plan»** (séptimo, `lugarDelPlan` / `lugarContraPlan`):
  de lo plantado con lugar en el plan, cuánto quedó en los bancales
  planificados. Plantar en menos bancales de los planificados sigue siendo su
  lugar. Las partes de una generación se juntan. Aparece con `cfg.lugar_real`.
- **El formulario de trasplante tiene un croquis del sector**: se tocan los
  bancales, con los del plan marcados y los ocupados ese día rayados. Si lo
  elegido no es del plan, avisa (`avisosDeLugar`): «no es del plan», «¿contaste
  desde la otra punta?» (n + 1 − b cae en el plan) u «ocupado por…». Al
  guardar pregunta; no prohíbe.
- **Corregir la hoja contra lo verificado**: `tools/corregir_bancales.py`
  (`corregirSegunLoVerificado` en Code.gs). Propone solo lo que tiene una
  respuesta (espejo, o un único bancal verificado libre); lo demás, a mano.
  `--solo-espejo` deja solo lo contado al revés.

## De qué bancal sale una cosecha (15/11, v97)

- Cada renglón de Cosechas (lista y pizarra) pregunta **de qué bancal**
  salió, entre los lugares donde ese cultivo está hoy en el campo
  (`lugaresDeCosecha`, en `cierres.js`: lo plantado con `lugaresDe`, y las
  generaciones terminadas no cuentan). Uno solo viene elegido; «no sé» se
  puede siempre. Columnas **Sector** y **Bancales** al final de Cosechas
  (texto: «4, 5» sin formato se vuelve fecha; `columnasTexto` en `HOJAS`).
- Si en el lugar hay una sola generación, la cosecha queda a su nombre. Si
  hay dos (Mix G1 y G2 en Primavera A 12), queda sin asignar. Sin lugar,
  la regla de antes (`generacionEnCosecha`).
- Todavía **no se calcula el rinde por bancal**: el dato se empezó a guardar
  el 15/11. Es el paso siguiente (ver `PENDIENTES.md`).
- Aparece solo si el servicio lo guarda (`cfg.cosecha_lugar`).

## Cosecha en atados o unidades, y foto de la pizarra (20/11, v101)

- Cada renglón de Cosechas (lista y pizarra) se carga en **kg, atados o
  unidades**; en atados o unidades se escribe el peso de cada uno en gramos
  y la app calcula los kilos. **Kg sigue siendo siempre el total**: todo lo
  que suma kilos (tablero, rinde, cierres, Economía) lee esa columna y no
  cambió. Cómo se contó va en tres columnas al final: **Formato**,
  **Cantidad**, **Peso unidad kg** (vacías = en kg). `cfg.cosecha_formato`.
  Contra un servicio sin esas columnas se guardan igual los kilos.
- Cada cultivo recuerda en el teléfono el último formato y peso
  (`monagric_pesos_cosecha`), y vienen puestos la vez siguiente.
- **Foto de la pizarra, EN PRUEBA** (`js/pizarra-foto.js`): se lee con
  Tesseract.js en el teléfono, como los tickets de Hogar. Tesseract es para
  letra impresa: con letra a mano puede leer poco. Lo leído nunca se guarda
  solo: «Pasar a la pizarra» llena los casilleros (marcados) y la persona
  revisa y guarda. La foto queda **solo en ese teléfono** (IndexedDB
  `monagric-fotos`), para mirarla mientras se carga; la primera foto de una
  semana nueva (lunes a domingo) borra las anteriores.
- Formato de la pizarra en el campo: una fila por cultivo, **cultivo ·
  atados · peso del atado · kg**; se llena atados y peso, o kg.
- Si Tesseract no alcanza con la letra a mano, las alternativas son Google
  Cloud Vision (gratis hasta 1.000 fotos por mes, pide proyecto con
  tarjeta) o Claude (lee mejor y entiende las columnas, unos centavos por
  foto). Las dos van por el servidor, con la clave en las propiedades.

## El mapa y los sectores que cambian (13/11)

- **Una generación está ubicada solo si su lugar existe** (`estaUbicada`, en
  `plan-mapa.js`): el sector está en la configuración y tiene esos bancales.
  Tica partió «Primavera» (27) en «Primavera A» y «B» (12 cada uno) y 23
  generaciones quedaron apuntando a un sector que ya no estaba: el mapa no
  las dibujaba y la lista no las ofrecía. Ahora cuentan como sin ubicar, y
  la lista dice dónde estaban (`ubicacionPerdida`). El dato viejo no se
  borra de la planilla: se pisa al ubicarla de nuevo.
- **La lista del mapa muestra todas las generaciones**: primero las que
  faltan y, más claras, las ya ubicadas, con ✎ (elegirla para moverla) y ✕
  (sacarla del mapa).
- Renombrar o partir un sector no corrige lo ya registrado: los trasplantes
  y el stock cargados antes siguen diciendo el sector viejo.

## Las heladas de la chacra (21/12, v122)

Idea de la configuración de Heirloom (análisis en
`AMA\documentos\heirloom-configuracion-y-cultivos-2026-12-20.md`). Todo en
`js/clima.js`.

- **Cuatro fechas por chacra**, en Configuración → Heladas: la última de
  primavera (fuerte y ligera) y la primera de otoño (ligera y fuerte).
  Ligera = 0 °C o menos; fuerte = unos −2 °C. Valen el día y el mes: se
  repiten cada año. Van en la hoja Config, **sección `clima`**
  (`CLAVES_CLIMA` en Code.gs, lista fija: también `latitud` y `longitud`,
  que la app todavía no usa, para no pedir otra Nueva versión el día del
  pronóstico). El botón «Poner las de referencia de la Comarca» llena
  **01/11 fuerte, 24/11 ligera, 23/03 ligera, 25/04 fuerte** (desde v125);
  **no se guardan solas**: cada chacra las ajusta. Las ligeras son las
  medias de la **estación El Bolsón Aero, 1980-2012** (sitio de heladas de
  la FAUBA, heladas.agro.uba.ar): uno de cada cinco años la última viene
  después del 9/12 y la primera antes del 22/02. Las fuertes son una
  estimación: 30 años de ERA5-Land para El Hoyo, unos 4 °C más fríos.
- **La grilla está unos 4 °C más templada que el valle** (calibrado el 21/12
  contra esa estación). Sin corregir daba la última helada a fines de
  septiembre: es el error de la sugerencia de Heirloom.
- **Dónde crece, por sector** (Valor 6 de la fila del sector): Campo,
  Invernadero, Macrotúnel o Túnel bajo. Lo que no es Campo está bajo cubierta
  y no avisa por helada (`bajoCubierta`).
- **La franja de heladas** arriba del Plan estratégico (`periodosDeHelada`):
  fuerte más oscura, ligera más clara.
- **El aviso** (`avisoDeHelada`): un cultivo **sensible** que va al bancal (o
  se siembra directo) dentro del período de helada ligera, o que empezaría a
  cosecharse cuando ya volvió a helar. Solo lo que todavía no fue al campo.
  En el gráfico es un ❄ junto al nombre; en Plan → Cultivos, un recuadro
  debajo de la cuenta de la serie, por generación. Avisa, no prohíbe. El día
  de la última helada ya cuenta como libre.
- **Cuánto aguanta cada cultivo** está en `fichas.json`, campo `helada`:
  sensible / tolera / resiste. Lo propuso Claude con el calendario del INTA:
  **Martín lo revisa**. Solo «sensible» avisa. La ficha lo muestra.
- Todo aparece solo si el servicio lo guarda (`cfg.guarda_clima`). Sin
  fechas cargadas no hay franja ni aviso.

## Plan → Cultivos: el formulario de la serie (21/12, v123)

También del análisis de Heirloom. Todo en `prepararGeneraciones`
(`plan-cultivos.js`), sin cambios en el servicio.

- **Una sola cuenta de la serie** (`serie()`): para cada generación, siembra,
  bancal, inicio y fin de cosecha. De ahí salen el recuadro, el aviso de
  helada, la vista previa y lo que se guarda: no pueden decir cosas distintas.
- **«¿Qué fecha sabés?»**: cuándo sembrar (como siempre) o **desde cuándo
  quiero cosechar**. Desde la cosecha se calcula hacia atrás, generación por
  generación, con los días de bandeja de las que ya hay de ese cultivo o, si
  no hay, los del catálogo para la estación (dos pasadas: la estación depende
  de la siembra). Sin los días en el catálogo no deja: pide la siembra. Lo
  que se guarda es lo mismo de siempre (fecha de almácigo y a campo).
- **Bandejas en el recuadro**: bandeja de 72 o 128 (viene la de 72 si la
  distancia es de 40 cm o más) y un margen por las que fallan (20 % por
  defecto). Una planta por alvéolo. También **kg por planta**. Esto no se
  guarda: es para la cuenta.
- **«¿Está bien?»** (`fueraDeRango`): si el rinde o las plantas por m² son más
  del doble o menos de la mitad de lo del catálogo, avisa. No prohíbe.
- **Los cultivos de la chacra como botones** arriba del buscador
  (`chipsCultivosDeLaChacra`): los del plan de la temporada, los que más
  generaciones tienen primero, hasta 16. El buscador queda para el resto.
- **La vista previa** (`vistaPreviaSerie`): una barra por generación
  (almácigo, bancal, cosecha) sobre la franja de heladas, y en gris las que ya
  hay de ese cultivo.

## Catálogo, semillas, deshacer y pronóstico (21/12, v124)

La tanda 3 del análisis de Heirloom. Sin cambios en el servicio.

- **Plan → Catálogo** (`js/plan-catalogo.js`): los cultivos del catálogo en
  tarjetas, con buscador y filtros (en el plan, familia, cómo se siembra,
  helada, exigencia). Cada uno: «Ficha» y «Planificar», que abre Plan →
  Cultivos con ese cultivo elegido (`cultivoParaPlanificar`). La ficha tiene
  también «Planificar este cultivo». Filtrar cambia solo la grilla.
- **Semillas para lo que falta sembrar** (Plan → Resumen,
  `semillasDeLaTemporada`): por cultivo, de las generaciones sin sembrar,
  plantas (marco de la chacra o del catálogo), semillas con 20 % de más en
  almácigo y 50 % en directa, y gramos con **`semillas_g` de `fichas.json`**,
  aproximadas: **Martín las revisa** con los sobres. Ajo, ajo de verdeo y
  frutilla no tienen (se plantan de diente o de plantín).
- **Sacar una generación se deshace** (`sacarDelPlanConDeshacer`): desaparece
  al instante y el pedido al servicio sale a los 5 segundos; «Deshacer» no
  manda nada. Si la app se cierra o pasa al fondo antes, se manda en ese
  momento. Vale en la lista de Cultivos y en el panel del gráfico.
- **El pronóstico de la semana en Inicio** (`tarjetaPronostico`, clima.js):
  la ubicación de la chacra va en Configuración → Heladas (latitud y
  longitud, dos decimales; «Usar la ubicación de este teléfono»), en la
  sección `clima` de Config, que ya la guardaba. **Lo pide el teléfono a
  Open-Meteo** (gratis, sin clave, permite pedidos desde el navegador), no el
  servidor: así no hizo falta otra Nueva versión. Se guarda en
  `monagric_pronostico` y se pide de nuevo cada 3 horas (si falla, espera
  10 minutos: no hace lazo).
- **El aviso cruza el pronóstico con lo plantado** (`heladasDelPronostico`):
  lo que está en el bancal ese día (`tramosDe`) en un sector a campo. Los
  umbrales van corridos por `DIFERENCIA_VALLE` (4 °C, v125): **4 °C o menos
  en el pronóstico es helada ligera en el valle** (avisa por lo sensible) y
  **2 °C o menos, fuerte** (también lo que tolera las ligeras). El aviso
  muestra el pronóstico y la temperatura estimada en el valle.
- **Lluvia y cielo** (v126): cada día trae un dibujito del tiempo
  (`tiempoDelDia`, por el código WMO de Open-Meteo: sol, nubes, llovizna,
  lluvia, chaparrones, nieve 🌨️, tormenta; nunca ❄, que es la helada), los
  mm y la probabilidad de lluvia, y abajo el total de la semana. Lo guardado
  lleva `v` (`PRONOSTICO_VERSION`): si cambia lo que se pide, se pide de
  nuevo.

## El mapa: barra de herramientas e indicadores (18/12, v118)

Ideas tomadas de Heirloom, pedidas por Martín.

- **Una columna de botones** entre el mapa y el panel (`panelMapa`):
  **Asignar** (la lista por cultivo de siempre), **Sin ubicar** (todas las que
  faltan, juntas y por fecha, con el número en el botón), **Indicadores** e
  **Imprimir**. «Información de la parcela» de Heirloom se dejó afuera a
  propósito.
- **Asignar va en orden alfabético** (18/12, v119): antes iban primero los
  cultivos con algo sin ubicar y no se entendía el orden.
- **En la lista, lo ya ubicado o plantado va tenue** (opacidad y rayita gris);
  lo que falta, fuerte y con la rayita del color del cultivo.
- **Indicadores** (`indicadoresDelMapa`): cada bancal en orden de fechas, cada
  cultivo contra el que viene después ahí (arranca cuando el otro termina,
  con 14 días de margen: dos que conviven no son una sucesión). **Rotación**:
  misma familia botánica («Varias» no cuenta). **Fertilidad**: dos «muy
  exigentes» seguidos. Puntaje = generaciones con lugar que no llegan a un
  bancal con problema. Tocar un caso elige la generación y corre el mapa
  hasta ahí. Solo esta temporada: la anterior no está en el teléfono.
- **La familia y la exigencia viven en `fichas.json`** (`familia`,
  `exigencia`: alta / media / baja / mejora). La exigencia es una
  clasificación general que propuso Claude: **Martín tiene que revisarla**
  (el panel la muestra entera, en «Cómo se clasificó cada cultivo»).
- **Plegar el panel y pantalla completa** (18/12, v120): la flechita de arriba
  de la barra pliega el panel (`panelMapaOculto`); tocar una herramienta lo
  vuelve a abrir. «Pantalla completa» (`mapaCompleto`) hace que la tarjeta
  tape la ventana con CSS (sobrevive a cada redibujo) y además pide la
  pantalla completa del navegador; Esc o cambiar de sección la apaga.
- **Imprimir** (`imprimirMapa`) achica el lienzo para que entre todo el campo
  en una A4 apaisada; la hoja apaisada se pone solo mientras se imprime.

**Medios bancales (23/12, v141).** Una tanda con `camas` menor que 1 se dibuja a
media columna (`mitadesDe`), al lado de la que comparte el bancal. Dos medios no
chocan (`chocanCon`); tres a la vez, o un medio con uno entero, sí. Con quién
comparte, entren o no: `coincidenCon`. La mitad es solo dibujo: no dice de qué
lado se plantó. Desde la v142, una tanda ENTERA que comparte con un medio (la
albahaca al pie del tomate) se angosta solo en ese bancal (`tramosParaDibujar`);
dos enteras juntas siguen encimadas, que es la señal de error. Y si una
generación partida se trasplanta, cada parte toma el bancal que tenía en el
plan (`plantadasDe`), sin esperar a que se verifique en el campo.

**Al armar un plan desde afuera de la app**: los bancales se asignan con las
fechas de `ocupacionDe` (lo que dibuja el mapa), no con estimaciones propias, y
la fecha a campo de lo ya sembrado no se toca (22/12: se hicieron las dos cosas
mal y Primavera quedó con los cuadros encimados).

**En el teléfono (22/12, v135, `mapa-telefono.js`)** el mapa es otro dibujo,
solo para mirar: sectores uno debajo del otro, sin zoom ni desplazamiento de
costado. Un sector que no entra se parte en franjas de bancales
(`franjasDeSector`, mínimo 20 px por bancal). Usa las mismas cuentas que el
grande (`lugaresDe`, `ocupacionDe`, `comparacionDeLaElegida`); no dibuja los
contornos de lo que se plantó en otro lado: lo dice el detalle al tocar.
No se edita, a pedido de Martín («por el momento»).

## Plan → Fertilidad (30/12, v146)

Todo en `js/plan-fertilidad.js`. Dosis en **gramos por metro lineal** de bancal.

- **El N se dosifica; P y K se comparan.** N que hace falta = rinde × extracción ×
  (1 + margen) − suelo; lo cubre la parte del N que cada producto libera en el
  ciclo. De P y K se compara el total aplicado con lo que se lleva la cosecha.
- Los productos los carga cada chacra; la etiqueta puede decir P y K como óxido
  o como elemento (`oxido`) y se pasan a óxido para comparar.
- **La extracción de tabla tiene fuente o no está** (`EXTRACCION`). Sin tabla
  propia usa la de uno parecido y lo dice; sin nada, no calcula. Es lo que sale
  en la cosecha: en brócoli, tomate y otros (`PLANTA_GRANDE`) la planta toma
  mucho más N, y la pantalla avisa que la dosis puede quedar corta.
- Las próximas generaciones usan `haciaAdelante`, igual que «¿Qué se viene?».
- **Se guarda solo en el dispositivo** hasta que `Code.gs` la reciba.

## Stock: una foto, no una cuenta (23/10)

- Cada registro dice "esto había acá, este día". **Lo vigente de un lugar es
  su último registro, nunca la suma** (la app vieja sumaba y contaba dos veces
  lo relevado el lunes y el jueves). Lugar = tipo + sector y bancal (en
  campo) o lugar (cámara…) + cultivo + variedad. Cantidad 0 = agotado.
- **Lo vigente lo calcula el servicio** sobre la hoja entera (`stockDe`,
  `?stock=1&fecha=&desde=`), no el teléfono con sus últimas 15 filas. La app
  le suma encima solo lo que cargó y el servicio todavía no tenía al pedirlo
  (`stockAl`): sumar lo ya enviado resucitaba lo que otro marcó agotado.
- **En el campo, el último día de relevamiento es la foto de todo el campo**
  (22/11, pedido de Martín): lo que no se anotó ese día no está; lo cosechado
  va en Cosechas. Cuenta como relevamiento el último día con algo anotado: un
  «Agotado» suelto apaga su bancal y nada más (marcar dos agotados el 22/11
  borró de la vista todo el 21/11). **Terminar una generación apaga su stock**
  en sus bancales hasta el cierre (`fotoDelCampo` y `apagadoPorCierres` en
  stock.js, `stockApagadoPorCierres_` en Code.gs). Reemplaza a la foto por
  cultivo del 14/11. **Desde el 05/12 vale para todos los tipos**, cada uno
  con su último día: plantines, elaborados, fruta, cosechado y otros.
- **Verduras futuro** (05/12): lo del campo listo más de 7 días después del
  relevamiento del campo va en su propia categoría. Plantines y elaborados se
  muestran en «u.». Se comparte como texto, imagen (PNG, `imagenStock`) o
  planilla, por el menú del teléfono.
- Los días a cosecha se guardan también como fecha («Disponible desde»):
  "7 días" cargado hace dos semanas ya es "listo".
- El servicio avisa `cfg.stock`; sin eso la pestaña no se muestra.
- **Tipos** (10/11): En campo, Cosechado, Elaborado, Fruta, Plantines, Otro.
  Los plantines se guardan como «Plantín de X»: Economía junta el stock por
  nombre sin mirar el tipo y se sumaban a los kilos de la verdura. Elaborado,
  Fruta y Otro ofrecen los productos de la chacra (`cfg.productos`, de la
  planilla en `PRODUCTOS_PLANILLAS`, guardados en `monagric_productos`),
  **nunca con precios**.
- **Por semana** (24/10): semanas de lunes a domingo. Una barra relevada
  dura los «días en cosecha» del catálogo con la cantidad anotada, que **no
  se reparte** entre semanas: la lista muestra kilos solo la semana en que
  algo entra. Las barras punteadas del plan son generaciones en cosecha sin
  relevar (un registro del cultivo en sus bancales posterior a su ida al
  campo, agotado incluido, las tapa). Relevado y plan nunca se suman.
- **«Hoy»** (22/11, la vista que abre): la foto por categoría (Verduras en
  el campo, cosechadas, Fruta, Plantines, Elaborados, Otros;
  `CATEGORIAS_STOCK` y `resumenStock`). Verdura y fruta, un renglón por
  cultivo **y variedad** (13/12, v111: seis lechugas en un renglón no
  entraban en la imagen) con el total en kg y la presentación; plantines y elaborados, por
  producto y variedad, **contados, sin kilos**. Lo relevado antes del último
  día de relevamiento se marca en rojo para revisarlo. Las observaciones van
  a la vista. **Apuro** (22/11, columna al final, `cfg.stock_apuro`):
  Urgente / Normal / Sin apuro; vacío es Normal, y si un bancal es urgente
  el cultivo es urgente. Lo listo va primero, y ahí lo urgente arriba.
  **El mensaje de WhatsApp, la planilla y
  el texto salen de la misma función**: no pueden decir cosas distintas.
- El formato viene puesto según el tipo (`formatoDeTipo`: plantines en
  unidad, elaborados en frasco) y se recuerda al guardar: venía siempre «kg»
  y en Tica quedaron 135 plantines guardados como kilos (21/11).
- **Cargar en masa** (17/12, v114, `js/stock-masa.js`): segunda pestaña de
  la tarjeta de carga. Arriba se elige **dónde** se releva: Campo (con su
  sector; un renglón por cultivo **y bancal**, decidido por Martín) o un
  lugar (Cámara, Depósito…; entra todo, y el tipo sale del producto con
  `tipoParaMasa`: «Plantín de…», la categoría de la hoja productos, o
  Cosechado). Cada renglón: cantidad, en qué se cuenta y kg c/u; en «kg» la
  cantidad ya es el total. Los días y quién relevó valen para todos.
  «Traer lo plantado en este sector» / «Traer lo último relevado acá» llena
  renglones; los que quedan sin cantidad no se guardan. Guarda lo mismo
  que el formulario de a uno (un registro de stock por renglón, con
  `calcularStock`), todo junto con `guardarRegistros`. Sin cambios en el
  servicio.
- **Cada tipo pregunta lo suyo** (20/12, v121, sugerencias de Martín): las
  cajas del formulario de a uno dicen para qué tipos van (`data-tipos`).
  **Plantines**: plantín, variedad, **tamaño** (Chico / Mediano / Grande),
  cuántos (siempre por unidad) y en cuántos días está listo; sin kilos ni
  peso, y el lugar es «Plantinera» sin preguntarlo. **Elaborados**: producto,
  **marca** (viene puesta la más usada, `marcaMasUsada`), la presentación (sale
  de la hoja de productos y de ahí el peso), cuántos frascos; sin «dónde
  está» (lugar vacío) ni días. Martín no quiso lote ni vencimiento.
  Marca y Tamaño son columnas al final de Stock (`cfg.stock_detalle`) y
  **parte de la clave**: otra marca u otro tamaño es otro renglón
  (`claveStock` / `claveDeStock_`). En la lista van junto a la variedad
  (`detalleStock`).
- **Recuerda cómo se anotó cada producto** (26/12, v144, `presentacionRecordada`):
  al elegirlo vienen puestos el formato y el peso de la última vez, de a uno y
  en masa. Sale de los registros de la chacra, no de una lista guardada en el
  teléfono: vale para todo el equipo. Manda sobre la hoja de productos; lo que
  la persona escribió no se toca.
- **La tarjeta de carga** (20/12): «De a uno / En masa» es un desplegable chico
  en el título, y la explicación va detrás del botón «i» (`infoStockAbierta`).
  En masa, si la tarjeta tiene 420 px o más, cada renglón va en una línea
  (container query); en el teléfono, dos líneas más bajas.
- **«Terminar una generación» está también en Stock** (20/12), la misma
  tarjeta que en Cosechas: al relevar el campo es cuando se ve que un bancal
  se terminó.
- **Qué es cada producto** (22/12, v137, `queEsElProducto`): lo dice `tipo`, que
  el servicio saca de la hoja `categorias` del libro de productos (la define
  AMA Economía en Ajustes). Sin tipo, el nombre de la categoría. No comparar
  con el nombre: cada chacra las llama como quiere.
- Comercialización lo pide por endpoint (31/10): `?stockcomercial=1` con la
  clave de la proyección, servidor a servidor, para la pestaña Semana de AMA
  Economía. Solo lo vigente, sin quién relevó. Nunca copias de la planilla.

## Multi-chacra: lo que no hay que romper

Cinco de las seis chacras no tienen nada que ver con la economía de Bioma.

- **Sumar una chacra es un comando** (21/12, v128): `python tools/alta_chacra.py
  "La Vega" Juan` (el código, `vega`, lo arma del nombre; también se puede
  dar adelante. Rechaza «codigo» y las palabras de ejemplo: el Chucao salió
  con código «codigo» el 21/12. `altaDeChacra` en Code.gs, con la clave de admin;
  `--probar` no crea nada). Crea la planilla, la anota en la propiedad
  `CHACRAS`, suma la fila en la hoja **Chacras** de Accesos (código y nombre:
  de ahí sale el nombre que ve la app), pone al administrador en Equipo y deja
  su invitación. Ni Nueva versión ni publicar la app.
- **La app no tiene la lista de chacras.** `CHACRAS` en `base.js` quedó como
  respaldo de las seis viejas; lo que dice el servicio (canje y
  `cfg.chacra_datos`) se guarda en `monagric_chacras` y gana
  (`chacrasConocidas`, `chacraPorCodigo`). Una chacra nueva no se agrega ahí.
- **Un código de chacra desconocido se rechaza** (`planillaDe` tira error;
  solo `tica`, la planilla donde vive el script, no necesita estar en
  `CHACRAS`). Antes caía en la planilla de Tica sin avisar, y
  `sembrar_config.py` con un error de tipeo pisaba la Config de Tica. El
  canje también rechaza invitaciones de una chacra sin alta.
- **Los ids de las planillas viven en las propiedades del script**
  (`IDS_EN_PROPIEDADES`), no en `Code.gs`: el repositorio es público. `?ping`
  devuelve `faltan` con los que no están cargados. Siguen en el historial de
  git anterior al 21/12.
- Las direcciones de los endpoints viven en propiedades **con el código de
  chacra adelante**: `CUENTAS_URLS`, `ECONOMIA_URLS`. Si una chacra no figura,
  el servicio le responde que no tiene cuentas y **la pestaña ni se le
  muestra**. No es que se oculte en pantalla: no le llegan los datos.
- `CHACRA_CON_HORAS_APARTE` = `tica`: es la única que manda sus horas a la
  planilla de Bioma en vez de a la suya. Las demás usan su hoja `Horas`.
  **Desde el 30/09 esas horas entran por `Code.gs`** (con credencial, columna
  "Cargado por"), no por el script de la planilla de horas, que no pedía
  nada y cuyo Web App se archivó ese día. La app ya no tiene su dirección.

## La cola es de cada chacra (17/12, v113)

- **Cada registro de la cola lleva `chacra`** y solo viaja a esa chacra.
  Antes `sincronizar()` mandaba la cola entera a la activa: cargar sin señal
  y cambiar de chacra escribía en la planilla equivocada, sin aviso.
- En memoria hay dos listas: `pendientes` / `enviados` (solo la chacra
  activa: lo que ve y envía toda la app) y `colaDeOtras` /
  `enviadosDeOtras`. En el teléfono van juntas en `monagric_pendientes`.
  **Escribir la cola siempre con `guardarCola()`**: `escribir(LS.pendientes,
  pendientes)` borraría lo de las otras chacras.
- **Cambiar de chacra siempre con `cambiarChacra()`**, después de
  `confirmarCambioDeChacra()` (avisa si quedan registros sin enviar).
- Lo que estaba en la cola sin chacra se le asigna, una vez al arrancar, a
  la activa. La barra avisa «N de otra chacra esperan».

## Lo que no se envió se avisa y se reintenta (22/12, v130)

Avisaron que habían cargado siembras que no estaban en la planilla. «Registro
guardado ✓» sale al guardar en el teléfono, antes de enviar; si el envío
fallaba, solo quedaba «1 por enviar» en letra chica, y no se reintentaba hasta
abrir la app de nuevo, guardar otra cosa o recuperar una señal cortada.

- **Franja roja debajo de la barra** (`avisarSinEnviar`, `colaTrabada`): si el
  envío falló, si no hay señal, si falta activar el teléfono o si algo lleva
  más de 45 segundos en la cola. Con «Enviar ahora».
- **Se reintenta solo** (`reintentarEnvio`) al volver a la app y cada minuto
  mientras está a la vista. Mandar dos veces no duplica: el servicio reconoce
  el id.
- El servicio no puede saber qué quedó en un teléfono. En Dispositivos, «Última
  actividad» es el último envío, no la última vez que se abrió la app.

## La temporada en el teléfono (17/12, v115)

- `js/copia.js` guarda en **IndexedDB** (`monagric-copia`, nunca en
  localStorage) la temporada entera de Siembras, Trasplantes, Cosechas,
  Cierres, Stock y Horas, por chacra. Pide `?versiones=1` en cada
  sincronización y baja (`?temporada=<hoja>`) solo la hoja cuyo número
  cambió; además, cada hoja una vez por día (lo editado a mano en la
  planilla no mueve el número). Aparece con `cfg.copia_local`.
- **La planilla siempre gana**: lo que llega reemplaza la hoja entera de la
  copia. Lo cargado acá y no enviado sigue en la cola, aparte.
- **Para leer filas de una hoja, `filasDe(tipo)`**, nunca
  `leer(LS.ultimos)`: da la temporada si hay copia y, si no, las últimas 15
  (lo de antes). Lo nuevo más arriba, igual que antes.
- Corregir o borrar toca la copia al instante (`tocarCopia`, desde
  `tocarUltimos`).
- Al entrar a una sección se consulta si cambió algo (`revisarCopia`, como
  mucho una vez por minuto). `revisada` dice si se pudo desde que se abrió la app.

## Buscar registros por fecha (22/12, v131)

Pedido de Martín: saber qué se cosechó, sembró o trasplantó entre dos fechas
sin abrir la planilla. Todo en `js/busqueda.js`, sin cambios en el servicio.

- En Siembras, Trasplantes, Cosechas, Horas y Stock, la tarjeta «Buscar y
  últimos movimientos»: Desde / Hasta (**una sola fecha es ese día**), atajos
  (hoy, esta semana, este mes) y texto (todas las palabras, sin tildes),
  combinados. Arriba de cada sección, un botón que baja hasta ahí.
- **El resumen suma todo lo encontrado**, no los 40 que se muestran: kilos por
  cultivo, plantines por cultivo, horas por persona. **Stock no se suma**: cada
  registro es una foto. Un id repetido cuenta una vez (en Horas no: el id de
  Tica es la hora de carga).
- Incluye lo que está en la cola de este teléfono, marcado «Por enviar».
- **Un resultado que puede estar incompleto lo dice** (`avisosDeBusqueda`): sin
  la temporada bajada, sin señal, fuera de la temporada, fechas que no se
  entienden. Una razón nueva por la que falte algo va ahí.
- Los campos van **fuera** de la parte «historial»: al llegar datos cambian los
  resultados y no se borra lo que se busca.
- **Tareas no lo tiene**: el servicio solo manda las hechas en los últimos 10
  días (`listaDeTareas`). Para sumarla hay que cambiar `Code.gs`.
- Lo cargado a mano en la planilla sin Id (o sin marca temporal, en las horas de
  Bioma) no baja al teléfono y la búsqueda no lo ve.

## La configuración, entera o por partes (30/09)

`guardarConfig` reescribe la hoja Config entera con la copia del teléfono:
queda para la pantalla Configuración, que es deliberada. Lo que se toca a
cada rato —el plan de un cultivo (se rehace con cada generación) y la
posición de un sector en el mapa— va por `guardarPartesDeConfig`, que manda
`config_plan` / `config_sector` y el servicio cambia esa fila sola. Así dos
teléfonos no se pisan. **Algo nuevo que se edite seguido en la configuración
va por partes**, no por `guardarConfig`.
- Al agregar una función que toque plata o economía, preguntarse siempre si
  vale para una chacra o para todas.

## Nombres y columnas: una sola regla (01/10)

- **¿Es el mismo cultivo?** Sin tildes, sin mayúsculas, sin "s" final:
  `claveArea` en la app, `claveCultivo` en `Code.gs`, `clave()` en las
  herramientas. Las tres tienen que dar lo mismo. `claveNombre` (servidor) es
  para **personas** y no saca la "s".
- **Las hojas se leen y escriben por posición** según `HOJAS` en `Code.gs`.
  La app lee las filas por nombre (`DE_LA_HOJA` en `registros.js`). Al cambiar
  un encabezado, cambiarlo en los dos lados; `python tools/version_servicio.py`
  avisa si no coinciden y si alguna planilla tiene columnas fuera de lugar.
- El plan y los almácigos se recuerdan 5 minutos en el servidor, y los accesos
  2: lo editado a mano en la planilla tarda eso en verse.

## Sectores con bancales de otro largo (03/10)

Cada sector puede tener su propio largo de bancal (Configuración → Sectores;
vacío = el de la chacra). Superficie, plantas, kilos, bandejas y plantines
salen de `largoDe(sector)` / `bancalM2(sector)` en catalogo.js, y el plan de
un cultivo suma cada generación con el largo de su sector (`filaDelPlan`). Una
cuenta nueva de m² o de plantas va por ahí, nunca por `CFG.bancal.largo_m`.
El sector y el bancal de una generación se cambian también desde el editor de
Plan → Cultivos, no solo en el mapa (que en el teléfono es solo para mirar).

## Áreas de trabajo

Seis **fijas**, definidas en `AREAS_FIJAS` dentro de `js/catalogo.js`, iguales para
todos los colectivos: Hortícola, Frutícola, Fungis, Comercialización,
Administración y Mantenimiento. Cada una con su lista de actividades.

No se agregan ni se borran a propósito: si cada chacra inventara sus nombres,
las horas no se podrían comparar entre colectivos, que era el punto. Lo propio
de cada espacio —Biofábrica, Plantinera, Sala de lavado en Tica— se suma
aparte y sí se guarda en su planilla.

Antes de agosto de 2026 el área era un campo libre llamado "Proyecto" y la
actividad salía de una lista global sin relación con él, así que hay registros
viejos con combinaciones imposibles. **No son un error del código de hoy**: el
formulario actual no puede producirlas.

## El equipo: un solo lugar (30/11)

- **La hoja «Equipo» de la planilla de accesos es la fuente** de quién
  trabaja en cada chacra: Nombre · Chacra · Rol · Admin · Ve todas las
  cuentas · Tarifa · Activo. Rol es texto libre e informativo; Admin, Ve
  cuentas y Activo se leen como sí si empiezan con S (Activo vacío = sí).
- **Administradores por chacra** (`esAdminDeChacra`, por la credencial del
  teléfono; la propiedad `ADMINS` queda de respaldo). Ven la pantalla Equipo
  en Configuración (`js/equipo.js`): alta, rol y permisos, baja, código.
- Los desplegables de «quién» salen de `CFG.equipo` (nombre y rol de los
  activos, **sin tarifas**). Las tarifas viajan solo por `?equipo=1`, a los
  admins, y la app no las guarda en el teléfono.
- **El nombre de un teléfono sale de la invitación**, no de lo que se escribe
  al activar («Luna pc», «Lucas» por «Luqui»). El nombre no se renombra:
  sigue siendo la llave entre las planillas.
- `puedeVerTodasLasCuentas` mira la casilla de Equipo y, en la transición,
  también `CUENTAS_VEN_TODO`.
- **Lo que cobra cada uno sale de `Config` de la planilla de horas** (bioma-db
  no lee Equipo), y los aumentos van con fecha en «Cambios de tarifa» (si
  no, se recalcula la temporada). Desde el 01/12 la pantalla Equipo escribe
  las dos juntas: el alta inserta debajo de la última fila de la tabla (hay
  fórmulas que leen Config fila por fila) y «Cambiar tarifa» pide desde
  qué día. Nunca escribir solo Config. Una baja no saca a nadie de Config.

## Acceso: cómo sabe quién es cada teléfono

- Cada persona canjea **una vez** un código de invitación y su teléfono guarda
  una credencial. Los códigos los genera el administrador de la chacra desde
  Equipo, o `tools/crear_invitaciones.py` (que solo los imprime: se pegan a
  mano en la hoja Invitaciones).
- **La chacra sale del código** (v128, 21/12): la app ya no la pide de una
  lista. Canje con `porcodigo=1`: el servicio usa la chacra de la fila de
  Invitaciones y devuelve `chacra: {codigo, nombre, horasAparte}`. Viaja igual
  una pista (`chacraDeCodigo`: la única chacra conocida que empieza como el
  código) para un servicio viejo, que la exige. Otra chacra se activa desde
  Ajustes → Este teléfono → «Cargar en otra chacra», con un código de allá:
  la credencial vieja se reemplaza solo si la nueva funcionó.
- El servicio sabe de quién es cada teléfono por la credencial, no por el
  nombre que alguien elige en una lista. **Eso es lo que permite el filtro de
  privacidad de las cuentas**, que el endpoint de Bioma no puede hacer.
- El nombre es hoy la llave que une AMA, la planilla de horas y bioma-db. Ya
  falló una vez (un teléfono quedó como "Lucas" con las horas bajo "Luqui").
  Migrar a identificadores por persona está pendiente.

## Cuentas y economía

El camino tiene tres saltos:

```
AMA  →  planilla de horas  →  bioma-db  →  AMA
(carga)   (recibe)            (calcula)   (muestra)
```

- **bioma-db calcula, AMA muestra.** AMA no guarda ni recalcula saldos: los
  pide y los dibuja. Llevar la cuenta en dos lados daría dos verdades.
- **La consulta la hace el servidor de AMA con `UrlFetchApp`, nunca el
  navegador.** Si el teléfono pidiera la URL directo, cualquiera vería las
  cuentas de todos y el filtro no serviría de nada.
- Los pagos se registran **solo en bioma-mov**. AMA no los toca.
- Contratos: `apps-script/CUENTAS.md` y `apps-script/ECONOMIA.md`, ambos del
  lado de bioma-mov, que es quien sirve los endpoints. **Esos son los
  canónicos.**

### Proyección: el camino inverso

AMA Economía muestra cuánto podría dar la temporada. Acá **AMA sabe y
Economía pregunta**: `?proyeccion=1&chacra=tica&token=…` devuelve el plan de
la configuración (cultivo, m², bancales, rinde, kg). El script de bioma-db lo
pide con `UrlFetchApp` y la app de Economía le pone los precios.

- La clave es `PROYECCION_TOKENS` (una por chacra, en las propiedades) y solo
  abre esa respuesta. La genera `tools/token_proyeccion.py`.
- **Los kilos se calculan acá y viajan hechos**: si Economía rehiciera la
  cuenta, algún día diría otra cosa que la pantalla de Plan.
- Los precios nunca vienen para este lado: quien trabaja en la chacra no ve
  plata por AMA Producción.

## Estado actual

Secciones que andan: Inicio, Horas, Tareas, Siembras, Trasplantes, Cosechas,
Stock (desde el 23/10), Plan/Configuración, Cuentas (solo Tica) y el juego.

Faltan del original: **Sanidad** (aplicaciones y monitoreo) y **Riego**. También **editar y borrar registros**, que es lo que hoy obliga a
compartir las planillas como Lector.

**Lo que sigue está en `PENDIENTES.md`** — leerlo antes de proponer nada.
