# Historial de pendientes (septiembre a diciembre de 2026)

Es el `PENDIENTES.md` tal como estaba al 14/12/2026, guardado entero: tiene
el porqué de muchas decisiones y los pasos de cada instalación. **Lo que
sigue está en `PENDIENTES.md`**; lo de acá puede estar hecho aunque diga
«falta».

---

# Dónde quedamos — 10 de octubre de 2026

Estado de **AMA y bioma-mov**, que desde hoy se gestionan desde la misma
conversación. El contexto de cada uno está en su `CLAUDE.md`; acá va solo lo
que falta hacer.

---

## Plan contra real en el lugar (07/12, v110) — EN PR, FALTA NUEVA VERSIÓN PARA LA HERRAMIENTA

Mapa con el plan tenue, reloj «Lugar del plan», croquis y aviso en
Trasplantes: andan sin tocar el servicio. Para corregir la hoja Trasplantes
de Tica (los bancales de Verano contados al revés por Tomás):
1. Pegar `Code.gs` → Implementar → Administrar → ✏ → **Nueva versión**.
2. `python tools/corregir_bancales.py --solo-espejo` y leer la lista.
3. Si está bien, lo mismo con `--aplicar`. Después, sin `--solo-espejo`,
   mirar lo demás que propone y la lista «A MANO».
4. Poner estacas o carteles con el número en la cabecera de cada bancal
   (recomendado: el aviso de la app solo salta si hay plan para ese bancal).

## Stock: futuro, unidades, foto por tipo y compartir (05/12, v109) — PUBLICADO, FALTA NUEVA VERSIÓN

Pedido de Martín al bajar el stock del 03/12:
- **Verduras futuro**: lo del campo listo más de 7 días después del último
  relevamiento del campo (`DIAS_SEMANA_STOCK`) va aparte; «Verduras en el
  campo» queda con lo de la semana (bolsón, extras, lo urgente).
- **Plantines y elaborados en unidades** («Acelga: 20 u.», `unidadesStock`):
  frasco, unidad y kg suman como unidades; bandejas y cajas aparte.
- **Cada tipo es la foto de su último relevamiento** (`fotoDelCampo` y
  `stockDe`): lo que no se anotó el último día que se relevó ese tipo, no
  está. Los plantines de lechuga del 21/11 seguían el 03/12.
  **Falta pegar `Code.gs` y hacer Nueva versión** para que AMA Economía
  (`?stockcomercial=1`) lo vea igual; la app ya lo calcula sola.
- **Compartir**: Texto / Imagen / Planilla por el menú del teléfono
  (`compartirStock`, `compartirArchivo`); la imagen es un PNG en canvas
  (`imagenStock`), siempre en colores claros, con el nombre de la chacra de la
  configuración (Martín la va a renombrar «Chacra Tika»).

### Lo que sigue: «Cargar en masa» en Stock — PROPUESTA

Una tabla con todo para relevar de una vez, cambiando solo los números. La
lista se arma con **lo del último relevamiento de cada tipo** (con su número
puesto), más los productos de la hoja de la tienda para elaborados, y un «+
agregar» por sección. Lo que se deja vacío no está (y el próximo relevamiento
ya no lo ofrece): así se van solos los plantines cuando se dejen de vender.
**Falta que Martín decida**: en el campo, ¿una fila por cultivo y bancal
(recomendado: el mapa y los cierres necesitan el bancal, y es media Recorrida)
o una por cultivo?

## Stock «Hoy» por categoría (22/11, v103) — PUBLICADO

Pedido de Martín para el bolsón del miércoles 25/11: Stock abre en «Hoy», la
foto por categoría con totales, presentación y observaciones; el mensaje de
WhatsApp, la planilla (Excel) y el texto van igual. No hace falta Nueva
versión. Para corregir en la planilla de Tica (lo relevado el 21/11):
- **Plantín de Apio** (35) y **Plantín de Zapallo Tetsukabuto** (100) quedaron
  en **kg**: eran unidades. Cargarlos de nuevo en Plantinera por unidad (el
  registro nuevo reemplaza al viejo).
- **Chutney Durazno 360g**: 5 en kg con peso 0,36. ¿Eran 5 frascos?
- **Lechuga** (30/10, «para semilla», 120 kg) y **Rabanito** (14/11) siguen
  vigentes: no se relevaron el 21/11. Marcarlos agotados en «Por lugar» si
  ya no se ofrecen.
- **Apuro (v104, FALTA NUEVA VERSIÓN):** Urgente / Normal / Sin apuro al
  relevar; lo urgente sale primero en «Hoy», en el mensaje («*URGENTE*») y
  en la planilla. Columna «Apuro» al final de Stock (`cfg.stock_apuro`).
  Hasta pegar `Code.gs` e implementar Nueva versión el campo no aparece;
  `version_servicio.py` tiene que decir «el apuro de cada cosa del stock».
  `?stockcomercial=1` también lo manda: la pestaña Semana de AMA Economía
  podría usarlo para ordenar la oferta (no se tocó).

## Bajar la temporada a cada teléfono (22/11) — DECIDIDO, sin empezar

Decidido por Martín el 22/11: el teléfono baja la temporada entera de cada
hoja (y después solo lo que cambió), para terminar con los errores de la
ventana de 15 filas. Condiciones: solo la temporada; **Horas entra igual que
lo demás** (a Martín no le importa que todos vean las horas de todos); lo
que ya anda por pedidos al servicio (`?seguimiento=1`, `?almacigos=1`,
`?stock=1`…) **se deja como está**, y la copia local la usan primero las
funciones nuevas (buscar y corregir registros viejos, la línea de tiempo).
En IndexedDB, no en `localStorage` (compartido con Economía y BioSalud). Las
correcciones, borrados y lo editado a mano en la planilla: un número de
versión por hoja en el servicio y una bajada completa por día. La planilla
siempre gana a la copia. Para una conversación propia.

## Idea que salió de BioSalud (21/11) — PROPUESTA, sin empezar, para recordarle a Martín

Al diseñar el inicio de BioSalud se revisó el de AMA. Relojes, curva y «Para
hacer» ya están; lo que falta, y no figura en las etapas de
`PROMPT-TABLERO.md`, es **ver juntos lo que se hizo y lo que viene**:

- **Tira de días en Inicio**: una semana para atrás y una para adelante, con
  «hoy» marcado. Un renglón por tipo de trabajo (siembra, trasplante,
  cosecha) o por cultivo, y un símbolo por día: hecho, viene, atrasado.
  «Para hacer» hoy muestra solo lo pendiente, como botones con un número, y
  lo hecho la semana pasada no se ve en ningún lado del Inicio. Tocar un día
  abriría lo de ese día.
- Cuidado con la ventana de 15 filas: lo hecho de los últimos 7 días tiene
  que salir del servicio (`?seguimiento=1` o similar), no de `ultimos`.
- Opcional, de menor peso: un «sabías que» del día con datos del catálogo
  (días a cosecha, familia, asociaciones), con enlace a la ficha.

Es una conversación propia, nueva y abierta en la carpeta `AMA`: no depende de
lo que esté a medio hacer. Antes de programar, pasarle a Martín un boceto.

## Rinde ponderado y siembras logradas (20/11, v102) — FALTA NUEVA VERSIÓN

En Inicio, el reloj **Rinde logrado** ahora pondera cada pérdida por los días
de bancal que usó (Tica: 61 %; sin ponderar, 35 %) y hay un sexto reloj,
**Siembras logradas** (41 de 42 llegaron al campo: 98 %). El formulario de
cierre pregunta **«¿Cuándo se dio por perdida?»**, pero solo después de la
Nueva versión del Apps Script (columna «Se perdió» en Cierres):
1. Pegar `Code.gs` → Implementar → Administrar → ✏ → **Nueva versión**.
2. `python tools/version_servicio.py` tiene que decir «el dia en que se
   perdio una generacion».
3. **Rúcula G1**: se dio por perdida un mes o 40 días después de sembrada
   (≈ 27/10). Escribir 27/10/2026 en la columna «Se perdió» de su fila en
   Cierres, o reabrirla y terminarla de nuevo con esa fecha. Hasta entonces
   cuenta hasta el 11/11 y el reloj marca 53 % en vez de 61 %.

Lo que quedó para después: llevar la pérdida a horas o pesos (sustrato,
semilla, trasplante). Toca plata y vale solo para Bioma: iría por Economía.

## Cosecha en atados y foto de la pizarra (20/11, v101)

- Code.gs implementado el 20/11: Cosechas ya guarda Formato, Cantidad y
  Peso unidad kg (`version_servicio.py` lo revisa).
- **Probar la foto con una pizarra real escrita a mano.** Con letra impresa
  lee bien; con fibrón a mano no se sabe. Si no alcanza: Google Cloud Vision
  o Claude por el servidor (ver CLAUDE.md).
- La foto queda solo en el teléfono que la sacó. Si hace falta verla desde
  la notebook, habría que subirla a Drive por el servidor.

## El mapa de Tica después de la recorrida del 14/11

- **20/11 (v98 a v100):** lo plantado se arrastra (queda verificado) y su ✕
  borra el registro que lo pone ahí. Corregir la generación de un trasplante
  ahora cambia también la siembra de origen. Una generación terminada sin ir
  al campo ya no ocupa bancal. **Pak choi:** G1 no germinó (cerrada el 6/11,
  0 kg); el trasplante del 8/11 en Verano A 5 es de la G2 (corregido por
  Martín). Falta sacar del mapa el plan de la G1 en Verano A 8. **Albahaca
  G1:** figuraba en Verano A 11 por un trasplante del 18/11 que Martín dice
  que no ocurrió; borrarlo con la ✕ del mapa si nadie la plantó.
