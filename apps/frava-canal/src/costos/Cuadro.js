import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useTema, E, F } from '../ui/tema';

export function Cuadro({ filas, ancho = 140 }) {
  const { C } = useTema();
  return <ScrollView horizontal style={{ marginBottom: E.medio }}>
    <View>{filas.map((fila, i) => (
      <View key={i} style={{ flexDirection: 'row', backgroundColor: i ? C.blanco : C.tinta }}>
        {fila.map((valor, j) => <Text key={j} style={{ width: j ? ancho : 144, fontFamily: F.textoB,
          color: i ? C.tinta : C.papel, padding: E.pequeno, borderBottomWidth: 1, borderColor: C.linea }}>
          {valor}
        </Text>)}
      </View>
    ))}</View>
  </ScrollView>;
}
