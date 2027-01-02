import React from 'react';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { vistasCostos } from '../../../frava-canal/src/costos/graficasCostos';
import { interaccionTorsion } from '../draw/graficasViga';
import { vistasViga } from '../draw/vistasViga';

export default function PanelViga({ tipo, caso, ...props }) {
  const vistas = tipo === 'costos' ? vistasCostos(caso) : vistasViga(tipo, caso);
  if (tipo === 'torsion' && caso.ok) vistas.push({ id: 'curva', etiqueta: 'Interacción', generar: () => interaccionTorsion(caso) });
  return <PanelDiseno {...props} valido={caso.ok} vistas={vistas} />;
}