- **Verano A 8 («coles»):** si el Pak choi G1 no germinó, la col de ahí es
  casi seguro el Brócoli G4. Confirmar y verificarlo (arrastrar su bloque).

- **Arreglado (v96):** una generación partida en partes (Tomate G1 en tres)
  dejaba las partes sin lugar propio «plantadas» sin bancal: no se podían
  arrastrar, sacar ni verificar. Ahora siguen con su plan.
- **Cargado:** 34 generaciones verificadas el 14/11 con la lista de Martín
  (Primavera A y B, Verano A 2, 4, 5, 12, Verano B entero salvo el 3,
  Invierno A y B con zapallo). Los contornos punteados que quedan son el
  plan original: se ven a propósito, para comparar.
- **Respondido por Martín y cargado (14/11, 38 verificadas en total):**
  Verano A 3 Apio G1, Verano A 6 Repollo G5, Verano A 7 Mix de hojas G3,
  Verano B 3 Morrón G1.
- **Falta:**
  - Verano A 8, «coles», sin saber cuál: Brócoli G4 (trasplantado el 10/11,
    registrado en «Primavera 20») o Pak choi G1 (8/11, sin lugar). Queda
    sin verificar hasta que alguien lo mire.
  - Tomate G1 tiene una tercera parte (`gen-tomate-1-b-b`, 1 bancal) que no
    está en el campo: ¿borrarla?
- **Sectores viejos traducidos (15/11)** con `corregir_sectores.py --aplicar`.
  Quedan rayadas, sin verificar: Brócoli G4 (Primavera B 6, encima del
  Brócoli G3; ¿es la col de Verano A 8?) y Mix de hojas G4 (Primavera A 11,
  encima del Kale; seguramente ya cosechada: terminarla). Lechuga G2 y
  Perejil G1 quedaron registradas en corredores viejos, sin lugar.
- **Corregir un registro viejo no se puede desde el teléfono** (15/11):
  «Últimos movimientos» muestra solo las últimas 15 filas, y la siembra de
  Zapallito G1 (29/09) ya no aparecía. Se corrigió desde la computadora.
  Hace falta poder buscar un registro más viejo (por cultivo o generación)
  y pedírselo al servicio para corregirlo.
- **Mix de hojas (15/11, aclarado por Martín):** la germinación salió al
  50 % y Primavera A 12 se llenó con **Mix G1, Mix G2 y Lechuga G1**
  (verificadas ahí). Se borró la siembra directa de Mix G1 del 21/10 en
  «Frutillar 1», que estaba mal (copia en Cambios). Quedan:
  - Mix G1 sin siembra cargada (se trasplantó el 9/10: falta su almácigo).
  - Mix G4 sin saber dónde está; Martín cree que puede ser Primavera B 10.
  - Primavera B 2 (lechuga) y B 10 (mix) quedaron sin generación
    verificada: ¿Lechuga G2 (trasplantada el 21/10, registrada en el viejo
    corredor 14) y Mix G4?
  - La cosecha de mix del 4/11 dice 123 kg: Martín la revisa en la app.
- En Frutillar hay 5 trasplantes de Frutilla G1 del 10/10 (bancales 1 a 5):
  son reales y se dejaron.
- **Kilos al terminar una generación** (pedido de Martín, 15/11): no quiere
  cargar los kilos a mano; tienen que salir de las cosechas registradas.
  **Hecho el primer paso (v97):** la cosecha guarda de qué bancal salió y,
  si ahí hay una sola generación, de cuál es. **Falta:** (1) que Martín haga
  la Nueva versión del Apps Script (sin eso el campo no aparece);
  (2) mostrar el rinde por bancal (kg cosechados ÷ m² del bancal, contra lo
  esperado); (3) que el cierre proponga los kilos ya sumados por bancal.
  Las cosechas anteriores al 15/11 no tienen bancal.
- **Stock «Por lugar» (arreglado en v97):** el botón no cambiaba la vista.
- **Frutilla:** 5 bancales en Frutillar. Hace falta una forma de cargar
  perennes (ocupa el bancal varias temporadas, cosecha todos los años). No
  entra en el modelo de generación con siembra → campo → fin.

## BioSalud comparte el sitio con AMA (29/10) — HAY QUE SEPARARLO

Producción, Economía y BioSalud se publican en `martintrigo.github.io`: para el
navegador son UN sitio, con un solo localStorage y un solo juego de cachés.
Borrar los "datos del sitio" para reiniciar BioSalud le borra a ese aparato la
chacra, la credencial y lo pendiente de enviar de AMA.

- Hecho (v84 / bioma-v43): cada service worker borra solo sus cachés
  (`monagric-`, `bioma-`). Antes cada app, al actualizarse, borraba los de las otras.
- Falta: mover **BioSalud** (no AMA: AMA tiene los teléfonos de seis chacras
  activados) a otro dominio, por ejemplo una organización de GitHub propia.
  Lo tiene que crear Martín en github.com. Su `sw.js` también borra cachés ajenos.
- El 27/10 a las 19:43 Drive mandó a la Papelera todo `AMA\produccion`,
  `economia` y `_archivo\horas-bioma`. Se restauró el 29/10 y quedó igual a GitHub.

## LEER PRIMERO: `PROMPT-CONTINUAR.md` (13/11)

**Estado al 13/11: publicada la v93 con el lugar verificado. Falta la Nueva
versión del Apps Script** (`version_servicio.py` dice ANTERIOR en «el lugar
verificado en el campo»). Después, Martín confirma en Plan → Mapa lo que vio
el 12/11, y se corre `tools\corregir_sectores.py` para traducir el stock.

Tiene el orden de trabajo y las decisiones ya tomadas, y manda sobre lo que
diga este archivo más abajo. Resumen: (1) guardar el lugar plantado en la
generación, con fecha de verificación, en vez de deducirlo de registros con
bancales mal contados; (2) frenar el error de bancal al cargarlo; (3) una
semana de uso real sin funciones nuevas; (4) lista de bancales que se
liberan; (5) La Recorrida, con sus cinco decisiones ya propuestas.

Dato del 13/11: con los corredores en 1, 14 y 27, de 24 generaciones con
registro y lugar en el mapa coinciden 4. No se corrige con una fórmula.

## El lugar: planificado y real (12/11) — ANÁLISIS, va ANTES de La Recorrida

Martín (12/11): el mapa es para **planificar** dónde y cuándo va cada
generación y qué sigue en cada bancal cuando se libera; después se ejecuta, y
lo que cambie se rectifica. No quiere reubicar a mano lo ya plantado.

Lo que mostraron los datos de Tica ese día:
- **El lugar tiene una sola casilla.** «Plan generaciones» guarda sector y
  bancales, y el mapa dibuja eso. Dónde se plantó de verdad queda en
  Trasplantes (y en Siembras, si es directa) y **el mapa no lo mira**. Con las
  fechas ya hay planificado, real y previsto; con el lugar, no.
- De 38 generaciones con lugar real, **1 coincide con el plan, 23 no y 14 no
  tienen lugar en el plan**. Parte es el cambio de nombres (los registros
  dicen «Primavera 14», el plan «Primavera B 5») y parte es que se plantó en
  otro bancal.
- **De 38 generaciones sin sembrar, solo 1 tiene lugar en el mapa.** El mapa
  hoy tiene sobre todo lo ya plantado; la sucesión futura está sin planificar.
- **Los formularios traen elegido el primer sector y el bancal 1.** Rabanito,
  Rúcula y Perejil figuran sembrados en «Primavera 1» y el Mix de hojas G1 en
  «Frutillar 1»: casi seguro nadie cambió el desplegable.
- Renombrar o partir un sector en Configuración no migra nada: trasplantes,
  siembras y stock (8 lugares vigentes) siguen diciendo el nombre viejo.

**Hecho el 13/11 (v92), falta Nueva versión del Apps Script:**
- Sector y bancal sin valor puesto de antemano en Siembras, Trasplantes y
  Stock: hay que elegirlos.
- El servicio manda dónde se plantó cada generación (`lugar_real`) y el mapa
  lo dibuja lleno; lo planificado en otro lado queda en contorno. Los
  bancales libres se calculan con lo plantado.
- `tools/corregir_sectores.py`: traduce los lugares viejos en Siembras,
  Trasplantes, Stock y el plan. Sin `--aplicar` solo muestra qué cambiaría.

**RESUELTO el 13/11 por Martín: los corredores eran los bancales 1, 14 y 27,
igual en los cuatro sectores** (ya está en `QUITADOS`). Y **donde la planilla
y el mapa no coincidan, vale el mapa**: lo chequeó en el campo el 12/11. Eso
último falta programarlo; cómo seguir está en `PROMPT-CONTINUAR.md`. Lo que
sigue en este párrafo quedó viejo.

**Para corregir la planilla de Tica falta un dato de Martín: qué tres
bancales de la numeración vieja (1 a 27) eran los corredores biológicos**, y
si eran los mismos en los cuatro sectores. En la herramienta está puesto
9, 21 y 27 (`QUITADOS`), deducido de cómo Martín pasó al mapa el plan viejo
de Primavera, **sin confirmar**. Los datos solos no lo resuelven: probando
todas las combinaciones, ninguna hace coincidir más de 11 de 20 generaciones
de Primavera con lo que Martín ubicó en el mapa.

