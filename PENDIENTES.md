# Dónde quedamos — 14 de diciembre de 2026

Lo que sigue en **AMA Producción** y en el sistema en general (lo de AMA
Economía está en `economia\PLAN.md`). Este archivo es corto a propósito: lo
hecho, con su porqué y los pasos de cada instalación, está en
`HISTORIAL.md` (el `PENDIENTES.md` viejo, entero). Al terminar una tarea,
sacarla de acá y dejar el detalle en `CLAUDE.md` si es una decisión.

App publicada: **v113** (17/12): la cola de envío guarda su chacra.

---

## 1. El servicio está al día (verificado el 14/12)

`python tools/version_servicio.py` (desde `produccion`, no desde `AMA`) dice
todo al día, y todas las banderas de `cfg` del `Code.gs` del repo llegan en
`?config=1`. `corregir_bancales.py --solo-espejo` responde: el Code.gs del
07/12 está implementado. **No hay ninguna «Nueva versión» pendiente en
Producción.** Lo que en `HISTORIAL.md` dice «FALTA NUEVA VERSIÓN» ya no corre.

Pendiente menor: sumar a `version_servicio.py` las señales de lo nuevo que
no revisa (Equipo, foto por tipo del stock, corregir bancales, copia local).

**Economía** también: bioma-db tiene su `Code.gs` al día (Martín, 14/12).

## 2. Corregir datos de Tica — lo hace Martín (o con él)

**Bancales contra lo verificado** (`tools/corregir_bancales.py`). La
simulación del 14/12 propone:
- Contado desde la otra punta: Habas G1 (Primavera B 6 → 7) y Habas G2
  (B 5 → 8), en Siembras. Si está bien:
  `python tools/corregir_bancales.py --aplicar --solo-espejo`.
- Con una sola respuesta, sin tocar todavía: 18 registros, casi todos a un
  bancal de distancia (Brócoli, Hakusai, Kale, Coliflor, Mix, Nabo, Morrón,
  Repollo, Rabanito, Rúcula). Mirar la lista y, si va, correrlo sin
  `--solo-espejo`.
- A mano: Acelga G1, Zapallo G1 (registrado en Otoño, verificado en
  Invierno), Zapallito G1, Lechuga G1, Zucchini G1, Mix Lechuga Semillas G1.

**Sueltos de noviembre: lo que queda** (revisado contra el servicio el
14/12; ya resueltos: el stock, que se relevó entero el 13/12 en unidades;
Pak choi G1, Albahaca G1, la tercera parte del Tomate G1, Mix G4,
Corredor Biológico, la resiembra del Brócoli G4 y los cierres de Hakusai):
- **Rúcula G1**: «Se perdió» sigue vacía. Poner 27/10 en su fila de Cierres
  (el reloj Rinde logrado marca de menos hasta entonces).
- **Brócoli G4**: los registros lo ponen en Otoño B 12 y Primavera B 6, sin
  verificar. ¿Es la col de Verano A 8? Verificarlo en el mapa.
- **Lechuga G2** (Primavera 14) y **Perejil G1** (Primavera 1): siguen en
  sectores que ya no existen. Ubicarlas o terminarlas si ya se cosecharon.
- **Tomate G2**: trasplantado el 13/11, sin lugar.
- **Mix G1**: tiene una siembra directa del 01/11, posterior a cuando ya
  estaba en el campo (verificado en Primavera A 12). ¿Es de otra generación?

**Catálogo** (planilla «AMA - Catálogo de cultivos», compartida por las seis):
- Borrar «ZZ Prueba».
- «Ajo de verdeo» tiene los datos de la cebolla de verdeo: preguntar a Foco
  Verde, Huerma y Tierra Linda qué plantan.
- Pak choi: 40 días a cosecha y 14 en cosecha también en la planilla.
- Sin días en cosecha: Ají, Cilantro, Mizuna, Pepino, Pepinillo. Corredor
  Biológico sin días de almácigo. Habas: ¿1 línea o 4?
- **Ajuste de verano** (decidido el 12/11: esperar a tener los datos de
  primavera): días de trasplante a cosecha de Hakusai (105) y Mix (52).

## 3. Decisiones que esperan a Martín

