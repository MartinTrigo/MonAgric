"""Suma una chacra nueva a AMA Producción en un solo paso.

    python tools/alta_chacra.py vega "La Vega" Juan
    python tools/alta_chacra.py vega "La Vega" Juan --probar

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
"""
from __future__ import annotations

import json
import sys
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


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    solo_probar = "--probar" in sys.argv
    if len(args) != 3:
        raise SystemExit('Uso: python tools/alta_chacra.py <codigo> "<Nombre de la chacra>" '
                         '"<Nombre del administrador>" [--probar]')
    codigo, nombre, admin = (a.strip() for a in args)
    datos = {"codigo": codigo.lower(), "nombre": nombre, "admin": admin}

    d = pedir({**datos, "probar": "1"})
    if d.get("ok") and not d.get("probar"):
        # Un servicio viejo no conoce altachacra y contesta como a un ping.
        raise SystemExit("El servicio todavía no sabe dar de alta chacras: falta pegar el "
                         "Code.gs nuevo y hacer Nueva versión.")
    if not d.get("ok"):
        raise SystemExit(f"No: {d.get('error') or json.dumps(d, ensure_ascii=False)[:200]}")

    print()
    print(f"  Chacra:         {d['nombre']}  (código «{d['codigo']}»)")
    print(f"  Administrador:  {d['admin']}")
    print(f"  Planilla nueva: {d['planilla']}")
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


if __name__ == "__main__":
    main()