Simulación del 13/11 con 9, 21 y 27: cambiarían 55 trasplantes, 5 siembras y
16 filas de stock. Cuatro trasplantes están cargados justo en un bancal que
sería corredor y no se tocarían: Brócoli G1 (Primavera 9), Morrón G1
(Verano 9), Pak choi G2 (Verano 21) y Zapallo G1 (Otoño 9).

**Ojo: lo registrado y lo que Martín ubicó de memoria no coinciden.** Aun
traducido, de 25 generaciones con las dos cosas coinciden 6. Casi todas
difieren por un bancal; el Zapallo G1 está registrado en Otoño y en el mapa
en Invierno; en Verano lo registrado (bancales 2 a 5, 9, 10, 12) no se
parece a lo ubicado. Es lo esperable con bancales difíciles de contar: son
esos los casos que La Recorrida tiene que ratificar o rectificar. Hasta
entonces el mapa los muestra como «plantado acá, planificado allá».

Orden, una vez corregida la planilla:
1. Mirar el mapa con lo plantado y lo planificado, y decidir caso por caso
   cuál vale (corrigiendo el trasplante con ✎, o sacando el plan con ✕).
2. Planificar en el mapa las generaciones que faltan sembrar.
3. La Recorrida (abajo).

## Lo que sigue: La Recorrida (12/11) — PROPUESTA, sin empezar

La próxima tarea grande está escrita como consigna en `PROMPT-RECORRIDA.md`:
recorrer un sector bancal por bancal desde el teléfono y confirmar o corregir
en dos toques lo que la app cree que hay (trasplante, cosecha estimada,
cierre, observación de plaga o malezas). Sale de lo visto del 10 al 12/11:
los relojes fallan por el dato que falta, no por la cuenta. Absorbe el «modo
recorrida» de Stock y es la semilla de Sanidad. Para una conversación nueva.

Antes hace falta la Nueva versión del Apps Script y el lugar real en el mapa
(arriba). **No** hace falta reubicar a mano lo ya plantado.

## Sectores partidos en Tica (13/11) — reubicar en el mapa

Tica partió Primavera, Otoño e Invierno en sectores A y B de 12 bancales
(los de 27 eran difíciles de contar y de ahí salieron errores al cargar
trasplantes) y sacó los corredores biológicos. Quedaron **23 generaciones
apuntando a «Primavera» u «Otoño»**, que ya no existen. Arreglado en la app
(v91): vuelven a la lista del mapa como sin ubicar, con el lugar donde
estaban, y la lista ahora muestra también las ya ubicadas con ✎ y ✕. No hace
falta Nueva versión.

- **Falta que Martín las reubique** en Plan → Mapa (notebook). Casi todas
  están sembradas y en el campo.
- **Verano sigue con 27 bancales**: ¿también se parte?
- Lo ya registrado no cambia solo: los trasplantes cargados y el **stock
  vigente** (8 lugares) siguen diciendo «Primavera». El stock se corrige
  relevando de nuevo con el sector nuevo y marcando agotado el viejo.
- «Corredor Biológico G2» sigue en el plan (estaba en Primavera 9): sacarlo
  si ya no va.

## Terminar generaciones y rinde logrado (12/11) — PUBLICADO, FALTA NUEVA VERSIÓN

Publicado en la app (v90). Una sola Nueva versión del Apps Script sirve para
esto y para las resiembras de abajo:
1. Pegar `Code.gs` en MonAgric Datos 2026-27.
2. Implementar → Administrar implementaciones → ✏ → **Nueva versión**.
3. Desde `produccion`: `python tools/version_servicio.py` tiene que decir
   «terminar generaciones y rinde logrado» y «resiembras y generación sugerida».

Lo que hace: en Cosechas, «Terminar una generación» (cómo terminó y cuántos
kilos dio); en Inicio, el reloj **Rinde logrado** con una barra por
generación terminada y las causas de lo que no fue cosecha completa; la
cosecha queda a nombre de su generación cuando no hay duda; «Cosecha a hoy»
espera todo de lo que ya se terminó. Probado con la chacra de ejemplo y el
servidor contra una planilla simulada, **no con datos reales**.

Para cargar después de la Nueva versión (lo que contó Martín el 11/11):
- **Hakusai G1 y G2**: se fueron en flor. Hay 135 kg sin asignar: decir
  cuánto fue de cada una.
- **Rúcula G1**: tapada de yuyos, 0 kg (motivo Malezas).
- **Albahaca G1**: falló la siembra, 0 kg.
- **Brócoli**: los que se pierdan por plaga, cuando se levanten.
- **Brócoli G4** tiene dos siembras (05/10 y 26/10): ¿resiembra o error?

Para mirar con el uso:
- Si hace falta cerrar solo algunos bancales de una generación (hoy se
  cierra entera).
- Si conviene poder elegir la generación al cargar la cosecha cuando hay dos
  en el campo (hoy queda sin asignar y se reparte al cerrar; se puede poner
  a mano con ✎).
- Sumar todo esto a la guía de uso.

**Ajuste de primavera del catálogo — para cuando empiece el verano** (pedido
de Martín, 12/11: no tocar las planillas todavía). Con lo registrado, revisar
«días de trasplante a cosecha»: Hakusai dice 105 y se cosechó a los 41-47
(pero se fue en flor); Mix de hojas dice 52 y se cosechó a los 24-32. El
catálogo es compartido por las seis chacras.

## Resiembras y generación sugerida (11/11) — PUBLICADO, FALTA NUEVA VERSIÓN

Publicado en la app (v89): al elegir el cultivo la app propone la generación
que sigue y no deja cargar dos veces la misma; repetirla se dice a propósito
en «Esta siembra es» (otra tanda o resiembra con su motivo). Probado con la
chacra de ejemplo y el servidor contra una planilla simulada.

Para que aparezca el campo:
1. Pegar `Code.gs` en MonAgric Datos 2026-27.
2. Implementar → Administrar implementaciones → ✏ → **Nueva versión**.
3. `python tools/version_servicio.py` (desde `produccion`) tiene que decir
   «resiembras y generación sugerida».

Después, en la app, con ✎ en Siembras → Últimos movimientos:
- **Zapallito G1 del 30/10**: marcarla «Resiembra: germinó poco» y cargar la
  siembra original del 29/09.
- **Zucchini G1**: cargar la resiembra del 30/10.
- **Tomate**: ver la respuesta del 11/11 sobre variedades (una generación es
  una fecha de siembra; las tres variedades serían una generación con tres
  tandas).

## El Tablero: plan contra real — ETAPA 1 PUBLICADA E IMPLEMENTADA (11/11)

**Servicio implementado y verificado el 11/11** con `version_servicio.py`:
en Tica, 315 kg cosechados en la temporada, 4 generaciones con siembras
repetidas y ningún registro con fecha futura. Los pasos de abajo quedan como
registro. Falta mirar los relojes en un teléfono con los datos reales.

Las cuatro etapas están en `PROMPT-TABLERO.md`. Reemplaza y ordena el punto 2
de «Lo que viene, acordado el 10/10» y el «0 quinquies» (pantalla Seguimiento).

**Etapa 1, publicada en la app (v88)**: en Inicio, cuatro relojes (Ritmo del
plan, Cosecha a hoy, Puntualidad, Confianza del dato), cada uno con su detalle
al tocarlo, y la curva de cosecha acumulada con la proyección. Probado con la
chacra de ejemplo (teléfono y notebook, claro y oscuro) y con 20 pruebas
nuevas en `pruebas.html`. **No se probó todavía con los datos reales de
ninguna chacra.**

**Para que la curva muestre lo cosechado semana a semana** (sin esto anda todo
lo demás, con el total cosechado en un solo punto):
1. Pegar `Code.gs` en MonAgric Datos 2026-27.
2. Implementar → Administrar implementaciones → ✏ → **Nueva versión**.
3. `python tools/version_servicio.py` tiene que decir «el tablero de Inicio».

Para mirar con los datos reales, después de la Nueva versión:
- Si los relojes de Tica dicen algo razonable. El de Ritmo va a salir bajo si
  quedan generaciones viejas sin sembrar en el plan: o se sacan, o se cargan.
- La lista de «Confianza del dato»: debería traer el Zapallito con fecha
  futura, el Puerro G1 y el Tomate G1 (revisión del 10/10).
- Los umbrales (±7 días es «en fecha»; 14 días un almácigo vencido; 30 una
  siembra sin cargar) están arriba de `js/tablero.js`.

Lo que quedó afuera de la etapa 1:
- **Filtrar por temporada los totales** (`calcularResumen` y
  `generacionesDelPlan` leen las hojas enteras): en julio de 2027 se
  mezclarían dos temporadas. Antes hay que decidir qué es «la temporada
  vigente» si la configuración no se actualizó; el pedido nuevo usa la fecha
  de inicio de la configuración.
- La curva, tan temprano en la temporada, deja lo cosechado chico en una
  esquina: ver si hace falta una vista de «las últimas semanas».
- Sumar el tablero a la guía de uso (`docs/ayuda/`) y rehacer la captura de
  Inicio; los datos de ejemplo ya traen cosechas por semana.
- La araña se descartó (11/11, Martín): en la etapa 3 van relojes y barras.

