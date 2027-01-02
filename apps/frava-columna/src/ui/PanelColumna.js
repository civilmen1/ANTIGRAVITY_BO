import React from 'react';
import { vistasCostos } from '../../../frava-canal/src/costos/graficasCostos';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { mapaIsovalores } from '../../../frava-canal/src/draw/isovalores';
import { idsMapas, mapasColumna } from '../draw/mapasColumna';
import { vistaColumna } from '../draw/planosColumna';

const nombres = { '3d': '3D', planta: 'Planta', perfil: 'Perfil', interaccion: 'P–M',
  jerarquia: 'ΣMnc/ΣMnb', biaxial: 'Biaxial', amplificacion: 'Factor δ', separacion: 'Separación', uso: 'Uso' };

export default function PanelColumna({ tipo, caso, ...props }) {
  if (tipo === 'costos') return <PanelDiseno {...props} valido={caso.ok} vistas={vistasCostos(caso)} />;
  const vistas = (tipo === 'esbeltez' ? ['3d', 'perfil'] : ['3d', 'planta', 'perfil']).map(id => ({
    id, etiqueta: nombres[id], generar: opciones => vistaColumna(tipo, caso, id, opciones),
  }));
  if (tipo === 'nudo') vistas.push({ id: 'seccion', etiqueta: 'Sección', generar: () => vistaColumna(tipo, caso, 'seccion') });
  if (caso.resultado?.cumpleParedes !== false) {
    for (const id of idsMapas(tipo)) vistas.push({
      id, etiqueta: nombres[id], mapa: true,
      generar: () => {
        const [mapa] = mapasColumna(tipo, caso, id);
        return { xml: mapaIsovalores(mapa), nota: mapa.nota };
      },
    });
  }
  return <PanelDiseno {...props} valido={caso.ok} vistas={vistas} />;
}
