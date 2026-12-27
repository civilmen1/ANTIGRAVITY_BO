import React from 'react';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { vistasViga } from '../draw/vistasViga';

export default function PanelViga({ tipo, caso, ...props }) {
  return <PanelDiseno {...props} valido={caso.ok} vistas={vistasViga(tipo, caso)} />;
}
