import { vistasCostos } from '../../../frava-canal/src/costos/graficasCostos';
import React from 'react';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { mapaIsovalores } from '../../../frava-canal/src/draw/isovalores';
import { idsMapas, mapasMuro } from '../draw/mapasMuro';
import { vistaMuro } from '../draw/planosMuro';

const nombres = { agua: 'Agua', '3d': '3D', planta: 'Planta', perfil: 'Perfil', uso: 'Uso', deslizamiento: 'Desliz.',
  acero: 'Acero', cortante: 'Cortante', centros: 'Centros', resistencia: 'Resistencia' };

export default function PanelMuro({ tipo, caso, ...props }) {
  if (tipo === 'costos') return <PanelDiseno {...props} valido={caso.ok} vistas={vistasCostos(caso)} />;
  const vistas = (['talud', 'circulo'].includes(tipo) ? ['3d', 'perfil'] : ['3d', 'planta', 'perfil'])
    .map(id => ({ id, etiqueta: nombres[id], generar: opciones => vistaMuro(tipo, caso, id, opciones) }));
  if (caso?.resultado?.agua) vistas.push({ id: 'presiones', etiqueta: 'Presiones',
    generar: () => vistaMuro(tipo, caso, 'presiones') });
  for (const id of idsMapas(tipo, caso?.resultado)) vistas.push({
    id, mapa: true, etiqueta: nombres[id],
    generar() {
      const [mapa] = mapasMuro(tipo, caso, id);
      return { xml: mapaIsovalores(mapa), nota: mapa.nota };
    },
  });
  return <PanelDiseno {...props} valido={caso?.ok} vistas={vistas} />;
}
