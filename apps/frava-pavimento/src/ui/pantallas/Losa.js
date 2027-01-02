import { Texto, Interruptor } from '../../../../frava-canal/src/ui/piezas';
import React from 'react';
import { View } from 'react-native';
import { alabeo, fatiga } from '../datos';
import { filasLosa, memoriaLosaHtml } from '../../draw/memoriaLosa';
import CalculoPavimento, { Campos, useLosa } from './CalculoPavimento';

function SeccionOpcional({ titulo, valores, datos }) {
  const { d, cambiar } = datos;
  const claves = Object.keys(valores);
  const activa = claves[0] in d;
  return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Texto>{titulo}</Texto>
      <Interruptor accessibilityLabel={titulo} value={activa} onValueChange={usar => {
        const nuevo = { ...d };
        if (usar) Object.assign(nuevo, valores);
        else claves.forEach(k => delete nuevo[k]);
        cambiar(nuevo);
      }} />
    </View>
    {activa && <Campos {...datos} lista={claves} />}
  </>;
}

export default function Losa(props) {
  const datos = useLosa('losa', props);
  return <CalculoPavimento {...props} {...datos} filas={filasLosa} memoria={memoriaLosaHtml}>
    <Campos {...datos} lista={['h', 'E', 'nu', 'k', 'P', 'a']} />
    <SeccionOpcional titulo="Alabeo térmico" valores={alabeo} datos={datos} />
    <SeccionOpcional titulo="Fatiga PCA" valores={fatiga} datos={datos} />
  </CalculoPavimento>;
}
