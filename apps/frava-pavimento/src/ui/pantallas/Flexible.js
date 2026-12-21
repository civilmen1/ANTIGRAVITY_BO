import React from 'react';
import { Text, View } from 'react-native';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { num } from '../../../../frava-canal/src/draw/controlDocumento';
import { capas, filasFlexible, memoriaFlexibleHtml } from '../../draw/memoriaFlexible';
import CalculoPavimento, { Alternativa, Campos, Cuadro, Diseno, Drenaje, usePavimento } from './CalculoPavimento';

function detalle(r) {
  return <Cuadro ancho={86} filas={[
    ['Capa', 'a', 'm', 'D req. cm', 'D adop. cm', 'SN*'],
    ...r.capas.map((c, i) => [capas[i], num(c.a), num(c.m, 2), num(c.Dreq, 1), num(c.D, 1), num(c.SN)]),
  ]} />;
}

export default function Flexible(props) {
  const { d, cambiar, calculo } = usePavimento('flexible', props.transito);
  return <CalculoPavimento {...props} tipo="flexible" calculo={calculo} filas={filasFlexible}
    memoria={memoriaFlexibleHtml} detalle={detalle}>
    <Text>Ejemplo inicial · Guayaramerín, tramo 1 (GUAY p. 1)</Text>
    <Diseno d={d} cambiar={cambiar} acento={props.acento} />
    <Titulo>Subrasante</Titulo>
    <Alternativa d={d} cambiar={cambiar} claves={['Mr', 'CBR']} acento={props.acento} />
    <Campos d={d} cambiar={cambiar} lista={['redondeo', 'subbaseMin']} />
    <Titulo>Carpeta asfáltica · m = 1</Titulo>
    <Alternativa d={d.carpeta} cambiar={carpeta => cambiar({ ...d, carpeta })} claves={['a', 'E']} acento={props.acento} />
    <Drenaje flexible />
    {['base', 'subbase'].map(k => {
      const capa = { d: d[k], cambiar: v => cambiar({ ...d, [k]: v }) };
      return <View key={k}>
        <Titulo>{k === 'base' ? 'Base' : 'Subbase'}</Titulo>
        <Alternativa {...capa} claves={['E', 'CBR']} acento={props.acento} />
        <Text>Deje a vacío para calcularlo desde el módulo.</Text>
        <Campos {...capa} lista={['a', 'm']} />
      </View>;
    })}
  </CalculoPavimento>;
}
