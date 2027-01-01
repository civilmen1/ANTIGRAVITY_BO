import React from 'react';
import { Boton } from '../../../frava-canal/src/ui/piezas';

export default function LlevarCostos({ alternativa, comparar }) {
  return <Boton texto="Llevar a la comparación económica" deshabilitado={!alternativa}
    onPress={() => comparar(alternativa.origen, alternativa)} />;
}
