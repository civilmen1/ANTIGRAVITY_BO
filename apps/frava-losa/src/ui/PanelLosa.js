import React from 'react';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { mapaIsovalores } from '../../../frava-canal/src/draw/isovalores';
import { idsMapas, mapasLosa } from '../draw/mapasLosa';
import { vistaLosa } from '../draw/planosLosa';
import { vistasLosa, notaVista } from '../draw/vistasLosa';

const nombres = { punzonamiento: 'Mapa', acero: 'Acero', espesor: 'Espesor', momento: 'Momento' };

export default function PanelLosa({ tipo, caso, medidas, ...props }) {
  const vistas = vistasLosa(tipo).map(([id, etiqueta]) => ({
    id, etiqueta, generar: camara => ({
      xml: vistaLosa(caso, id, { ...medidas, ...camara }),
      nota: notaVista(tipo, id, caso.entrada, medidas),
    }),
  }));
  for (const id of idsMapas(tipo)) {
    vistas.push({ id, etiqueta: nombres[id], mapa: true, generar: () => {
      const [mapa] = mapasLosa(tipo, caso, id);
      return { xml: mapaIsovalores(mapa), nota: mapa.nota };
    } });
  }
  return <PanelDiseno {...props} valido={caso.ok} vistas={vistas} />;
}
