#!/usr/bin/env python3
"""Validador independiente de las cámaras de purga (de Claude; Codex no lo modifica).

Integra el vaciado por longitudes con su propio modelo, comprueba ese modelo con la solución exacta sin
fricción y lo compara con src/calc/camarasPurga.js. La geometría se contrasta con dos cámaras ya diseñadas.
  python3 tools/validar_camaras_purga.py            compara con la app
  python3 tools/validar_camaras_purga.py --modelo   solo comprueba e imprime el modelo de referencia
"""
import json, math, subprocess, sys

G = 9.81


def caudal_hw(J, D, C):
    return 0.2785 * C * D ** 2.63 * J ** 0.54 if J > 0 else 0.0


def descarga(h, d, C, Cd, Ld):
    """Caudal por la purga con carga h sobre la boca de salida."""
    a, b = 0.0, Cd * math.pi * d * d / 4 * math.sqrt(2 * G * max(h, 0))
    A = Cd * math.pi * d * d / 4
    for _ in range(60):
        q = (a + b) / 2
        J = (q / (0.2785 * C * d ** 2.63)) ** (1 / 0.54)
        if q * q / (2 * G * A * A) + J * Ld > h: b = q
        else: a = q
    return (a + b) / 2


def cota(ramal, L):
    for (x0, z0), (x1, z1) in zip(ramal, ramal[1:]):
        if L <= x1: return z0 + (z1 - z0) * (L - x0) / (x1 - x0)
    return ramal[-1][1]


def vaciado(ramales, D, d, C=140, Cd=0.60, Ld=10, zs=None, n=4000, friccion=True):
    """ramales: [(distancia a la purga, cota)] desde la purga hacia el punto alto. zs: cota de la boca."""
    A = math.pi * D * D / 4
    L = [r[-1][0] for r in ramales]
    total = sum(L); paso = total / n; t = 0.0; Q0 = v0 = None; vmin = math.inf
    while sum(L) > 1e-6 * total:
        z = [cota(r, l) for r, l in zip(ramales, L)]
        def entra(h):
            return [0 if l <= 0 or zi <= h else caudal_hw((zi - h) / l, D, C) for zi, l in zip(z, L)]
        if friccion:
            a, b = zs, max(zi for zi, l in zip(z, L) if l > 0)
            for _ in range(60):
                h = (a + b) / 2
                if sum(entra(h)) > descarga(h - zs, d, C, Cd, Ld): a = h
                else: b = h
            q = entra((a + b) / 2)
        else:  # solo un ramal: comprueba contra la solución exacta
            q = [descarga(z[0] - zs, d, C, Cd, 0)]
        if Q0 is None: Q0 = sum(q); v0 = [x / A for x in q]
        if t <= 60: vmin = min([vmin] + [x / A for x, l in zip(q, L) if x > 0])
        dt = min([paso * A / max(q)] + [l * A / x for x, l in zip(q, L) if x > 0])
        L = [max(0.0, l - x * dt / A) for x, l in zip(q, L)]
        L = [0.0 if l < 1e-7 * total else l for l in L]
        t += dt
    return {'t': t, 'Q0': Q0, 'v0': v0, 'vmin': vmin}


def modelo():
    # Un ramal recto sin fricción: t = 2·A·(L/Δz)·(√(z+s) − √s)/(Cd·Ad·√(2g)).
    D, d, Lr, dz, s = 0.1524, 0.0762, 600, 30, 0.5
    exacto = 2 * (D / d) ** 2 * Lr / dz * (math.sqrt(dz + s) - math.sqrt(s)) / (0.6 * math.sqrt(2 * G))
    num = vaciado([[(0, 0), (Lr, dz)]], D, d, zs=-s, friccion=False)['t']
    assert abs(num / exacto - 1) < 2e-3, (num, exacto)
    return exacto, num


CASOS = [
    ('valle DN 6"', [[(0, 100), (300, 118), (500, 130)], [(0, 100), (400, 124)]], 0.1524, 0.0762),
    ('valle DN 3"', [[(0, 100), (250, 112)], [(0, 100), (350, 109)]], 0.0762, 0.0762),
    ('desigual DN 10"', [[(0, 50), (900, 95)], [(0, 50), (200, 58)]], 0.254, 0.1016),
    ('fondo plano DN 4"', [[(0, 20), (60, 20), (300, 35)], [(0, 20), (200, 30)]], 0.1016, 0.1016),
]


def main():
    exacto, num = modelo()
    print(f'modelo sin fricción: {num:.1f} s; exacto {exacto:.1f} s')
    ref = [vaciado(r, D, d, zs=r[0][0][1] - 0.5) for _, r, D, d in CASOS]
    if '--modelo' in sys.argv:
        for (n, r, D, d), x in zip(CASOS, ref):
            y = vaciado(r, D, d, zs=r[0][0][1] - 0.5, n=1000)
            print(n, {k: ([round(i, 3) for i in v] if isinstance(v, list) else round(v, 4)) for k, v in x.items()}, f"n/4: {y['t']:.1f}")
        return 0
    casos = [dict(ramales=[[list(p) for p in q] for q in r], D=D, d=d, C=140, Cd=0.6, longitudDescarga=10,
                  cotaSalida=r[0][0][1] - 0.5) for _, r, D, d in CASOS]
    js = """const m=require('./src/calc/camarasPurga');const c=JSON.parse(process.argv[1]);
    console.log(JSON.stringify({v:c.map(m.vaciarTramo),g:[['aire',0.16],['lodos',0.16]].map(([tipo,De])=>
      m.geometriaCamara({tipo,De,profundidadEje:1.2,eTapa:0.2,eMuro:0.2,eLosa:0.2}))}))"""
    app = json.loads(subprocess.run(['node', '-e', js, json.dumps(casos)], check=True, capture_output=True, text=True).stdout)
    fallas = 0

    def igual(que, a, b, tol):
        nonlocal fallas
        ok = isinstance(a, (int, float)) and abs(a - b) <= tol * abs(b)
        fallas += not ok
        print(f"{'ok   ' if ok else 'FALLA'} {que}: app {a} · referencia {b:.4g}")
    for (n, *_), a, b in zip(CASOS, app['v'], ref):
        igual(f'{n}, tiempo de vaciado (s)', a.get('tiempo'), b['t'], 0.01)
        igual(f'{n}, caudal inicial (m³/s)', a.get('Qinicial'), b['Q0'], 0.005)
        igual(f'{n}, velocidad mínima del primer minuto (m/s)', a.get('vPrimerMinuto'), b['vmin'], 0.02)
    # Cámaras ya diseñadas para una línea DE 160 con el eje a 1.20 m: medidas interiores, hormigón y hormigón pobre.
    for g, (B, H, V, P) in zip(app['g'], [(0.90, 1.25, 1.704, 0.225), (1.00, 1.60, 2.248, 0.256)]):
        for k, b in (('B', B), ('Hint', H), ('hormigon', V), ('hormigonPobre', P)):
            igual(f"cámara {g.get('tipo')}, {k}", g.get(k), b, 0.001)
    print(f'{fallas} fallas')
    return 1 if fallas else 0


sys.exit(main())
