import React from 'react';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { vistasCostos } from '../../../frava-canal/src/costos/graficasCostos';
import { vistasViga } from '../draw/vistasViga';

export default function PanelViga({ tipo, caso, ...props }) {
  return <PanelDiseno {...props} valido={caso.ok} vistas={tipo === 'costos' ? vistasCostos(caso) : vistasViga(tipo, caso)} />;
}
