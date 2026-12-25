import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Texto, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { useTema, papelDibujo, E, F, R } from '../../../../frava-canal/src/ui/tema';
import { esquemaBordes, leyenda, memoriaPanelHtml, resumenPanel } from '../../draw/memoriaPanel';
import CalculoLosa from './CalculoLosa';

const casos = Array.from({ length: 9 }, (_, i) => i + 1);

function resumenPantalla(d, r) {
  const { filas, controles } = resumenPanel(d, r);
  return { controles, filas: filas.map(([nombre, valor, unidad]) =>
    nombre.startsWith('Separación ') && valor !== '—'
      ? [nombre, 'Ø' + d.diametro + ' c/' + valor, unidad] : [nombre, valor, unidad]) };
}

export default function Panel(props) {
  const { C } = useTema();
  return <CalculoLosa {...props} tipo="panel" memoria={memoriaPanelHtml} resumen={resumenPantalla}>
    {({ d, inputs, set }) => <>
      {inputs('la', 'lb', 'h')}
      <Titulo>Caso de bordes</Titulo>
      <Texto>lb horizontal, la vertical. {leyenda}</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {casos.map(caso => <Pressable key={caso} accessibilityRole="button" accessibilityState={{ selected: d.caso === caso }} aria-pressed={d.caso === caso}
          onPress={() => set('caso')(caso)} style={{ width: '31%', alignItems: 'center', paddingVertical: E.pequeno,
            marginTop: E.pequeno, borderRadius: R.pequeno, borderWidth: 1, borderColor: d.caso === caso ? C.agua : C.linea,
            backgroundColor: d.caso === caso ? C.aguaClara : C.blanco }}>
          <SvgXml style={papelDibujo} xml={esquemaBordes(caso)} width="85%" height={50} />
          <Text style={{ fontFamily: F.textoB, color: C.tinta }}>Caso {caso}</Text>
        </Pressable>)}
      </View>
      <Titulo>Materiales y armado</Titulo>
      {inputs('fc', 'fy', 'recubrimiento', 'diametro')}
      <Titulo>Cargas y factores</Titulo>
      {inputs('pesoHormigon', 'cargaMuerta', 'cargaViva', 'factorMuerta', 'factorViva')}
    </>}
  </CalculoLosa>;
}
