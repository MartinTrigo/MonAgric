"""Suma una chacra nueva a AMA Producción en un solo paso.

    python tools/alta_chacra.py "La Vega" Juan
    python tools/alta_chacra.py "La Vega" Juan --probar
    python tools/alta_chacra.py lavega2 "La Vega" Juan     (eligiendo el código)

Sin código, lo arma del nombre: sin «El», «La», «de»…, sin tildes ni
espacios («El Chucao» → chucao, «Tierra Linda» → tierralinda). Y lo
muestra antes de crear nada.

El servicio (altaDeChacra, en Code.gs) hace todo junto:
  1. crea la planilla "AMA Producción · La Vega" en el Drive del servicio
  2. la anota en la propiedad CHACRAS del script (no hace falta Nueva versión)
  3. suma la fila en la hoja Chacras de la planilla de accesos
  4. pone a Juan de administrador en la hoja Equipo
  5. deja la invitación de Juan en Invitaciones y devuelve el código

Primero revisa todo sin crear nada y pregunta antes de seguir. Con --probar
solo revisa. Después hay que mandarle a Juan el enlace de la app y su código:
al activar el teléfono, la app sabe de qué chacra es por el código. Juan suma
a su gente desde Configuración → Equipo.

El código de la chacra va en minúsculas, sin espacios ni tildes (vega,
lavega2). No se cambia nunca: es la llave de todo lo de esa chacra.

21/12: el alta del Chucao salió con el código «codigo», copiado del
ejemplo de uso. Por eso el código ahora es optativo, las palabras de
ejemplo se rechazan y, si el código no se parece al nombre, se avisa.

La planilla nueva queda en la raíz de «Mi unidad»: el servidor no tiene
permiso de Drive para moverla (pedírselo obligaría a autorizar de nuevo el
script de las seis chacras). Al terminar, la herramienta recuerda moverla a
«AMA — Datos».
"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path
from urllib import error, parse, request

AQUI = Path(__file__).parent
URL_PATH = AQUI / "servicio.txt"
CLAVE_PATH = AQUI / "clave_admin.txt"


def pedir(datos: dict) -> dict:
    url = URL_PATH.read_text(encoding="utf-8").strip()
    clave = CLAVE_PATH.read_text(encoding="utf-8").strip()
    consulta = parse.urlencode({"altachacra": "1", "clave": clave, **datos})
    try:
        with request.urlopen(f"{url}?{consulta}", timeout=120) as r:
            return json.loads(r.read().decode("utf-8"))
    except error.URLError as e:
        raise SystemExit(f"No se pudo conectar con el servicio: {e}")


# Palabras del ejemplo de uso o de relleno: nunca son el código de una chacra.
DE_EJEMPLO = {"codigo", "code", "chacra", "nombre", "ejemplo", "nueva", "xxx", "abc", "test", "prueba"}
ARTICULOS = {"el", "la", "los", "las", "de", "del", "y", "chacra", "huerta", "granja"}


def sin_tildes(texto: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", texto) if unicodedata.category(c) != "Mn")


def codigo_del_nombre(nombre: str) -> str:
    palabras = re.findall(r"[a-z0-9]+", sin_tildes(nombre).lower())
    utiles = [p for p in palabras if p not in ARTICULOS] or palabras
    codigo = "".join(utiles)
    if codigo[:1].isdigit():
        codigo = "c" + codigo
    return codigo[:15]


USO = ('Uso: python tools/alta_chacra.py "<Nombre de la chacra>" "<Nombre del administrador>" [--probar]\n'
       '  o: python tools/alta_chacra.py <código> "<Nombre de la chacra>" "<Nombre del administrador>"\n'
       'Ejemplo: python tools/alta_chacra.py "El Chucao" Nazareno')


def main() -> None:
    args = [a.strip() for a in sys.argv[1:] if not a.startswith("--")]
    solo_probar = "--probar" in sys.argv
    if len(args) == 2:
        nombre, admin = args
        codigo = codigo_del_nombre(nombre)
    elif len(args) == 3:
        codigo, nombre, admin = args
        codigo = sin_tildes(codigo).lower()
    else:
        raise SystemExit(USO)
    if sin_tildes(codigo).lower().strip("<>") in DE_EJEMPLO:
        raise SystemExit(f"«{codigo}» es la palabra del ejemplo, no un código. Probá sin código "
                         f"(se arma del nombre: «{codigo_del_nombre(nombre)}»):\n"
                         f'  python tools/alta_chacra.py "{nombre}" "{admin}"')
    datos = {"codigo": codigo, "nombre": nombre, "admin": admin}
    sugerido = codigo_del_nombre(nombre)
    parecido = codigo[:4] in sugerido or sugerido[:4] in codigo

    d = pedir({**datos, "probar": "1"})
    if d.get("ok") and not d.get("probar"):
        # Un servicio viejo no conoce altachacra y contesta como a un ping.
        raise SystemExit("El servicio todavía no sabe dar de alta chacras: falta pegar el "
                         "Code.gs nuevo y hacer Nueva versión.")
    if not d.get("ok"):
        raise SystemExit(f"No: {d.get('error') or json.dumps(d, ensure_ascii=False)[:200]}")

    print()
    print(f"  Chacra:         {d['nombre']}")
    print(f"  Código:         {d['codigo']}   (no se cambia nunca; las invitaciones empiezan con "
          f"{d['codigo'].upper()[:5]}-)")
    print(f"  Administrador:  {d['admin']}")
    print(f"  Planilla nueva: {d['planilla']}")
    if not parecido:
        print(f"  Ojo: el código «{codigo}» no se parece al nombre. ¿No querías «{sugerido}»?")
    for aviso in d.get("avisos") or []:
        print(f"  Ojo: {aviso}")
    print()
    if solo_probar:
        print("PRUEBA: está todo en orden y no se creó nada.")
        return
    if input("¿La creo? (s/n) ").strip().lower() not in ("s", "si", "sí"):
        print("No se creó nada.")
        return

    r = pedir(datos)
    if not r.get("ok"):
        print(f"\nNo se pudo: {r.get('error')}")
        for paso in r.get("hecho") or []:
            print(f"  ya hecho: {paso}")
        if r.get("hecho"):
            print("Lo ya hecho queda: revisalo a mano antes de volver a intentar.")
        raise SystemExit(1)

    print()
    print(f"Listo: «{r['nombre']}» está dada de alta.")
    for paso in r.get("hecho") or []:
        print(f"  ✓ {paso}")
    print()
    print(f"Mandale a {r['admin']}:")
    print("  la app:     https://martintrigo.github.io/MonAgric/")
    print(f"  su código:  {r['invitacion']}")
    print()
    print("Lo escribe una vez al abrir la app. Después suma a su gente desde")
    print("Configuración → Equipo.")
    print()
    print("Y la planilla quedó en la raíz de «Mi unidad»: movela a la carpeta")
    print("«AMA — Datos», con las de las otras chacras (no se rompe nada).")


if __name__ == "__main__":
    main()
