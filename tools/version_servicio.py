"""Dice si el Apps Script desplegado es el ultimo o quedo uno anterior.

Pegar el codigo en el editor y guardar NO alcanza: la aplicacion web sigue
sirviendo la version que quedo congelada al implementar. Este script pregunta
al servicio y avisa cual esta corriendo, para no tener que adivinarlo.

Uso:  python tools/version_servicio.py
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from urllib import error, parse, request

RAIZ = Path(__file__).resolve().parent.parent
URL_PATH = RAIZ / "tools" / "servicio.txt"
CLAVE_PATH = RAIZ / "tools" / "clave_admin.txt"

# Cada senal es: que mirar, que valor tiene la version nueva, y como se llamaba
# antes. Cuando se agregue un cambio grande, se suma una linea aca.
SENALES = [
    ("resumen", "horas_por_area", "horas_por_proyecto",
     "las horas se agrupan por area"),
    ("config", "areas", "proyectos",
     "la configuracion guarda areas propias"),
]


def columnas_de_la_app() -> dict[str, list[str]]:
    """Los encabezados que la app lee, sacados de DE_LA_HOJA en registros.js."""
    js = (RAIZ / "docs" / "js" / "registros.js").read_text(encoding="utf-8")
    bloque = js[js.index("const DE_LA_HOJA = {"):]
    bloque = bloque[:bloque.index("\n};")]
    hojas: dict[str, list[str]] = {}
    for hoja, cuerpo in re.findall(r"(\w+): \{([^}]*)\}", bloque):
        hojas[hoja] = re.findall(r'"([^"]+)"', cuerpo)
    return hojas


def revisar_columnas_en_planillas(pedir) -> None:
    """Que en cada planilla las columnas esten donde el servicio las espera.

    El servicio lee y escribe por posicion: una columna insertada o movida a
    mano corre todos los datos sin dar error.
    """
    chacras = pedir("x=1").get("chacras") or ["tica"]
    for chacra in chacras:
        r = pedir(f"columnas=1&chacra={chacra}")
        if not r.get("ok"):
            print(f"  [?]        columnas de {chacra}: {r.get('error', 'sin respuesta')}")
            continue
        for h in r["hojas"]:
            if h.get("repetidos"):
                print(f"  [!!]       {chacra}, {h['hoja']}: ids cargados mas de una vez: "
                      + ", ".join(h["repetidos"][:5]))
        malas = [h for h in r["hojas"] if h["distintas"]]
        if not malas:
            print(f"  [al dia]   columnas en su lugar en {chacra}")
            continue
        print(f"  [!!]       {chacra}: hay columnas fuera de lugar (los datos se leen corridos)")
        for h in malas:
            for d in h["distintas"]:
                print(f"             - {h['hoja']}, columna {d['columna']}: "
                      f"espera «{d['espera']}» y hay «{d['hay']}»")


def main() -> None:
    url = URL_PATH.read_text(encoding="utf-8").strip()
    clave = CLAVE_PATH.read_text(encoding="utf-8").strip()

    def pedir(que: str) -> dict:
        # "que" puede ser un campo suelto ("resumen") o una consulta entera
        cola = que if "=" in que else f"{que}=1&chacra=tica"
        direccion = f"{url}?{cola}&clave={parse.quote(clave)}"
        try:
            with request.urlopen(direccion, timeout=180) as r:
                return json.loads(r.read().decode("utf-8"))
        except error.URLError as e:
            raise SystemExit(f"No se pudo conectar: {e}")

    cache: dict[str, dict] = {}
    viejas = []
    print()
    for donde, nuevo, viejo, que_es in SENALES:
        if donde not in cache:
            cache[donde] = pedir(donde)
        d = cache[donde]
        if donde == "config":
            d = d.get("config", {})
        if nuevo in d:
            print(f"  [al dia]   {que_es}")
        elif viejo in d:
            print(f"  [ANTERIOR] {que_es}")
            viejas.append(que_es)
        else:
            print(f"  [?]        {que_es}: no encontre ni '{nuevo}' ni '{viejo}'")

    # Los almacigos que esperan trasplante los cuenta el servidor sobre la hoja
    # entera. Sin esto, la app se queda con las ultimas 15 siembras y lo
    # sembrado en agosto no se puede trasplantar en septiembre: paso el 23/9 y
    # no dio ningun error, simplemente no habia nada que elegir.
    al = pedir("almacigos=1&chacra=tica")
    if "almacigos" not in al:
        print("  [ANTERIOR] los almacigos que esperan trasplante (la clave ni llega)")
        viejas.append("los almacigos que esperan trasplante")
    else:
        print(f"  [al dia]   los almacigos que esperan trasplante "
              f"({len(al['almacigos'])} esperando)")

    # Corregir y borrar registros (29/09): la configuracion lo anuncia, y la app
    # muestra los botones solo si lo ve.
    cf = pedir("config=1&chacra=tica").get("config", {})
    if cf.get("corregir"):
        print("  [al dia]   corregir y borrar registros")
    else:
        print("  [ANTERIOR] corregir y borrar registros (los botones no aparecen)")
        viejas.append("corregir y borrar registros")

    # 30/09: la configuracion por partes, y las horas de Tica entrando por
    # este servicio con credencial (antes, por el script de horas abierto).
    if cf.get("tareas_editar"):
        print("  [al dia]   corregir una tarea ya anotada")
    else:
        print("  [ANTERIOR] corregir una tarea ya anotada (el lapiz no aparece en las enviadas)")
        viejas.append("corregir tareas")
    if cf.get("parcial"):
        print("  [al dia]   la configuracion se guarda por partes")
    else:
        print("  [ANTERIOR] la configuracion se guarda por partes (sigue entera)")
        viejas.append("la configuracion por partes")
    if cf.get("largo_por_sector"):
        print("  [al dia]   cada sector puede tener su largo de bancal")
    else:
        print("  [ANTERIOR] cada sector puede tener su largo de bancal (la app no ofrece el campo)")
        viejas.append("el largo de bancal por sector")
    if cf.get("seguimiento"):
        print("  [al dia]   plan contra real: trasplante real del plan, origen y fecha planificada")
    else:
        print("  [ANTERIOR] plan contra real (la barra no se corre con el trasplante real "
              "y no se guarda la diferencia con el plan)")
        viejas.append("plan contra real")
    # 23/10: la seccion Stock. La app muestra la pestaña solo si la
    # configuracion lo anuncia; lo vigente lo calcula ?stock=1.
    st = pedir("stock=1&chacra=tica")
    if cf.get("stock") and "vigente" in st:
        print(f"  [al dia]   el stock ({len(st['vigente'])} lugares con stock vigente hoy en Tica)")
    else:
        print("  [ANTERIOR] el stock (la pestaña no aparece en la app)")
        viejas.append("el stock")
    # 24/10: los agotados, para que la vista por semanas no muestre de nuevo
    # como "lo que dice el plan" un bancal que ya se marco sin stock.
    if "agotados" in st:
        print("  [al dia]   el stock manda los agotados (vista por semanas)")
    else:
        print("  [ANTERIOR] el stock no manda los agotados (lo agotado vuelve como barra del plan)")
        viejas.append("los agotados del stock")
    # 11/11: el tablero de Inicio. La configuracion lo anuncia y ?seguimiento=1
    # da la cosecha por semana y las senales de datos para revisar.
    sg = pedir("seguimiento=1&chacra=tica")
    if cf.get("tablero") and "cosechas" in sg:
        print(f"  [al dia]   el tablero de Inicio ({sg.get('kg_cosechados', 0)} kg en la temporada, "
              f"{len(sg.get('repetidas') or [])} generaciones con siembras repetidas, "
              f"{len(sg.get('futuras') or [])} registros con fecha futura)")
    else:
        print("  [ANTERIOR] el tablero de Inicio (la curva no muestra lo cosechado semana a semana)")
        viejas.append("el tablero de Inicio")
    # 11/11: resiembras y otras tandas (columna Repeticion de Siembras), y las
    # generaciones ya sembradas de cada cultivo, para no cargar dos veces la misma.
    if cf.get("repeticion") and "sembradas" in sg:
        print(f"  [al dia]   resiembras y generacion sugerida "
              f"({len(sg.get('resiembras') or [])} resiembras anotadas en Tica)")
    else:
        print("  [ANTERIOR] resiembras y generacion sugerida (el formulario no ofrece «Esta siembra es»)")
        viejas.append("las resiembras")
    # 12/11: terminar una generacion (hoja Cierres) y la generacion en Cosechas.
    if cf.get("cierres") and "cierres" in sg:
        print(f"  [al dia]   terminar generaciones y rinde logrado "
              f"({len(sg.get('cierres') or [])} generaciones terminadas en Tica)")
    else:
        print("  [ANTERIOR] terminar generaciones y rinde logrado (Cosechas no ofrece «Terminar una generación»)")
        viejas.append("terminar generaciones")
    # 20/11: el cierre guarda el dia en que se dio por perdida (columna
    # "Se perdió"), para ponderar el rinde por los dias de bancal usados.
    if cf.get("cierre_perdida"):
        print("  [al dia]   el dia en que se perdio una generacion (rinde ponderado)")
    else:
        print("  [ANTERIOR] el dia en que se perdio una generacion (el formulario no lo pregunta)")
        viejas.append("el dia en que se perdio")
    # 13/11: el plan trae donde se planto de verdad cada generacion.
    con_lugar = sum(1 for g in pedir("generaciones=1&chacra=tica").get("generaciones", []) if g.get("lugar_real"))
    if cf.get("lugar_verificado"):
        verif = sum(1 for g in pedir("generaciones=1&chacra=tica").get("generaciones", []) if g.get("lugar_verificado"))
        print(f"  [al dia]   el lugar verificado en el campo ({verif} generaciones verificadas en Tica)")
    else:
        print("  [ANTERIOR] el lugar verificado en el campo (el mapa no ofrece confirmar)")
        viejas.append("el lugar verificado")
    # 21/12: las fechas de helada (seccion clima de Config) y donde crece
    # cada sector.
    if cf.get("guarda_clima"):
        fechas = sum(1 for v in (cf.get("clima") or {}).values() if v)
        cubiertos = sum(1 for s in cf.get("sectores", []) if s.get("lugar") not in ("", None, "Campo"))
        print(f"  [al dia]   las heladas y donde crece cada sector ({fechas} fechas y "
              f"{cubiertos} sectores bajo cubierta en Tica)")
    else:
        print("  [ANTERIOR] las heladas y donde crece cada sector (Configuracion no los ofrece)")
        viejas.append("las heladas")
    # 15/11: Cosechas guarda de que sector y bancales salio.
    if cf.get("cosecha_lugar"):
        print("  [al dia]   el bancal de cada cosecha")
    else:
        print("  [ANTERIOR] el bancal de cada cosecha (el formulario no pregunta de donde salio)")
        viejas.append("el bancal de la cosecha")
    # 20/11: Cosechas guarda si fue en atados o unidades, cuantos y su peso.
    if cf.get("cosecha_formato"):
        print("  [al dia]   la cosecha en atados o unidades, con su peso")
    else:
        print("  [ANTERIOR] la cosecha en atados o unidades (se guardan los kilos, sin el detalle)")
        viejas.append("la cosecha en atados")
    # 22/11: Stock guarda el apuro (Urgente, Normal, Sin apuro).
    if cf.get("stock_apuro"):
        print("  [al dia]   el apuro de cada cosa del stock")
    else:
        print("  [ANTERIOR] el apuro del stock (la app no ofrece el campo)")
        viejas.append("el apuro del stock")
    # 20/12: Stock guarda la marca de los elaborados y el tamano de los plantines.
    if cf.get("stock_detalle"):
        print("  [al dia]   la marca de los elaborados y el tamano de los plantines")
    else:
        print("  [ANTERIOR] marca y tamano del stock (la app no ofrece los campos)")
        viejas.append("marca y tamano del stock")
    if cf.get("lugar_real"):
        print(f"  [al dia]   el lugar donde se planto cada generacion ({con_lugar} con lugar registrado en Tica)")
    else:
        print("  [ANTERIOR] el lugar donde se planto cada generacion (el mapa solo muestra lo planificado)")
        viejas.append("el lugar real")
    if cf.get("horas_por_servicio"):
        print(f"  [al dia]   las horas de Tica entran por el servicio "
              f"({len(cf.get('nombres_horas') or [])} nombres en la planilla de horas)")
    else:
        print("  [ANTERIOR] las horas de Tica siguen yendo al script de horas abierto")
        viejas.append("las horas de Tica por el servicio")

    # 01/10: el servicio manda su esquema; la app lee cada fila por esos
    # nombres (DE_LA_HOJA en docs/js/registros.js). Si no coinciden, el dato
    # desaparece de la pantalla sin error.
    esquema = cf.get("esquema")
    if not esquema:
        print("  [ANTERIOR] el esquema de las hojas (no viaja con la configuracion)")
        viejas.append("el esquema de las hojas")
    else:
        faltan = [f"{h}: {c}" for h, cols in columnas_de_la_app().items()
                  if h in esquema for c in ["Id", *cols] if c not in esquema[h]]
        if faltan:
            print("  [!!]       la app lee columnas que el servicio no tiene:")
            for f in faltan:
                print(f"             - {f}")
        else:
            print("  [al dia]   la app y el servicio usan las mismas columnas")
        revisar_columnas_en_planillas(pedir)

    # La proyeccion para AMA Economia: con codigo viejo, "proyeccion" ni se
    # mira y la respuesta es la de un servicio sin nada que decir.
    pr = pedir("proyeccion=1&chacra=tica")
    if "plan" not in pr:
        print("  [ANTERIOR] la proyeccion para AMA Economia")
        viejas.append("la proyeccion para AMA Economia")
    else:
        print(f"  [al dia]   la proyeccion para AMA Economia "
              f"({len(pr['plan'])} cultivos)")

    # La economia no se detecta por un nombre de campo sino por si la clave
    # llega o no: si el codigo desplegado es anterior, ni aparece.
    print()
    mc = pedir("micuenta=1&chacra=tica&persona=Marto")
    if "economia" not in mc:
        print("  [ANTERIOR] el resumen economico (la clave ni llega)")
        viejas.append("el resumen economico")
    elif mc["economia"] is None:
        print("  [al dia]   el codigo del resumen economico")
        print("             pero falta la propiedad ECONOMIA_URLS, o esta mal escrita")
    elif mc["economia"].get("error"):
        print("  [al dia]   el codigo del resumen economico")
        print("             pero Bioma respondio: " + str(mc["economia"]["error"])[:90])
    else:
        print("  [al dia]   el resumen economico, y Bioma responde bien")

    if viejas:
        print("\nEl servicio esta corriendo codigo anterior.\n")
        print("Para actualizarlo, en el editor de Apps Script:")
        print("  1. Pegar el codigo y guardar (el disquete).")
        print("  2. Implementar > Administrar implementaciones.")
        print("  3. En la que ya existe, el lapiz de editar.")
        print("  4. Version: Nueva version. Despues Implementar.")
        print("\nOJO: 'Nueva implementacion' NO sirve: crea otra URL distinta")
        print("y la app sigue hablando con la vieja, asi que no cambia nada.")
        raise SystemExit(1)

    print("\nTodo al dia: el servicio corre la ultima version.")


if __name__ == "__main__":
    main()
