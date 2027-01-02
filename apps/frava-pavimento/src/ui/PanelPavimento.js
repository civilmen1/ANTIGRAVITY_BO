import { vistasCostos } from '../../../frava-canal/src/costos/graficasCostos';
import React from 'react';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { mapaIsovalores } from '../../../frava-canal/src/draw/isovalores';
import { mapas, mapasPavimento } from '../draw/mapasPavimento';
import { idsVistas, vistaPavimento } from '../draw/vistasPavimento';
import { graficasPavimento, curvasK } from '../draw/graficasPavimento';

const nombres = { '3d': '3D', planta: 'Planta', perfil: 'Perfil' };

export default function PanelPavimento({ tipo, caso, ...props }) {
  if (tipo === 'costos') return <PanelDiseno {...props} valido={caso.ok} vistas={vistasCostos(caso)} />;
  const pendiente = tipo === 'mecanicista' && !caso.resultado?.minima;
  const vistas = idsVistas(tipo, caso.resultado).map(id => ({
    id, etiqueta: nombres[id], generar: camara => vistaPavimento(tipo, caso, id, camara),
  }));
  for (const [id, [etiqueta]] of Object.entries(mapas[tipo] ?? {})) {
    vistas.push({ id, etiqueta, mapa: true, generar: () => {
      if (pendiente) return null;
      const [m] = mapasPavimento(tipo, caso, id);
      return { xml: mapaIsovalores(m), nota: m.nota };
    } });
  }
  const curvas = {
    mecanicista: [['dano', 'Daño'], ['ez', 'εz'], ['sz', 'σz']],
    flexible: curvasK(caso.resultado).map(([id, nombre]) => [id, 'E–θ ' + nombre]),
    transito: [['flota', 'Vehículos'], ['anual', 'Acumulado']],
  };
  for (const [id, etiqueta] of curvas[tipo] ?? []) {
    vistas.push({ id, etiqueta, generar: () => pendiente ? null : graficasPavimento(tipo, caso.entrada, caso.resultado, null, id)[0] });
  }
  return <PanelDiseno {...props} valido={caso.ok} vistas={vistas} />;
}
