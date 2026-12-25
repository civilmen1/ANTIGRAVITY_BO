import React from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { C, R } from './tema';

export default function Distribucion({ datos, dibujo, children }) {
  const { width } = useWindowDimensions();
  const amplia = width >= 900;
  const entradas = <View style={s.datos}>{datos}</View>;
  if (!amplia) {
    return <ScrollView contentContainerStyle={s.columna} keyboardShouldPersistTaps="handled">
      {dibujo}
      {entradas}
      {children}
    </ScrollView>;
  }
  return <View style={s.columnas}>
    <ScrollView style={s.izquierda} contentContainerStyle={s.columna} keyboardShouldPersistTaps="handled">
      {entradas}
    </ScrollView>
    <ScrollView style={s.derecha} contentContainerStyle={s.columna} keyboardShouldPersistTaps="handled">
      {dibujo}
      {children}
    </ScrollView>
  </View>;
}

const s = StyleSheet.create({
  columnas: { flex: 1, flexDirection: 'row', width: '100%', maxWidth: 1160, alignSelf: 'center' },
  izquierda: { flex: 5 },
  derecha: { flex: 6 },
  columna: { padding: 16, paddingBottom: 40 },
  datos: { borderRadius: R.grande, borderColor: C.linea, borderWidth: 1, padding: 16, backgroundColor: C.blanco },
});
