import React from 'react';
import { vistasCostos } from '../../../frava-canal/src/costos/graficasCostos';
import { Boton } from '../../../frava-canal/src/ui/piezas';
import { alternativaLosa } from './datosCostos';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { mapaIsovalores } from '../../../frava-canal/src/draw/isovalores';
import { idsMapas, mapasLosa } from '../draw/mapasLosa';
import { flexionPanel } from '../draw/graficasLosa';
import { vistaLosa } from '../draw/planosLosa';
import { vistasLosa, notaVista } from '../draw/vistasLosa';

const nombres = { punzonamiento: 'Mapa', acero: 'Acero', espesor: 'Espesor', momento: 'Momento' };

export default function PanelLosa({ tipo, caso, medidas, ...props }) {
  if (tipo === 'costos') return <PanelDiseno {...props} valido={caso.ok} vistas={vistasCostos(caso)} />;
  const vistas = vistasLosa(tipo).map(([id, etiqueta]) => ({
    id, etiqueta, generar: camara => ({
      xml: vistaLosa(caso, id, { ...medidas, ...camara }),
      nota: notaVista(tipo, id, caso.entrada, medidas, caso.resultado?.esquinas),
    }),
  }));
  if (caso.resultado?.esquinas) {
    vistas.push({ id: 'flexion', etiqueta: 'Flexión', mapa: true, generar: () => flexionPanel(caso.resultado) });
  }
  for (const id of idsMapas(tipo)) {
    vistas.push({ id, etiqueta: nombres[id], mapa: true, generar: () => {
      const [mapa] = mapasLosa(tipo, caso, id);
      return { xml: mapaIsovalores(mapa), nota: mapa.nota };
    } });
  }
  return <PanelDiseno {...props} valido={caso.ok} vistas={vistas} />;
}

export function BotonCostos({ tipo, caso, ancho, extension, modelo, comparar }) {
  return <Boton texto="Llevar a la comparación económica" deshabilitado={!caso.ok}
    onPress={() => {
      const alternativa = alternativaLosa(tipo, caso, ancho, extension, modelo);
      comparar(alternativa.origen, alternativa);
    }} />;
}
