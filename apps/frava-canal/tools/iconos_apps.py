#!/usr/bin/env python3
"""Genera los íconos de las apps desde los originales de la portada."""
from pathlib import Path

from PIL import Image, ImageChops

RAIZ = Path(__file__).resolve().parents[3]
APPS = ('agua', 'canal', 'vial', 'pavimento', 'muro', 'zapata', 'columna', 'viga', 'losa', 'mezclas')
LADO = 1024
# A esta escala los dibujos de la portada ocupan radios de 280 a 310 px (máximo 313).
FRENTE = 640
MARGEN = (LADO - FRENTE) // 2


def generar(app):
    destino = RAIZ / 'apps' / f'frava-{app}' / 'assets'
    with Image.open(RAIZ / 'web' / 'inicio' / f'{app}.png') as original:
        fuente = original.convert('RGB')
    fuente.resize((LADO, LADO), Image.Resampling.LANCZOS).save(destino / 'icon.png')

    dibujo = fuente.resize((FRENTE, FRENTE), Image.Resampling.LANCZOS)
    # Quitar solo el fondo exacto conserva el suavizado de los bordes sobre #14130F.
    fondo = Image.new('RGB', dibujo.size, '#14130F')
    r, g, b = ImageChops.difference(dibujo, fondo).split()
    mascara = ImageChops.lighter(ImageChops.lighter(r, g), b).point(lambda v: 255 if v else 0)
    adaptable = Image.new('RGBA', (LADO, LADO))
    adaptable.paste(dibujo, (MARGEN, MARGEN), mascara)
    adaptable.save(destino / 'adaptive-icon.png')


if __name__ == '__main__':
    for app in APPS:
        generar(app)