- **«Cargar en masa» en Stock**: en el campo, ¿una fila por cultivo y bancal
  (recomendado: el mapa y los cierres necesitan el bancal) o una por cultivo?
- **¿Verano también se parte** en A y B, como Primavera, Otoño e Invierno?
- **BioSalud a otro dominio**: crear una organización en GitHub para que
  deje de compartir el sitio (y el almacenamiento) con AMA.
- **Qué es «la temporada vigente»** si la configuración no se actualizó: sin
  eso, en julio de 2027 los totales mezclarían dos temporadas.
- **Ajo de verdeo / Repollo / Hakurei / Verdeo**: nombres pendientes del catálogo.

## 4. Lo que sigue en el código, por valor

1. **Bajar la temporada a cada teléfono — la mitad del servidor YA ESTÁ.**
   `Code.gs` responde `?versiones=1` y `?temporada=<hoja>` y avisa
   `cfg.copia_local` (implementado). **Falta la app**: guardar en IndexedDB
   (no en `localStorage`), bajar solo lo que cambió y una vez por día todo,
   y que la planilla siempre gane. Decidido el 22/11: Horas entra igual que
   lo demás; lo que ya anda por pedidos al servicio queda como está. Lo
   primero que lo usa: **buscar y corregir registros viejos** (hoy «Últimos
   movimientos» solo ve las últimas 15 filas). Conversación propia.
2. **La Recorrida**: consigna en `PROMPT-RECORRIDA.md`. Recorrer un sector
   bancal por bancal y confirmar o corregir en dos toques (trasplante,
   cosecha, cierre, plaga, malezas). Escribe el mismo `lugar_verificado`.
   Incluye **cerrar por bancal** (no solo la generación entera).
3. **«Cargar en masa» en Stock** (espera la decisión del punto 3).
4. **Rinde por bancal**: la cosecha guarda el bancal desde el 15/11.
   Mostrar kg ÷ m² contra lo esperado, y que el cierre proponga los kilos
   ya sumados (Martín no quiere escribirlos a mano).
5. **Tira de días en Inicio**: una semana atrás y una adelante, hecho / viene
   / atrasado. Lo hecho sale del servicio, no de las últimas 15 filas.
   Pasarle un boceto a Martín antes de programar.
6. Del análisis de Heirloom (detalle en `HISTORIAL.md`): validar rangos
   plausibles de rinde y días; franja de heladas en el Plan; bandejas y
   semillas del almácigo; rotación por familia.

Más adelante, sin fecha: perennes (Frutilla), abonos verdes y corredores
como categorías que no se cosechan, Sanidad, Riego, el agente de WhatsApp
(primero un recordatorio de horas sin IA), el video de la guía de uso y
sumar a la guía el tablero, los cierres y Stock.

## 5. Riesgos de fondo

- **Identificadores por persona** en vez del nombre como llave entre AMA, la
  planilla de horas y bioma-db. Ya falló una vez («Lucas» / «Luqui»). Estaba
  anotado «antes del verano», y el verano llegó.
- **Una persona en varias chacras desde un navegador** (Juanfra hoy usa
  tres). La cola ya guarda su chacra (v113, 17/12). Faltan, del diseño en
  `HISTORIAL.md` («Lo viejo que sigue esperando»): una credencial por chacra
  (hoy cambiar desde los botones la borra; desde Ajustes no la borra, y el
  servicio la rechaza), los cachés separados por chacra y la chacra activa
  siempre visible.
- **`Code.gs` vive dentro de la planilla de Tica**: si se rompe, se cae la
  app para las seis chacras. Moverlo a un proyecto propio.
- Equipo, etapa 4: sacar `CUENTAS_VEN_TODO` cuando las casillas de Equipo
  estén bien puestas.

## 6. Otras chacras y limpieza

- **La Milpa** sin sus códigos en Invitaciones; **Huerma, La Milpa y La
  Huertota** sin plan de temporada.
- Las copias viejas de la mudanza ya no están (14/12). Quedan
  `AMA\limpiar-copias-viejas.ps1` y `AMA\mover-a-AMA.ps1`: se pueden borrar.
- `PROMPT-CONTINUAR.md` (13/11) está casi cumplido: lugar verificado y
  frenar el error de bancal, hechos. Quedan planificar en el mapa lo que
  falta sembrar y La Recorrida.
