import { cuadroControles } from '../../../../frava-canal/src/draw/controlDocumento';
import React from 'react';
import { useTema, F } from '../../../../frava-canal/src/ui/tema';
import { Campo, Titulo, Texto } from '../../../../frava-canal/src/ui/piezas';
import { controlesTransversal, filasTransversal, memoriaTransversalHtml } from '../../draw/memoriaTransversal';
import { campos } from '../datos';
import CalculoColumna from './CalculoColumna';

export default function Transversal(props) {
  const { C } = useTema();
  return <CalculoColumna {...props} tipo="transversal" memoria={memoriaTransversalHtml} filas={filasTransversal}
    detalle={(r, entrada) => <>
      <Titulo>Verificaciones</Titulo>
      <Texto>Calculado · Límite</Texto>
      {cuadroControles(controlesTransversal(entrada, r)).slice(1).map(([nombre, valor, limite, estado, uso]) =>
        <React.Fragment key={nombre}>
          <Titulo>{nombre}</Titulo>
          <Texto>{valor} · {limite.replace(/^≥ /, 'mínimo ').replace(/^≤ /, 'máximo ')}</Texto>
          <Texto style={{ color: estado === 'Cumple' ? C.ok : C.mal, fontFamily: F.textoB }}>
            {estado}{uso && uso !== '—' ? ' · Uso ' + uso : ''}
          </Texto>
        </React.Fragment>)}
    </>}>
    {({ inputs, d, set }) => <>
      {inputs('diametroLongitudinal', 'diametroTransversal')}
      {d.refuerzoTransversal === 'espiral' ? <>
        <Campo etiqueta={campos.paso[0]} unidad={campos.paso[1]} valor={String(d.separacion)} onChange={set('separacion')} />
        {inputs('fc', 'fyt', 'recubrimiento')}
      </> : inputs('separacion')}
    </>}
  </CalculoColumna>;
}
