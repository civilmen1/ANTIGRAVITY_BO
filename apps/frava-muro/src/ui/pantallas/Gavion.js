import React from 'react';
import { View } from 'react-native';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { E } from '../../../../frava-canal/src/ui/tema';
import { memoriaGavionHtml } from '../../draw/memoriaGavion';
import { campos, inicial } from '../datos';
import CalculoMuro from './CalculoMuro';

function Hiladas({ filas, editar }) {
  return <>
    <Titulo>Hiladas desde la base · m</Titulo>
    <Texto>El desfase se mide desde el frente de la primera hilada.</Texto>
    {filas.map((h, i) => <View key={i} style={{ flexDirection: 'row', gap: E.pequeno, alignItems: 'center' }}>
      <Texto>{i + 1}</Texto>
      {['ancho', 'alto', 'desfase'].map(k => <View key={k} style={{ flex: 1 }}>
        <Campo etiqueta={campos[k][0]} valor={String(h[k])} editable={i !== 0 || k !== 'desfase'}
          onChange={v => editar(filas.map((fila, j) => i === j ? { ...fila, [k]: v } : fila))} />
      </View>)}
    </View>)}
    <Boton texto="Agregar hilada" secundario onPress={() => editar([...filas, { ...filas[filas.length - 1] }])} />
    <Boton texto="Quitar última hilada" secundario deshabilitado={filas.length === 1} onPress={() => editar(filas.slice(0, -1))} />
  </>;
}

export default function Gavion(props) {
  return <CalculoMuro {...props} tipo="gavion" memoria={memoriaGavionHtml}>
    {({ d, inputs, cambiar, set }) => {
      const { gammaGavion, gammaPiedra, porosidad, ...resto } = d;
      const directo = gammaGavion != null;
      return <>
        <Hiladas filas={d.hiladas} editar={set('hiladas')} />
        {inputs('alfa', 'delta', 'Pu')}
        <Titulo>Peso unitario del gavión</Titulo>
        <Opciones opciones={[[false, 'Piedra y porosidad'], [true, 'Peso directo']]} acento={props.acento}
          valor={directo} onChange={v => {
            if (v !== directo) cambiar(v ? { ...resto, gammaGavion: '' }
              : { ...resto, gammaPiedra: inicial.gavion.gammaPiedra, porosidad: inicial.gavion.porosidad });
          }} />
        {directo ? inputs('gammaGavion') : inputs('gammaPiedra', 'porosidad')}
      </>;
    }}
  </CalculoMuro>;
}
