# Guía para instalar MonAgric con cada productor

Pensada para tener al lado durante la reunión. Todo lo que hay que hacer,
en orden, sin nada supuesto.

---

## Antes de la reunión (una sola vez por chacra)

### 1. Dar de alta la chacra (un solo comando, desde la v128)

Desde la carpeta `produccion`:

```
python tools/alta_chacra.py vega "La Vega" Juan
```

- `vega` es el **código** de la chacra: minúsculas, sin espacios ni tildes. No
  se cambia nunca.
- `"La Vega"` es el nombre que se ve en la app.
- `Juan` es quien la va a administrar.

Primero revisa todo sin crear nada y te pregunta. Si decís que sí, el servicio
crea la planilla *AMA Producción · La Vega*, la anota en la propiedad
`CHACRAS`, suma la fila en la hoja **Chacras** de *Accesos*, pone a Juan de
administrador en **Equipo** y deja su invitación en **Invitaciones**. Al
final te muestra el código de Juan.

No hace falta tocar el Apps Script, ni la app, ni hacer Nueva versión.

> La planilla nueva queda en la raíz de tu Drive. Si querés, movela a
> **Mi unidad > MonAgric — Datos**: moverla no la rompe.

Con `--probar` al final solo revisa, sin crear nada.

### 2. Los códigos del resto del equipo

Lo más simple: que **Juan** los genere desde la app, en Configuración →
Equipo (alta y código). Si preferís hacerlo vos:

```
python tools/crear_invitaciones.py vega Ana Pedro Sofia
```

y pegá las filas que imprime en la hoja **Invitaciones** de
*MonAgric · Accesos (privado)*. Antes, cada persona tiene que estar en la hoja
**Equipo** con esa chacra: si la chacra ya tiene equipo, un código de alguien
que no figura ahí no se puede usar.

---

## Durante la reunión, con cada persona

Calculá diez minutos por teléfono la primera vez.

### 1. Abrir el enlace

```
https://martintrigo.github.io/MonAgric/
```

Pasáselo por WhatsApp así no lo tipean.

### 2. Ponerlo en la pantalla de inicio

**Android:** los tres puntitos arriba a la derecha → *Agregar a pantalla de
inicio*.
**iPhone:** tiene que ser con Safari → botón de compartir → *Agregar a inicio*.

Hacelo **antes** de activar el teléfono: así queda como una app y no como una
pestaña perdida.

### 3. Activar el teléfono con su código

Apenas abre, le pide el **código** y **su nombre**. Dictale su código de la
planilla. Desde la v128 no se elige la chacra de una lista: **el código dice de
qué chacra es** (TICA-…, MILPA-…). Quien trabaja en dos chacras activa la otra
desde Ajustes → Este teléfono → «Cargar en otra chacra», con un código de allá.

Al aceptar, ese teléfono recibe su credencial y queda activado para siempre. En
la planilla de accesos vas a ver que el código pasó a **Usado** y que apareció
una fila nueva en **Dispositivos**.

**Hace falta señal para este paso.** Es el único momento que la necesita.

### 4. Mostrarle qué puede hacer

Un recorrido de dos minutos por las pestañas de abajo:

- **Horas** — cuántas horas trabajó, qué día y en qué. Ve lo que carga todo el
  equipo.
- **Tareas** — anotar lo que hay que hacer, y tildar lo hecho.
- **Siembras** — cultivo, variedad, bandejas. Le calcula solo cuándo trasplantar
  y cuándo cosechar.
- **Cosechas** — los kilos totales por cultivo; con el **+** carga varios de una.
- **Plan** — cómo viene la chacra con lo planificado.

Dos cosas que conviene decir siempre:

> **Anda sin señal.** Cargá tranquilo en el campo: cuando vuelve el internet se
> manda solo. Si arriba dice "X por enviar", es eso, no se pierde nada.

> **Si algo se cargó mal, avisá.** Se corrige.

### 5. Contarle qué pasa con sus datos

Es el momento de decirlo, no después:

- Los datos de la chacra van a **una planilla propia**, separada de las otras.
- **Vos tenés acceso** a esa planilla, porque está en tu Drive. Decilo de frente.
- Hay un **panel compartido** donde todas las chacras ven el resumen de todas
  —superficie, kilos, rindes— pero **no quién trabajó cuántas horas**.
- Está todo escrito en [TERMINOS.md](TERMINOS.md).

Mostrales el panel **antes** de que carguen nada. Es la diferencia entre "me
miran" y "nos miramos".

### 6. Que cargue algo ahí mismo

Que registre sus horas de ese día, o una tarea. Sirve para dos cosas: se lleva
la sensación de que funciona, y vos confirmás que el circuito cierra.

---

## Después de la ronda

### Cargar la configuración de la temporada

La primera persona de cada chacra tiene que cargar, en **Configuración**:
medidas del bancal, sectores con sus bancales, quiénes trabajan y el plan de
cultivos. Hasta que eso esté, no pueden registrar siembras ni cosechas —las
horas y las tareas sí funcionan desde el minuto uno.

**Las áreas de trabajo no se cargan.** Hortícola, Frutícola, Fungis,
Comercialización, Administración y Mantenimiento vienen con la app, con sus
actividades, y son las mismas en todas las chacras: así las horas se pueden
comparar entre colectivos. Si el espacio tiene algo propio —una plantinera, una
sala de lavado, apicultura— se agrega abajo de esa lista, en Configuración.

Conviene hacerlo con alguien que conozca bien la chacra, y sin apuro.

### Compartir el panel

Abrí **MonAgric · Panel compartido**, botón *Compartir*, agregá los correos y
elegí **Lector** (nunca Editor).

### Activar la actualización diaria

En el editor de Apps Script, ícono del **reloj** (Activadores) → *Añadir
activador* → función `actualizarPanel`, origen *según tiempo*, cada día.

---

## Si algo sale mal

| Qué pasa | Qué mirar |
|---|---|
| "Ese código no existe" | Que la hoja se llame **Invitaciones** y que no haya otra vacía con ese nombre |
| "Ese código es de otra chacra" | La columna Chacra tiene que decir el **código** (`tica`), no el nombre lindo |
| "Ese código ya se usó" | Se usó en otro teléfono. Generá uno nuevo con `crear_invitaciones.py` |
| "Este teléfono fue dado de baja" | Alguien puso `NO` en la columna Activo de la hoja Dispositivos |
| No aparece la chacra en la lista | Falta agregarla en `docs/js/base.js` y publicar |
| Todo se cuelga para una chacra | Un espacio o carácter invisible en su id, dentro de la propiedad `CHACRAS` |

### Dar de baja un teléfono

En *MonAgric · Accesos (privado)*, hoja **Dispositivos**, poné `NO` en la
columna **Activo** de esa fila. Deja de poder cargar en hasta dos minutos (el
servicio recuerda los accesos ese tiempo para no leer la planilla en cada
pedido), sin afectar a nadie más. Lo que tuviera pendiente le queda guardado en el teléfono.
