#!/usr/bin/env python3
"""Validador independiente (Claude) de los íconos de las diez apps (tarea 141). Codex no lo modifica.
Fuente de cada ícono: web/inicio/<app>.png (Antigravity). Uso, desde cualquier carpeta: python3 validar_iconos.py [carpeta apps]

  · assets/icon.png: 1024 × 1024, RGB sin transparencia, igual a la fuente salvo el escalado.
  · assets/adaptive-icon.png: 1024 × 1024, RGBA. Sobre el fondo #14130F de app.json, el dibujo completo de la fuente, centrado y dentro
    de la zona segura de Android (círculo de 66/108 del lado: radio 313 px), sin quedar pequeño (radio mínimo 265 px).
  · assets/splash.png no cambia.
"""
import hashlib
import json
import math
import os
import sys

from PIL import Image, ImageChops, ImageStat

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(AQUI)))
APPS = ['agua', 'canal', 'vial', 'pavimento', 'muro', 'zapata', 'columna', 'viga', 'losa', 'mezclas']
FONDO = (0x14, 0x13, 0x0F)
SPLASH = 'f9626a4a80c4d50e6f4f7b7b508e374a'
fallas = []


def falla(m):
    fallas.append(m)
    print('FALLA', m)


def mascara(img):
    """Blanco donde la imagen se aparta del fondo."""
    r, g, b = ImageChops.difference(img, Image.new('RGB', img.size, FONDO)).split()
    return ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v > 40 else 0)


def radio(m):
    n, p = m.size[0], m.load()
    return max((math.hypot(x + .5 - n / 2, y + .5 - n / 2) for y in range(n) for x in range(n) if p[x, y]), default=0)


def distancia(a, b):
    """Diferencia media por canal entre dos dibujos, recortados a su contorno y llevados al mismo tamaño."""
    cortes = [i.crop(mascara(i).getbbox()).resize((256, 256), Image.LANCZOS) for i in (a, b)]
    return sum(ImageStat.Stat(ImageChops.difference(*cortes)).mean) / 3


def revisar(app, carpeta):
    assets = os.path.join(carpeta, f'frava-{app}', 'assets')
    fuente = Image.open(os.path.join(RAIZ, 'web', 'inicio', f'{app}.png')).convert('RGB')
    icono = Image.open(os.path.join(assets, 'icon.png'))
    if icono.size != (1024, 1024) or icono.mode != 'RGB':
        falla(f'{app}: icon.png es {icono.size} {icono.mode}; debe ser 1024 × 1024 RGB')
    icono = icono.convert('RGB')
    dif = sum(ImageStat.Stat(ImageChops.difference(icono.resize((512, 512), Image.LANCZOS), fuente.resize((512, 512), Image.LANCZOS))).mean) / 3
    if dif > 1.5:
        falla(f'{app}: icon.png no es web/inicio/{app}.png (diferencia media {dif:.1f})')
    frente = Image.open(os.path.join(assets, 'adaptive-icon.png'))
    if frente.size != (1024, 1024) or frente.mode != 'RGBA':
        falla(f'{app}: adaptive-icon.png es {frente.size} {frente.mode}; debe ser 1024 × 1024 RGBA')
        return
    plano = Image.new('RGBA', frente.size, FONDO + (255,))
    plano.alpha_composite(frente)
    plano = plano.convert('RGB')
    m = mascara(plano)
    if not m.getbbox():
        falla(f'{app}: adaptive-icon.png está vacío')
        return
    r = radio(m)
    if not 265 <= r <= 314:
        falla(f'{app}: el dibujo adaptable llega a {r:.0f} px del centro; debe quedar entre 265 y 313')
    if distancia(plano, fuente) > 6:
        falla(f'{app}: adaptive-icon.png no tiene el dibujo de web/inicio/{app}.png (diferencia {distancia(plano, fuente):.1f})')
    conf = json.load(open(os.path.join(carpeta, f'frava-{app}', 'app.json'), encoding='utf-8'))['expo']
    fondo = conf['android']['adaptiveIcon']['backgroundColor']
    if fondo.upper() != '#14130F':
        falla(f'{app}: el fondo adaptable es {fondo}; debe seguir en #14130F')
    if hashlib.md5(open(os.path.join(assets, 'splash.png'), 'rb').read()).hexdigest() != SPLASH:
        falla(f'{app}: splash.png cambió')


def main():
    carpeta = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, 'apps')
    for app in APPS:
        revisar(app, carpeta)
    for archivo in ('icon.png', 'adaptive-icon.png'):
        huellas = {hashlib.md5(open(os.path.join(carpeta, f'frava-{a}', 'assets', archivo), 'rb').read()).hexdigest() for a in APPS}
        if len(huellas) != len(APPS):
            falla(f'{archivo}: solo hay {len(huellas)} íconos distintos para {len(APPS)} apps')
    print(f'{len(fallas)} fallas')
    sys.exit(1 if fallas else 0)


if __name__ == '__main__':
    main()