## Stock: plantines y lista de productos (10/11) — IMPLEMENTADO

**Verificado el 10/11**: `?config=1` de Tica trae 262 productos (incluye 22
plantines: la planilla que lee ya tiene esa categoría) y `?stockcomercial=1`
responde bien. Los pasos de abajo quedan como registro. Del lado de
Producción, la comercialización semanal ya no espera nada.

Publicado en la app (v87): Stock tiene el tipo **Plantines** (se guardan como
«Plantín de Brócoli», en unidades o bandejas, en Plantinera / Invernadero), y
al elegir **Elaborado**, **Fruta** u **Otro** la lista de «¿Qué producto?» ya
no son las verduras: son los productos que se venden más lo ya registrado con
ese tipo. Elegir uno completa «Se vende por» y el peso («Kimchi 360 g» → frasco
de 0,36 kg).

La lista la manda el servicio (`productosParaStock`, en `?config=1`), **sin
precios**. Para que llegue:
1. Pegar `Code.gs` en MonAgric Datos 2026-27.
2. Propiedad `PRODUCTOS_PLANILLAS` = `{"tica":"<id de bioma-db>"}` (la planilla
   que tiene la hoja `productos`; cuando exista la planilla de productos
   propia, va su id). Lee las columnas por encabezado: producto, presentación,
   categoría, SKU, unidad, activo.
3. Implementar → Administrar implementaciones → ✏ → **Nueva versión**.

Sin eso, Plantines anda igual (con los cultivos) y Elaborado queda en texto
libre con lo ya registrado. Productos todavía no tiene categoría «plantín»:
sumarla para que los plantines de la tienda entren a la lista.

**bioma-db › productos (10/11)**: 291 filas. 95 son las originales (bien
categorizadas). 196 entraron el 7-8/11 al importar la descarga de la tienda
desde la app de Economía: todas como «hortaliza» y «kg», con precios que no
son de chacra, y repiten productos que ya estaban. La tienda usa Pricing 1
para Bariloche (2 y 3 serían Comarca y Esquel, sin uso todavía) y repite SKU
(ME04, V02, V05). Se armó un borrador «AMA - Productos» (fuera del repo: tiene
precios) con una fila por SKU; el servidor ya lee sus encabezados («Se vende
por», «Kg por unidad»). Falta: que Martín lo revise y suba a Drive, y que
bioma-db lea de ahí (cambio en su Code.gs) antes de borrar las 196 filas.

**Propuesta de una planilla de productos única** (conversada el 10/11, sin
decidir): hoy un producto está en tres lugares con tres precios (Productos de
bioma-db, Precios de la planilla de Comercialización y la tienda). Ver la
respuesta de esa conversación; el resumen: planilla propia «AMA - Productos»
(no dentro de bioma-db, que tiene sueldos y deudas y no se puede compartir con
comercialización), con el **SKU de la tienda como llave**, precio por kg ×
kg de la presentación, y de ahí salen Precios (por fórmula), la tienda (hoja
con su formato de importación) y las dos apps.

## Stock en campo: la foto es por cultivo (14/11, v94) — FALTA IMPLEMENTAR EL SERVICIO

El mensaje del 14/11 ofrecía la acelga, el kale, el mix y el nabo dos veces:
lo relevado el 6/11 en «Primavera N» seguía vigente al lado de lo del 14/11
en «Primavera A N» (el sector se partió y la clave del lugar cambió). Ahora,
en el campo, **el último día que se relevó un cultivo es su foto**: lo de
días anteriores de ese cultivo no cuenta (`fotoDelCultivo` en stock.js,
lo mismo en `stockDe`). Cámara, elaborados y demás siguen por lugar.
- La app ya lo hace sola (publicada). **Falta pegar `Code.gs` e implementar
  Nueva versión**: hasta entonces la pestaña Semana de AMA Economía
  (`?stockcomercial=1`) sigue viendo lo duplicado.
- Consecuencia a saber: si un día se releva un solo bancal de un cultivo,
  los otros bancales de ese cultivo dejan de contar. Relevar el cultivo entero.
- Rabanito (6/11, 290 atados) y Lechuga (30/10) siguen vigentes porque no se
  relevaron el 14/11: marcarlos agotados o relevarlos.
- Propuesto, sin decidir: en el mensaje, que lo que ya está listo también
  figure para la semana del bolsón (hoy aparece solo en «Esta semana»).

## Stock, versión 1 (23/10) — servicio implementado

Publicada (v82) y con el servicio implementado (verificado el 24/10): la
pestaña ya aparece. Falta mirar, con el primer registro de verdad, que la
hoja **Stock** se cree bien en la planilla de esa chacra.

Lo que hace: registrar qué hay (en campo por sector y bancal; cosechado,
elaborado, fruta u otro por lugar), en kg o por unidad/atado/frasco con su
peso, con días a cosecha (se guarda la fecha «disponible desde»). Muestra lo
disponible agrupado en Listo / Esta semana / Próximas semanas / Más
adelante, a cualquier fecha; descarga la lista y los registros de un período
en CSV; comparte el resumen por WhatsApp; corregir, borrar y «Agotado».

**Versión 2**, lo que quedó afuera a propósito:
- **Modo recorrida**: un sector con todos sus bancales en una lista, y los kg
  sugeridos por el rinde del plan, para corregir y no escribir.
- ~~Endpoint para comercialización~~ **hecho el 31/10, implementado (verificado 10/11)**:
  `?stockcomercial=1&chacra=&token=` con la clave de la proyección
  (`stockParaComercializar`: lo vigente de `stockDe`, sin quién relevó). Lo
  pide `Code.gs` de AMA Economía para su pestaña Semana.
- Que una cosecha registrada baje el stock de su cultivo (hoy no se tocan:
  el stock es una foto y la cosecha se registra aparte).
- Sumar Stock a la guía de uso (`docs/ayuda/`).

## Stock por semana (24/10) — servicio implementado

Vista nueva en Stock → Disponible → **Por semana** (v83): semanas de
calendario, una barra por cultivo con su color, llena si se relevó y
punteada si es lo que el plan dice que entra en cosecha y nadie relevó (kg
estimados: bancales × m² × rinde). Debajo, semana por semana lo que entra.
«Por lugar» es la lista de antes, con Agotado.

`?stock=1` manda también `agotados` (implementado y verificado el 24/10 con
`python tools/version_servicio.py`).

Para mirar después de usarlo una o dos semanas:
- Cuánto dura cada barra relevada sale de «días en cosecha» del catálogo
  (14 si no lo tiene). Si queda corto o largo, se corrige en el catálogo.
- Si conviene estimar cuántos kg salen por semana (hoy se muestra lo
  anotado, sin repartir: decisión del 24/10).

## Limpieza de la mudanza a AMA (23/10)

Quedan dos copias viejas, ya comprobadas idénticas a las nuevas:
`INFORMATICA\MonAgric` y `INFORMATICA\Bioma\movimientos` (y la carpeta
`Bioma`, que queda vacía). No se pudieron borrar porque estaban en uso.
Borrarlas a mano con Claude, VS Code y Drive en reposo; después borrar
también `AMA\limpiar-copias-viejas.ps1` y `AMA\mover-a-AMA.ps1`. **No abrir
ni editar nada en las copias viejas**: lo vigente está en `AMA`.

## Lo que viene, acordado el 10/10

1. **Estilo de AMA Economía**: la misma letra (Figtree) y paleta vino (los
   tonos claros), con modo claro y oscuro. Producción ya está (v80).
2. **Indicadores de monitoreo en el Inicio** (es una app de monitoreo): un
   gráfico de araña esperado contra real para las variables productivas, y
   "relojes" de indicadores de sustentabilidad. El "% de lo esperado" en kg
   queda en 0 hasta la primera cosecha: sumar uno que se mueva desde el
   principio (p. ej. % de generaciones ya sembradas).
3. ~~**Stock**~~: versión 1 hecha el 23/10 (ver arriba).

## Revisión de datos del 10/10 — para Martín

Con la regla nueva (lo sembrado se prevé con los días del catálogo) ningún
almácigo queda atrasado. Lo que salió al revisar los 38 que esperan:

- **Zapallito G1** (`mur7ttsr866r78`) tiene fecha de siembra **30/10**.
  **Aclarado el 11/11**: no era un error. Zapallito y Zucchini se sembraron
  el 29/09 y se **resembraron el 30/10** porque germinó muy poco. Lo cargado
  quedó a medias: del Zapallito está solo la resiembra (30/10; falta la del
  29/09) y del Zucchini solo la original (29/09; falta la resiembra). Así el
  tablero cuenta al Zapallito G1 como sembrado 31 días tarde. La app no tiene
  cómo anotar una resiembra: propuesto el 11/11, sin hacer (una marca
  «resiembra» con el motivo, que no cuente como siembra repetida ni corra la
  fecha de siembra de la generación).
- **Puerro G1** tiene cuatro siembras (04/09 dos veces, 15/09 y 30/09) y las
  G2 a G8 una cada una: ¿alguna era de otra generación?
- **Tomate G1** junta las tres siembras propias (10/09, 10/09, 12/09) con el
  encargado (17/08, llega el 20/10). ¿Las propias eran G2?
- **Corredor Biológico** no tiene días de almácigo en el catálogo: sus
  almácigos no tienen fecha de trasplante prevista. Completar C (y N, O) en
  «AMA - Catálogo de cultivos». (El pak choi se completó el 30/10, ver abajo.)
