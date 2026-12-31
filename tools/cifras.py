"""Decimales de los documentos (de Claude; Codex no lo modifica). Regla del usuario: dos decimales como máximo.

Un valor menor de 0.1 lleva dos cifras significativas: un n de Manning de 0.014 no se puede leer 0.01.
"""
import math


def decimales(valor, dec):
    """Decimales con que se imprime `valor` si la magnitud pide `dec`."""
    if not valor or not 1e-9 <= abs(valor) < 0.1:
        return min(dec, 2)
    return 1 - math.floor(math.log10(abs(float(f'{valor:.1e}'))))
