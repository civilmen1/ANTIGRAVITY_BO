import React from 'react';
import { vistasCostos } from '../../../frava-canal/src/costos/graficasCostos';
import { PanelDiseno } from '../../../frava-canal/src/ui/panelEsquema';
import { mapaIsovalores } from '../../../frava-canal/src/draw/isovalores';
import { mapasLosa, idsMapas, mapasZapata } from '../draw/mapasZapata';
import { vistaZapata } from '../draw/planosZapata';

const nombres = { presion: 'Presión', bulbo: 'Bulbo', uso: 'Uso', capacidad: 'Capacidad', reacciones: 'Reacciones' };

export default function PanelZapata({ tipo, caso, ...props }) {
  if (tipo === 'costos') return <PanelDiseno {...props} valido={caso.ok} vistas={vistasCostos(caso)} />;
  const vistas = [
    { id: '3d', etiqueta: '3D', generar: opciones => vistaZapata(caso, '3d', opciones) },
    ...(tipo === 'pilote' ? [] : [{ id: 'planta', etiqueta: 'Planta', generar: () => vistaZapata(caso, 'planta') }]),
    { id: 'perfil', etiqueta: 'Perfil', generar: () => vistaZapata(caso, 'perfil') },
    ...idsMapas(tipo).map(id => ({
      id, mapa: true, etiqueta: nombres[id] ?? mapasLosa[id][0],
      generar: () => {
        const [mapa] = mapasZapata(tipo, caso, id);
        return { xml: mapaIsovalores(mapa), nota: mapa.nota };
      },
    })),
  ];
  return <PanelDiseno {...props} valido={caso?.ok} vistas={vistas} />;
}