- Sigue **«ZZ Prueba»** en el catálogo compartido.

## Revisión de datos del 29/09 — para Martín

- **Zucchini**: el plan tenía 3 líneas a 50 cm (720 plantas en 4 bancales);
  el catálogo y el Zapallito dicen 1 línea. Corregido a 1 (240 plantas).
- **Habas**: el plan dice 4 líneas a 15 cm (3.200 plantas en 4 bancales) y el
  catálogo 1 línea. No se tocó: decidir cuál es y corregirlo en Cultivos →
  Marco y rinde, o en el catálogo.
- **Pak choi** (completado el 30/10, v85, en `catalogo.json`): almácigo 28
  (30 otoño-invierno, 25 primavera-verano), trasplante a cosecha 40 (antes
  60), 14 días en cosecha. Sale de ensayos de climas más cálidos: calibrar
  con los registros reales. **Falta en la planilla «AMA - Catálogo de
  cultivos»**, que le gana a catalogo.json: si en Cultivos dice 60 en «Días
  de trasplante a cosecha», cambiarlo a 40 y poner 14 en «Días en cosecha».
- **Días en cosecha completados el 30/10 (v86)**: Cherry 100 (como Tomate),
  Repollo col 30 (como Repollo bco), Ajo de verdeo 45 (supuesto, sin fuente:
  corregirlo con lo que dure de verdad en el bancal). **Sin ningún dato**
  siguen Ají, Cilantro, Mizuna, Pepino y Pepinillo.
- Una celda vacía en la planilla del catálogo no borra: vale catalogo.json.
  No hace falta llenarla entera, solo donde se quiera cambiar un número.
- **Almácigos sin trasplante registrado**: el servicio cuenta 27 esperando,
  varios sembrados en agosto (Lechuga, Kale, Repollo, Acelga, Brócoli...).
  Seguro ya están en el campo: registrarlos desde "Para trasplantar" (el
  formulario se completa solo) para que el plan y la cosecha cierren.
- La cuenta de bandejas supone una planta por alvéolo. En Puerro y Mix de
  hojas da muchas bandejas: si se siembran varias semillas por celda, se baja
  a mano o se ajusta el marco.

## Proyección en AMA Economía — ACTIVA desde el 28/09

Las dos propiedades de cada lado están cargadas, `probarProyeccion` en
bioma-db devolvió los 21 cultivos y la pestaña muestra cada cultivo y el total
(confirmado por Martín). Hizo falta otra Nueva versión de bioma-db después de
aprobar el permiso de llamar afuera: sin eso la app recibía una página de
Google en vez de datos. Tropiezos de la instalación, por si hay que
repetirla: `AMA_URL` va con la dirección completa (…/macros/s/<id>/exec, no
solo el id), y `AMA_PROYECCION_TOKEN` va con la clave sola, sin llaves; las
llaves van del lado de AMA (`PROYECCION_TOKENS`). La versión de bioma-db que
avisa claro si `AMA_URL` está incompleta está en el repo y entra con la
próxima actualización del script.

Lo que sigue es texto de la instalación:

La pestaña **Proyección** de AMA Economía cruza el plan de AMA Producción
(cultivo, m², rinde, kg: lo que está en Plan / Configuración) con los precios
de Productos. Probada en el navegador con el plan real de Tica (29 cultivos,
17.172 kg, $46,2 M a precio chacra con el catálogo inicial). Hasta que se hagan
estos pasos, la pestaña dice qué falta y no muestra números.

1. `python tools/token_proyeccion.py` → genera la clave y la deja en
   `tools/token_proyeccion.txt` (no se publica).
2. **AMA Producción** (Apps Script de MonAgric Datos 2026-27): pegar
   `Code.gs`, propiedad `PROYECCION_TOKENS` = `{"tica":"<clave>"}`, y
   Administrar implementaciones → ✏ → **Nueva versión**.
3. **bioma-db** (Apps Script): pegar `Code.gs`, propiedades
   `AMA_URL` (la dirección /exec de AMA, la de `tools/servicio.txt`) y
   `AMA_PROYECCION_TOKEN` (la clave). Correr **`probarProyeccion`** a mano una
   vez (aprueba el permiso de llamar afuera), y **Nueva versión**.
4. `python tools/version_servicio.py` tiene que decir "la proyeccion para AMA
   Economia (29 cultivos)".

Cinco cultivos quedan sin sumar y la pantalla dice por qué: Apio, Habas y
Puerro no tienen precio cargado; Mizuna no está en Productos; Rúcula se vende
por atado y la presentación no dice cuánto pesa (poner, por ejemplo,
"atado 150g"). Se arregla en Productos, no en código.

## Propuestas para la planificación, desde el análisis de Heirloom (28/09)

