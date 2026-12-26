import React from 'react';
import { View } from 'react-native';
import { laminaJuntas } from '../menu';
import LaminaJuntas from './LaminaJuntas';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { filasJuntas, memoriaJuntasHtml } from '../../draw/memoriaJuntas';
import CalculoPavimento, { Campos, SelectorEditable, useLosa } from './CalculoPavimento';

export default function Juntas(props) {
  const [vista, elegir] = React.useState('juntas');
  React.useEffect(() => {
    if (props.rigido?.origen) elegir('juntas');
  }, [props.rigido]);
  return <View style={{ flex: 1 }}>
    <Opciones opciones={[['juntas', 'Memoria'], [laminaJuntas.id, laminaJuntas.titulo]]}
      valor={vista} onChange={elegir} acento={props.acento} />
    <View style={{ flex: 1, display: vista === 'juntas' ? 'flex' : 'none' }}>
      <MemoriaJuntas {...props} />
    </View>
    <View style={{ flex: 1, display: vista === laminaJuntas.id ? 'flex' : 'none' }}>
      <LaminaJuntas {...props} />
    </View>
  </View>;
}

function MemoriaJuntas(props) {
  const datos = useLosa('juntas', props);
  const { d, cambiar } = datos;
  return <CalculoPavimento {...props} {...datos} filas={filasJuntas} memoria={memoriaJuntasHtml}>
    <Campos {...datos} lista={['h', 'E', 'nu', 'k', 'L']} />
    <Titulo>Base · MAR p. 38</Titulo>
    <Opciones opciones={[['granular', 'Granular'], ['estabilizada', 'Estabilizada']]} valor={d.base}
      acento={props.acento} onChange={base => cambiar({ ...d, base })} />
    <Campos {...datos} lista={['dT']} />
    <SelectorEditable datos={datos} campo="alphaT" titulo="Agregado grueso · αt en µm/m/°C · MAR p. 17"
      opciones={[[11.9, 'Cuarzo 11,9'], [11.7, 'Arenisca 11,7'], [10.8, 'Grava 10,8'],
        [9.5, 'Granito 9,5'], [8.6, 'Basalto 8,6'], [6.8, 'Caliza 6,8']]} />
    <SelectorEditable datos={datos} campo="epsilon" titulo="Tracción indirecta en kPa y retracción ε · MAR p. 38"
      opciones={[[0.0008, '≤ 2068 · 0,00080'], [0.0006, '2758 · 0,00060'], [0.00045, '3447 · 0,00045'],
        [0.0003, '4137 · 0,00030'], [0.0002, '≥ 4826 · 0,00020']]} />
    <Campos {...datos} lista={['gammaC', 'f']} />
  </CalculoPavimento>;
}
