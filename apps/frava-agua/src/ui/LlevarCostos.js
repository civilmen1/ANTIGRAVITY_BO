import React, { useState } from 'react';
import { Boton, Campo, Texto } from '../../../frava-canal/src/ui/piezas';
import { alternativaAgua, leerAncho } from './datosCostos';

export default function LlevarCostos({ tipo, datos, r, comparar }) {
  const [texto, cambiar] = useState(null);
  const { ancho, error } = leerAncho(texto);
  return <>
    {tipo !== 'red' && <>
      {texto === null
        ? <Boton texto="Ancho de zanja (m) · opcional" onPress={() => cambiar('')} />
        : <Campo etiqueta="Ancho de zanja" unidad="m" valor={texto} onChange={cambiar} autoFocus />}
      <Texto>Dato del proyectista. Sin él no se calcula la excavación.</Texto>
    </>}
    {error && <Texto>{error}</Texto>}
    <Boton texto="Llevar a la comparación económica" deshabilitado={!r.ok || !!error} onPress={() => {
      const alternativa = alternativaAgua(tipo, datos, r, ancho);
      comparar(alternativa.origen, alternativa);
    }} />
  </>;
}