Del documento `C:\MARTO\INFORMATICA\AMA\documentos\heirloom-analisis-para-melga.md`.
Buena parte ya está en AMA (generaciones con fechas encadenadas, Gantt con tres
tonos y línea de hoy, color por cultivo, mapa de bancales, ficha, "Para
sembrar" que se apaga al registrar). Lo que queda, en el orden sugerido:

1. **Una sola verdad del plan: las camas van en la generación.** En Heirloom
   todo cuelga de la plantación; acá debería ser igual: superficie y kg del
   cultivo = suma de sus generaciones. Es lo que hace confiable a la
   Proyección.
   *Camas completadas el 28/09*: 64 generaciones no las tenían porque Heirloom
   exporta "Cantidad (cama)" como "-" cuando la plantación no está asignada en
   su mapa; se sacaron de "Cantidad (m)" ÷ 30. Solo se llenaron celdas vacías.
   Ahora las 79 tienen camas (116 en total).
   *Decidido y hecho el 28/09*: **mandan las generaciones** ("las de Heirloom
   son las más actualizadas; después las modifico desde AMA"). El plan de
   Configuración de Tica se rehízo con `tools/plan_desde_generaciones.py`:
   21 cultivos, 2.784 m², 11.184 kg (antes 29, 4.236 m², 17.172 kg). Salieron
   Ajo, Cebolla, Choclos, Espinaca, Mizuna, Remolacha, Zanahoria y Zucchini,
   que no tienen generaciones; el plan anterior quedó en la hoja oculta
   "Config anterior". Desde la versión 55, sacar una generación en AMA
   también rehace el plan del cultivo (`replanearCultivo`); agregar ya lo
   hacía. **Falta**: editar las camas de una generación existente desde AMA
   (hoy solo se puede correr, ubicar en el mapa o sacar).
2. **Validar rangos plausibles** de rinde (kg/m²), días y distancias al
   planificar y al cargar un cultivo, con aviso visible. Heirloom dejó pasar
   un apio de 120.120 kg; ahora que la Proyección multiplica por precio, un
   error así inflaría la temporada entera.
3. **Franja de heladas en el Plan estratégico**: última helada de primavera y
   primera de otoño en Configuración (con valores de El Hoyo por defecto), la
   franja arriba del gráfico y un aviso si un cultivo de verano (tomate,
   zapallo, berenjena, morrón) sale a campo antes de la última helada. Barato
   y de mucho valor en la Comarca. Después: días a cosecha ajustados por
   grados-día con datos de INTA/SMN, que Heirloom tiene en "beta".
4. **Proyectado vs real por cultivo**: kg cosechados contra esperados, y el
   rinde real de la temporada. Lo calcula el servidor (lección de la ventana).
   Cierra el círculo: el rinde real corrige el de referencia y la Proyección
   de la próxima temporada sale con números propios.
5. **Almácigo: bandejas y semillas.** Con plantas por generación (ya se
   calculan) × margen (30 %) ÷ celdas de la bandeja (128) salen las bandejas;
   con semillas por gramo, los gramos a comprar. La planilla de planificación
   ya tiene esos datos en su hoja "Semillas". La ocupación semanal del
   almácigo es el cuello de botella de primavera.
6. **Tareas que nacen del plan y se cierran solas**: "Para sembrar" ya lo
   hace; sumar "Para trasplantar" y un tablero semanal. Registrar la siembra
   o el trasplante marca la tarea, como en Heirloom.
7. **Carga de trabajo proyectada**: en vez de plantillas inventadas, usar las
   horas reales por actividad que ya se registran (minutos por bancal
   aprendidos de la temporada) → horas por semana y personas en el pico.
8. **Rotación por familia**: las 38 fichas ya tienen familia botánica. Empezar
   a guardar qué familia ocupó cada bancal, y en una temporada más avisar en el
   mapa cuando se repite. (Heirloom tiene familias mal cargadas: ojo con eso.)
9. **Costos y margen por cultivo** (lado Economía): horas × tarifa por área +
   insumos, contra la Proyección. Después de la 4.

Lo que **no** conviene copiar: el permiso "mostrar valores monetarios" ya está
resuelto de otra forma (la plata vive en AMA Economía y AMA solo muestra lo
filtrado); y ojo con la cuenta de Heirloom, que mezcla USD y ARS en los precios.

## Anotado para después — el agente de WhatsApp de Proyecto Bioma

Pedido del 28/09. Un agente con IA que escriba y conteste por WhatsApp:
recordar las horas los días que alguien trabajó ("recordá anotar las horas de
hoy"), pedir stock a los productores, avisos a clientes, respuestas automáticas
en el número del proyecto.

Lo que hay que saber antes de diseñarlo:
- **Solo por la API oficial de WhatsApp Business (Meta, Cloud API).** Las
  librerías no oficiales que manejan un WhatsApp común terminan con el número
  bloqueado. La oficial pide cuenta de Meta Business, un número para el
  proyecto y verificación.
- **Mensajes que inicia el proyecto = plantillas aprobadas por Meta**, y se
  pagan por mensaje (los de "utilidad", como un recordatorio, son baratos).
  Dentro de las 24 h de que alguien escribe, se contesta libre y gratis.
- **Recordatorios**: un disparador diario de Apps Script mira Horas y Tareas,
  decide a quién avisar y manda la plantilla. No necesita IA.
- **Respuestas automáticas**: necesitan un webhook público. El de Apps Script
  responde con una redirección que la verificación de Meta suele rechazar:
  probarlo primero, y si falla, va en un servicio chico aparte. La IA (Claude) contesta con herramientas de solo lectura sobre AMA.
- **Los teléfonos son datos personales**: van en la planilla de accesos, nunca
  en el repo, y cada persona tiene que aceptar recibir mensajes.

Orden sensato: primero el recordatorio de horas (sin IA, una plantilla),
después los avisos, y recién al final el que contesta solo.

## Anotado para después — abonos verdes, corredores y categorías nuevas

Pedido del 27/09, **para cuando esté el mapa de cultivos**. Hoy el catálogo
tiene solo hortalizas; la planificación real de Bioma incluye dos cosas más
que no entran en ese molde:

- **Abonos verdes**: cereales de verano e invierno (trigo, avena, cebada,
  centeno) y leguminosas (vicia, trébol blanco, trébol rojo). No se cosechan:
  ocupan el bancal, fijan nitrógeno y se incorporan. Eso rompe el supuesto de
  todo el sistema, que hoy asume que un cultivo termina en kilos cosechados.
- **Corredores biológicos**: franjas de flores que no son cultivo de renta
  pero sí ocupan espacio y tiempo, y son parte del diseño del campo.

**Lo que hay que agregar** son categorías nuevas en la configuración:
*florales, aromáticas y medicinales*, *nativas perennes*, *cereales*. Después,
poder calendarizarlas con sus fechas de siembra, trasplante y cosecha —o de
incorporación, en el caso del abono verde— y ubicarlas en los sectores con el
mapa.

**Lo que hay que pensar antes de programar**: un abono verde no tiene cosecha
esperada en kilos ni rinde por m². Si entra al catálogo tal cual, va a
ensuciar el plan de la temporada y el porcentaje de lo cosechado. Lo más
probable es que necesite un campo de "tipo" que diga si el cultivo se cosecha
o se incorpora, y que el resumen lo cuente aparte.

## Lo próximo, en orden

### 00. El equipo en un solo lugar (decidido el 30/11) · etapas 1, 2 y 3 hechas

**Etapa 3 (01/12, v107): Equipo → planilla de horas de Tica.** El alta
inserta a la persona en `Config` **debajo de la última fila de la tabla**
(«Resumen General de Horas» lee Config con fórmulas fila por fila: un renglón
en el medio le correría las referencias) con tarifa y rol; si ya estaba, no
la pisa y avisa. **Cambiar tarifa** (en cada persona) pide desde qué día y
escribe `Config` + «Cambios de tarifa» + Equipo juntas; rechaza un cambio con
fecha anterior a otro ya anotado, la misma tarifa, o alguien que no está en
Config. Una baja NO toca Config (si se le debe, bioma-db necesita su tarifa).
El rol se copia a «Rol / Notas». `?equipo=1` trae `tarifa_config` y la
pantalla muestra esa (la que cobra) y marca si Equipo dice otra cosa o si no
está en Config. Probado con planillas simuladas (57 casos) y la pantalla con
un servicio falso. **Falta: pegar `Code.gs` y Nueva versión.**
Para revisar en la planilla: «Resumen General de Horas» es una lista fija
que no tiene a Jota ni a Toni; la cuenta buena está en AMA Economía.

Queda la **etapa 4** (limpieza): sacar `CUENTAS_VEN_TODO` cuando Equipo
tenga las casillas bien puestas, y `crear_invitaciones.py` queda de respaldo.

**Etapa 2 (30/11, v106): la pantalla Equipo.** En Configuración, solo para
admins (`js/equipo.js`): lista con rol, permisos, tarifa, teléfonos, última
actividad y códigos sin usar; alta (en Tica pide tarifa), cambio de rol y
permisos, baja (apaga sus teléfonos en el acto), reactivar y código nuevo
(con «Copiar mensaje» para WhatsApp). Va en el acto por `?equipo_cambio=` y
`?nuevocodigo=`, no por la cola. Quien no es admin ve la lista sin poder
tocarla. Los desplegables de «quién» salen de `CFG.equipo`. **Al activar un
teléfono el nombre sale de la invitación** («Para quién»); un código viejo
sin nombre exige un nombre que esté en el equipo. Probado: 41 pruebas del
servidor con planillas simuladas y la pantalla en el navegador con un
servicio falso; `pruebas.html` en verde (156). **Falta: pegar `Code.gs` y
Nueva versión.** Hasta entonces la app nueva muestra la lista sin la
pantalla de admin (le falta `cfg.equipo_pantalla`).

Etapa 3 (la tarifa llega sola a Config y a «Cambios de tarifa») y etapa 4
(limpieza) siguen pendientes. Para la 3, antes mirar cómo está armada la hoja
Config de la planilla de horas (tiene fórmulas que la referencian).

**Etapa 1, implementada el 30/11** (Martín corrió `prepararEquipo`: 29 filas). Probada con planillas
simuladas. En `Code.gs`: hoja Equipo, `leerEquipo_`, `esAdminDeChacra`,
`equipoParaAdmin`, `prepararEquipo()`, `?equipo=1` (solo admins), y
`cfg.equipo` (nombre y rol, sin tarifas) / `cfg.es_admin` en la configuración.
`puedeVerTodasLasCuentas` mira primero la casilla de Equipo. La app todavía no
usa nada de esto. Pasos de Martín: (1) propiedad `ADMINS` =
`{"tica":["Marto","Luna"]}`; (2) pegar `Code.gs` y Nueva versión; (3) correr
`prepararEquipo` desde el editor y leer el registro (avisa quién quedó sin
tarifa y qué teléfonos tienen un nombre que no está en el equipo); (4) revisar
la hoja Equipo y completar Rol.

Pedido de Martín: sumar a un trabajador lo hacen **solo los administradores**,
en **un solo lugar**, y de ahí se actualiza todo lo demás. Hoy en Tica son
cuatro a seis lugares sueltos: `Config` de la planilla de horas (nombre y
tarifa), «Integrantes» de Configuración (lo edita cualquiera), el código de
`crear_invitaciones.py` pegado a mano, `CUENTAS_VEN_TODO`, «Cambios de
tarifa» (si se olvida, se recalcula la temporada) e `importarHoras`.

**Decidido:**
- La pantalla va en **AMA Producción**, visible solo para administradores.
  La tarifa se ve ahí, pero solo los admins y solo en Tica: la regla «quien
  trabaja no ve plata por Producción» se mantiene.
- **Administradores por chacra.** En Tica: Marto y Luna.

**El diseño:**
- **Hoja «Equipo»** en la planilla de accesos (donde ya están Invitaciones y
  Dispositivos, y que sirve a las seis chacras): Nombre · Chacra · Rol ·
  Admin · Ve todas las cuentas · Tarifa · Activo · Alta · Cambiado por. Es
  **la fuente**, y todo lo demás pasa a ser un reflejo de ella.
- Quién es admin lo controla el **servidor**, contra la credencial del
  teléfono, igual que las cuentas. Una propiedad `ADMINS` queda de respaldo,
  para que nadie pueda quedar afuera por un error en la hoja.
- **Alta:** desplegable de «¿Quién trabajó?» + código de invitación generado
  por el servidor (se muestra para mandarlo por WhatsApp) + en Tica, nombre y
  tarifa escritos en `Config` de la planilla de horas.
- **Cambio de tarifa:** pide «desde qué día»; el servidor escribe la nueva en
  `Config` y la fila de «Cambios de tarifa» a la vez.
- **Baja:** sale del desplegable y sus teléfonos quedan inactivos. Si se le
  debe plata, sigue apareciendo en Pagos (eso ya lo resuelve bioma-db).
- **«Nuevo código»** para un teléfono perdido o cambiado.
- **«Ve todas las cuentas»** pasa a ser una casilla y reemplaza a
  `CUENTAS_VEN_TODO`.
- **bioma-db no cambia**: sigue leyendo `Config` y «Cambios de tarifa». El
  trabajador nuevo aparece en Pagos con el próximo `importarHoras`.
- **El nombre no se puede renombrar**: hoy es la llave entre las tres
  planillas. Lo de los identificadores por persona sigue pendiente.

**Etapas** (cada una se publica y se verifica antes de pasar a la siguiente):
1. Servidor: hoja Equipo, una función que la llena con lo que hay hoy
   (`Config` de horas, integrantes de cada chacra, `CUENTAS_VEN_TODO`), y
   `cfg.equipo` / `cfg.es_admin` en la configuración. Lo viejo sigue andando.
2. App: pantalla «Equipo» (solo admins) y desplegable desde `cfg.equipo`,
   con respaldo en lo de hoy si el servicio es viejo.
3. Escrituras derivadas a la planilla de horas. **No se prueba en
   producción**: primero sobre una copia de la planilla de horas (propiedad
   apuntando a la copia), o con un modo que solo simula.
4. Limpieza: sacar «Integrantes» editable de Configuración y
   `CUENTAS_VEN_TODO`; `crear_invitaciones.py` queda de respaldo.

De paso cierra el punto 0.1 de abajo (horas sin tarifa): no se puede dar de
alta a alguien en Tica sin tarifa.

### 0. Tres agujeros del alta de personas — salieron del caso de Mili

Mili cargó 7 horas el 15/09 y le calcularon $10.000 la hora en vez de $7.500.
No fue un error de cálculo: **nadie le había asignado tarifa**, y bioma-db usa
`TARIFA_POR_DEFECTO = 10000` para quien no figura.

**Lo que hay que arreglar a mano, ya:** agregar a Mili en la hoja `Config` de
`Registro_Horas_Proyecto_Bioma_T26-27` (la que dice "Configuración —
Trabajadores y tarifas") con $7.500, y correr `importarHoras` en bioma-db.

**Y lo que hay que arreglar en el código, para que no vuelva a pasar:**

1. **Avisar cuando alguien carga horas sin tarifa.** Hoy dar de alta a una
   persona son tres lugares sin relación entre sí: el código de invitación en
   la planilla de accesos, el nombre en la configuración de la chacra (que es
   lo que llena el desplegable "¿Quién trabajó?") y la tarifa en la hoja
   `Config` de la planilla de horas. Si falta el tercero, la persona trabaja y
   cobra mal sin que nada avise. En verano entran cinco personas.

2. **La planilla de horas no guarda quién cargó cada fila.** Escribe
   `marca · fecha · trabajador · horas · actividad · observaciones · área` y
   nada más. Siembras, cosechas y tareas sí guardan "Cargado por"; las horas de
   Tica viajan por el camino viejo de Bioma, que nunca lo tuvo. Para un
   registro del que sale la liquidación de sueldos, no poder saber quién lo
   cargó es un agujero. La app ya sabe de qué teléfono es: hay que mandarlo y
   agregar la columna en `Codigo-horas-bioma.gs`.

3. **Ojo al borrar las hojas "Cuenta individual"**: además de las cuentas, son
   la fuente de respaldo de tarifas si alguien no está en `Config`. Hoy están
   todos en `Config`, así que borrarlas no cambia ninguna tarifa — pero
   conviene confirmarlo antes, que es justo el agujero por el que se coló Mili.

### 0 quinquies. Seguimiento: plan contra real (03/10, etapas 3 y 4)

Hechas las etapas 1 y 2 (planificado/real/previsto, diferencias guardadas en
los registros, origen encargado, cajón). Faltan:
- **Pantalla Seguimiento ("los relojes")**: por temporada, % de etapas a
  tiempo y atraso promedio (Diferencia plan); por cultivo, días reales en
  bandeja contra el catálogo (Diferencia días, solo origen Propio) con la
  propuesta de corregir el catálogo para la temporada siguiente; kg reales
  contra esperados y kg/m²; bancales usados contra planificados; horas por kg.
- **Cosecha por generación** (opcional, la app sugiere la que está en
  ventana): sin eso el rinde y el inicio real de cosecha no se pueden atar a
  una generación, y la barra de cosecha sigue siendo solo prevista.
- Aviso al cargar una siembra si esa generación ya tiene una registrada
  (lo del puerro: diez siembras sobre generaciones repetidas).

### 0 sexies. La guía de uso (06/10)

Publicada en `docs/ayuda/`. Falta:
- **El video** (hay un lugar reservado al final de la página).
- **Captura del mapa**: no se pudo sacar. A unos 960 px de ancho el área del
  mapa queda de 48 px (Plan → Mapa); revisar ese diseño en notebooks chicas.
- Cuando cambie una pantalla, rehacer su captura con
  `ayuda/capturas/datos-ejemplo.js`.

### 0 cuater. Revisar en el catálogo (03/10)

- **"Ajo de verdeo" tiene los datos y la ficha de la cebolla de verdeo**
  (*Allium fistulosum*; días y marco de la fila "Verdeo" de la planilla de
  referencia). Lo usan Foco Verde, Huerma y Tierra Linda. Preguntarles si
  plantan ajo o cebolla de verdeo: si es cebolla, pasar sus generaciones a
  "Cebolla de verdeo" (agregada el 03/10); si es ajo, corregir sus datos (el
  ajo no va en almácigo).
- **"ZZ Prueba"** quedó en el catálogo compartido y le aparece a las seis
  chacras. Borrar la fila en la planilla del catálogo.
- Cebolla de verdeo sin rinde medido (2,5 kg/m² provisorio) y Frutilla con
  datos de bibliografía (INTA / Pro Huerta): corregir con lo que se mida.
- **Berenjena y morrón: 21 a 30 días de almácigo** en el catálogo, cuando en
  la zona suelen pasar 50 a 70 (Tica planifica la berenjena con 60). Desde el
  03/10 el plan manda sobre ese dato en cuanto la generación está planificada,
  pero sigue usándose para lo que no está en el plan y para comparar los días
  reales en bandeja.

### 0 bis. Cerrar el script de horas — es el único secreto a la vista

> **30/09: CERRADO.** Implementado, verificado con una hora real (Marto, con
> "Cargado por") y el Web App del script de horas **archivado** (la dirección
> da 404). La app ya no tiene la dirección ni el camino viejo.
>
> Ojo: la app vieja **bioma-horas** usaba esa misma dirección; si alguien la
> seguía usando, ya no le anda. Las horas se cargan solo en AMA.
>
> Lo que sigue es cómo se hizo.
>
> **30/09: resuelto en el código.** Las horas de Tica viajan con el resto de
> la cola a `Code.gs`, que con la credencial ya validada las escribe en la
> misma hoja de respuestas y con el mismo formato (bioma-db las importa igual:
> lee por nombre de columna). Suma la columna 8, **"Cargado por"**, que cierra
> el punto 2 de arriba. Los nombres del equipo llegan en la configuración
> (`nombres_horas`). La app sigue por el camino viejo mientras el servicio no
> anuncie `horas_por_servicio`, así que nada se rompe antes de implementar.
>
> **Falta, en este orden:** (1) implementar `Code.gs` como Nueva versión;
> (2) `python tools/version_servicio.py` tiene que decir "las horas de Tica
> entran por el servicio"; (3) cargar una hora real desde la app y ver la fila
> con "Cargado por" en la planilla; (4) en la planilla de horas, Extensiones →
> Apps Script → Implementar → Administrar implementaciones → **Archivar** la
> del Web App; (5) sacar `URL_HORAS_POR_DEFECTO` y el camino viejo de la app.
> Hasta el paso 4 la dirección sigue abierta.

Verificado el 17/09 con pedidos reales. El servicio de AMA está bien cerrado:
sin credencial no entrega config, ni cuentas, ni economía, y no escribe nada.
La URL de bioma-mov nunca entró al historial de git.

Pero `Codigo-horas-bioma.gs` **no tiene ningún control de acceso**, y su URL
está en `docs/js/base.js` (URL_HORAS_POR_DEFECTO), que es público. Con esa dirección cualquiera:

- **lee** los 12 nombres del equipo y los últimos registros de horas
  (comprobado: devolvió las 7 h de Mili del 17/09);
- **escribe** filas de horas, y de esas filas bioma-db calcula los sueldos.

**No sirve ponerle una clave**: tendría que viajar en el código de la app. Todo lo que
sabe el navegador es público — por eso cuentas y economía las pide el servidor
con `UrlFetchApp`.

**El arreglo:** que las horas de Tica pasen por el servicio de AMA, que ya
autentica por credencial, y que sea él quien escriba en la planilla de horas.
Después se despublica el Web App de ese script. Resuelve de paso el punto 2 de
arriba —**quién cargó cada fila de horas**—, porque el servicio ya sabe de qué
teléfono viene el pedido.

Toca el camino que ya se cayó dos días una vez (los tres `f.proyecto`). Hacerlo
con tiempo, ejercitándolo en el navegador antes de publicar, y no el mismo día
que otro cambio grande.

### 0 ter. Los trasplantes no se podían registrar — CERRADO el 23/09

**Verificado con un registro real**: Hakusai G1, 22/09, sector Primavera bancal
4. La hoja se creó sola, 42 días en almácigo contra 38 teóricos, 180 plantines
(30 m ÷ 50 cm × 3 líneas), marco "Modificado" porque el plan decía 40 cm. Los
almácigos esperando bajaron de 23 a 22: la cadena almácigo → bancal cierra.

Lo que sigue abajo queda como registro de la causa, porque el patrón se repite.

Empezaron los trasplantes y no se podía cargar ninguno: no aparecían en la
lista ni se creaba la hoja. **La causa: la app pedía `&n=15`**, o sea las
últimas quince siembras. La hoja tiene 27, así que los almácigos de agosto
—Lechuga, Acelga, Repollo bco, Kale, Hakusai, Coliflor, justo los que se
trasplantan ahora— quedaban fuera de esa ventana. Como el formulario exige
elegir un almácigo de la lista, no había nada que elegir.

Es **el mismo error que tuvieron las horas**, que sumaban solo los últimos diez
registros. La regla que sale de esto: *lo que se cuenta sobre todo el historial
se calcula en el servidor, nunca sobre la ventana que recibe el teléfono.*

Arreglado con un endpoint nuevo, `?almacigos=1`, que recorre la hoja Siembras
entera y descuenta lo que ya figura en Trasplantes.

**De paso se tapó un agujero de pérdida de datos**: un registro de un tipo que
el servicio no reconocía se descartaba en silencio —no entraba en `guardados`
ni en `no_guardados`, la respuesta salía `ok` y la app lo borraba de la cola
dándolo por enviado—. Ahora vuelve por id y se muestra el motivo.

**Falta que Martín redespliegue el Apps Script** (Nueva versión, no Nueva
implementación). Hasta que lo haga, la app cae en el comportamiento viejo y
sigue sin poder registrar los almácigos de agosto.

### 1. Importar el catálogo de cultivos desde la planilla de planificación

La hoja **"información de cultivos"** de
`1pJgIx7oG0qqSluiCpF8-zeS0Ni_gSwNrGGBz1d6juLk` tiene 30 cultivos con datos más
finos que los del catálogo de AMA. Dos diferencias que valen el trabajo:

- **Los días de almácigo son dos, no uno**: máximo en otoño-invierno y mínimo
  en primavera-verano. Las diferencias llegan a 20 días (Albahaca 50/30, Apio
  60/45, Lechuga 45/30). AMA usa el promedio, y eso explica que el Coliflor
  sembrado el 20/07 tardara 48 días reales contra los 35 que estimaba.
- **Días en cosecha**, también con máximo y mínimo. AMA no lo tiene.

**Decidido sobre los nombres** (los mismos cultivos escritos distinto en cada
lado; hay que elegir uno porque queda escrito en los datos de las cinco
chacras): **Choclo** y **Pimiento**, no "Choclos" ni "Morron".

**Falta decidir**, mismo criterio:
- ¿`Repollo` o `Repollo bco`?
- ¿`Hakurei` o `Nabo Hakurei`?
- `Verdeo` — ¿es lo mismo que algo que ya está, o un cultivo nuevo?

**Falta también** el id de la planilla de catálogo (una planilla vacía nueva;
la hoja se arma sola) para cargarlo en la propiedad `PLANILLA_CATALOGO` del
script. Sin eso, los cultivos que agreguen las chacras no tienen dónde
guardarse: el alta ya está en la app pero el servicio los rechaza.

*La hoja NO resuelve los cinco que pidió Huerma —cilantro, pepino, pepinillo,
ají y mizuna—: no están ahí. Esos los carga quien los cultiva.*

### 2. Migrar la app de economía — domingo 20/9, con los dos teléfonos

Decidido: el repositorio pasa a llamarse **`ama-economia`** y se suma
**credencial por dispositivo**, como en AMA. Hay que hacerlo con los dos
teléfonos delante (el de Martín y el de Luna) porque hay que reinstalar.

**Por qué con los teléfonos delante.** Al cambiar de dirección, el navegador ve
una app nueva y su almacenamiento arranca vacío. Eso implica dos cosas que no
se deshacen: lo que esté cargado y sin sincronizar **se pierde**, y hay que
volver a escribir la URL de sincronización a mano en cada teléfono.

**El orden, sin saltarse ninguno:**

1. **Sincronizar los dos teléfonos** y confirmar que no queda nada sin subir.
   Es el paso que evita perder datos; todo lo demás es recuperable.
2. **Anotar la URL de sincronización** antes de tocar nada (botón ⭳ → campo
   "URL de sincronización"; si se pierde, está en la página de implementaciones
   del Apps Script).
3. **Renombrar** con `gh repo rename ama-economia`, actualizar el remoto local
   y las menciones en `README.md`, `CLAUDE.md` y `js/sincro.js`.
4. **Reinstalar** en los dos teléfonos desde la dirección nueva y volver a
   poner la URL.

**El control de acceso va después, y en dos tiempos**, para que no haya ninguna
ventana en la que algo pueda dejar de andar:

1. El `Code.gs` de bioma-db acepta escrituras **con y sin** credencial. No
   rompe nada porque lo viejo sigue funcionando. Se canjea el código en los dos
   teléfonos y se confirma que cargan bien durante unos días.
2. Recién entonces se cierra, y las escrituras sin credencial dejan de
   aceptarse. Si algo falla en el paso 1, se saca y queda como estaba.

Conviene dejar unas semanas entre el renombre y el acceso: son dos cambios
grandes y mezclarlos hace imposible saber cuál rompió qué.

### 3. Jubilar "Registro de pagos realizados" — HECHO el 23/09

Martín borró las hojas de pagos individuales y "Registro de pagos realizados".
**Verificado después**: la tarifa de Mili sigue saliendo $7.500 (no los $10.000
por defecto), así que `Config` quedó intacta y las cuentas se calculan bien.

Quedan, y no se tocan: `Respuestas de formulario 1` (el buzón donde AMA
escribe) y `Config` (trabajadores y tarifas).

**Lo que queda abierto**: los trabajadores ahora solo pueden ver su cuenta en
la app. Acordado que la planilla de horas se comparta **como Lector** para el
detalle fila por fila —ojo: ahí cada uno ve las horas de todos—. Si hay gente
que no va a usar la app, la opción es que el servidor genere una hoja por
persona de solo lectura desde bioma-db; sería un reflejo, no una fuente, que
es lo que diferenciaba a las hojas viejas. No hacerlo si no hace falta.

### 3 bis. Jubilar "Registro de pagos realizados" — texto original
En la planilla de horas. Ya está destrabado: la pantalla de AMA funciona, así
que la contabilidad de sueldos vive solo en bioma-db. Es el punto 4 de la
Fase 4.8 de bioma-mov.

### 4. Dos cosas de los datos, no del código — de Martín
- **El 91,4% de los ingresos de la temporada son préstamos** ($7.070.000 de
  $7.733.211). Coherente con septiembre, pero es lo primero que van a ver los
  socios al abrir la pantalla. Vale una frase de contexto si sorprende.
- **"Planificación" en Hortícola son 100 h**, la actividad más grande de la
  temporada, un cuarto del total. Cuadra con julio; conviene confirmarlo.

### 5. Qué hojas de la planilla de horas se pueden borrar
**Al 07/10 ya se borraron**: quedan solo «Respuestas de formulario 1»,
«Registro Horas», «Resumen General» y «Config». Lo que falta limpiar está
en el O4 del PLAN.md de bioma-mov. Texto anterior:

Lo que AMA necesita sí o sí: **`Respuestas de formulario 1`** y **`Config`**.
Sin uso y se pueden borrar: las 12 pestañas "Cuenta individual", "Resumen
general de horas y pagos" y "Gestión de pagos". AMA ya **no lee** `Registro Horas` ni `Pagos`: se apagó el espejo de las
planillas individuales, que era lo único que las usaba. Falta confirmar qué
lee bioma-db antes de borrarlas.

---

## Lo viejo que sigue esperando

- **Una persona en varias chacras, desde un solo teléfono.** Juanfra trabaja en
  Tica, Tierra Linda y La Huertota. Por ahora se resolvió con **tres
  navegadores distintos** en el mismo teléfono (Chrome/Firefox/otro), que
  funciona porque cada uno tiene su propio almacenamiento y el servicio ya
  acepta varias credenciales del mismo dispositivo. Se decidió así en sept 2026
  porque es el único caso; cuando sean varios, el diseño es este:

  1. **Una credencial por chacra** en lugar de una sola. Hoy cambiar de chacra
     borra la credencial.
  2. **Cada registro de la cola guarda su chacra** (HECHO, v113, 17/12), y al sincronizar se agrupa
     por chacra. **Esto primero, antes que la interfaz**: hoy la cola no guarda
     la chacra y `sincronizar()` manda todo a la activa, así que cargar sin
     señal y después cambiar de chacra escribe los datos en la planilla
     equivocada, sin aviso y sin rastro.
  3. **Los cachés separados por chacra** (config, resumen, tareas, últimos):
     hoy hay uno solo y se sobrescribe, así que sin señal después de cambiar se
     ven los sectores de la otra chacra.
  4. **La chacra activa, siempre visible en la barra superior.** El peor error
     posible acá es humano: cargar media jornada en la chacra equivocada. La
     única defensa es que se lea sin buscarlo.

  Nada de esto toca el servidor: `canjearInvitacion` ya permite que un mismo
  dispositivo canjee en varias chacras, y `permitido()` busca por la huella de
  la credencial, así que tres filas del mismo teléfono no se confunden. Sí toca
  el almacenamiento de los teléfonos en uso, así que necesita migración y no
  conviene hacerlo el mismo día que la migración de la app de economía.

- **Editar y borrar registros** desde AMA. Es lo que hoy obliga a compartir las
  planillas como Lector en vez de Editor.
- **Identificadores por persona** en lugar del nombre como llave. Ya falló una
  vez. Conviene hacerlo antes de que entren las cinco personas del verano.
- **Secciones que faltan** de la app original: Sanidad (aplicaciones y
  monitoreo) y Riego. (Stock, hecho el 23/10.)
- **Mover `Code.gs` a un proyecto propio**, fuera de la planilla de Tica. Hoy
  si esa planilla se rompe se cae la app para las cinco chacras.
- **La Milpa** sigue sin sus códigos pegados en la hoja Invitaciones.
- **Huerma, La Milpa y La Huertota** no tienen plan de temporada cargado, así
  que no aparecen en el panel compartido.
- **Fase 4.5 de bioma-mov** (análisis de ventas) y los SKU en Whataform.

---
