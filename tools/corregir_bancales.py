"""Lleva Trasplantes y Siembras (directas) al lugar verificado en el mapa.

El 07/12/2026 se vio que en Chacra Tica los bancales de Verano se habian
contado desde la otra punta al cargar los trasplantes (el 1 era el 12). El
mapa estaba bien, porque cada generacion se verifico en el campo y lo
verificado le gana a los registros; la hoja Trasplantes no.

Esto le pide al servicio (corregirSegunLoVerificado, en Code.gs) que compare
cada trasplante y cada siembra directa con el lugar verificado de su
generacion. Propone cambiar el bancal solo cuando la respuesta es una:

  - contado desde la otra punta: el bancal n + 1 - b cae en lo verificado;
  - unico bancal verificado sin registro: un solo registro fuera de lugar y
    un solo bancal verificado libre.

Lo demas sale en la lista "A MANO" para mirarlo. Toca solo sector y bancal,
y deja en la hoja Cambios como decia cada fila.

    python tools/corregir_bancales.py                      solo muestra
    python tools/corregir_bancales.py --solo-espejo        solo lo contado al reves
    python tools/corregir_bancales.py --aplicar            lo escribe
    python tools/corregir_bancales.py --aplicar --solo-espejo

SIEMPRE correrlo primero sin --aplicar y leer la lista. Volver a correrlo no
hace dano: lo ya corregido coincide con lo verificado y no vuelve a salir.
Necesita el Code.gs del 07/12 implementado (Nueva version).
"""
import json
import sys
from pathlib import Path
from urllib import error, parse, request

AQUI = Path(__file__).parent
URL_PATH = AQUI / "servicio.txt"
CLAVE_PATH = AQUI / "clave_admin.txt"


def main() -> None:
    aplicar = "--aplicar" in sys.argv
    solo_espejo = "--solo-espejo" in sys.argv
    chacra = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--chacra=")), "tica")
    url = URL_PATH.read_text(encoding="utf-8").strip()
    clave = CLAVE_PATH.read_text(encoding="utf-8").strip()
    consulta = parse.urlencode({
        "lugaresverificados": "1", "chacra": chacra, "clave": clave,
        **({"aplicar": "1"} if aplicar else {}),
        **({"solo": "espejo"} if solo_espejo else {}),
    })
    try:
        with request.urlopen(f"{url}?{consulta}", timeout=300) as r:
            d = json.loads(r.read().decode("utf-8"))
    except error.URLError as e:
        raise SystemExit(f"No se pudo conectar: {e}")

    if "cambios" not in d:
        raise SystemExit("El servicio no conoce esta operacion: falta implementar Code.gs "
                         "(Nueva version). Respondio: " + json.dumps(d, ensure_ascii=False)[:200])

    print()
    print("APLICADO en la planilla." if d.get("aplicado") else "SIMULACION: no se escribio nada.")
    print()
    if not d["cambios"]:
        print("  No hay nada para corregir.")
    for c in sorted(d["cambios"], key=lambda x: (x["cultivo"], x["generacion"], x["fecha"])):
        print(f"  {c['hoja']:12} {c['fecha']:10}  {c['cultivo']} G{c['generacion']:<3} "
              f"{c['de']:>16}  ->  {c['a']:<16} ({c['motivo']})")
    if d.get("dejados"):
        print()
        print("  NO SE TOCAN por --solo-espejo:")
        for c in d["dejados"]:
            print(f"    {c['fecha']:10}  {c['cultivo']} G{c['generacion']}  {c['de']} -> {c['a']}  ({c['motivo']})")
    if d["a_mano"]:
        print()
        print("  A MANO (no hay una sola respuesta; no se tocan):")
        for x in d["a_mano"]:
            print(f"    {x['cultivo']} G{x['generacion']}:  registrado {x['registrado']}  |  verificado {x['verificado']}")
    print()
    if not d.get("aplicado") and d["cambios"]:
        print("Si la lista esta bien:  python tools/corregir_bancales.py --aplicar"
              + (" --solo-espejo" if solo_espejo else ""))


if __name__ == "__main__":
    main()
