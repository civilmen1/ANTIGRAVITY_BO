import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { OBRAS } from './menu';
import IconoObra from './iconos';
import { C, E, F, R, sombra } from './tema';

export default function Inicio({ version, proyecto, depto, acento, ultimas, onAbrir, onCambiarDepto, obras = OBRAS, marca = 'FRAVA Canal', trazos }) {
  const grupos = [...new Set(obras.map(({ grupo }) => grupo))];
  const { width } = useWindowDimensions();
  const columnas = width >= 600 ? 4 : 3;
  const anchoBaldosa = Math.max(96, Math.floor((width - 2 * E.pequeno - (columnas - 1) * E.pequeno) / columnas));

  const baldosas = (obras) => (
    <View style={s.grilla}>
      {obras.map(({ id, titulo, descripcion, entregables }) => (
        <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${titulo}. ${descripcion}`}
          onPress={() => onAbrir(id)}
          onLongPress={() => Alert.alert(titulo, `${descripcion}\n\n${entregables.join(' · ')}`)}
          style={({ pressed }) => [s.baldosa, { width: anchoBaldosa }, pressed && s.presionada]}>
          <View style={s.icono}><IconoObra id={id} color={acento} trazos={trazos} /></View>
          <Text numberOfLines={2} style={s.titulo}>{titulo}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <ScrollView contentContainerStyle={s.contenido}>
      <View style={s.cabecera}>
        <View style={s.identidad}>
          <Text accessibilityRole="header" style={s.marca}>{marca}</Text>
          <Text style={s.version}>v{version}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Cambiar departamento. ${depto}`}
          style={s.departamento} onPress={onCambiarDepto}>
          <Text style={[s.titulo, s.deptoTxt]}>{depto} ▾</Text>
        </Pressable>
      </View>
      <Text style={s.proyecto}>Proyecto · {proyecto}</Text>
      <View style={[s.franja, { backgroundColor: acento }]} />
      {ultimas.length > 0 && (
        <View style={s.grupo}>
          <Text accessibilityRole="header" style={s.encabezado}>Continuar</Text>
          {baldosas(ultimas.map((id) => obras.find((obra) => obra.id === id)).filter(Boolean))}
        </View>
      )}
      {grupos.map((grupo) => (
        <View key={grupo} style={s.grupo}>
          <Text accessibilityRole="header" style={s.encabezado}>{grupo}</Text>
          {baldosas(obras.filter((obra) => obra.grupo === grupo))}
        </View>
      ))}
      <Text style={s.pie}>Unidades SI · Fuentes citadas en cada memoria</Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { paddingHorizontal: E.pequeno, paddingVertical: E.amplio },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: E.pequeno },
  identidad: { flex: 1 },
  marca: { fontFamily: F.display, fontSize: 22, color: C.tinta },
  version: { fontFamily: F.mono, fontSize: 12, color: C.gris },
  departamento: {
    minHeight: 44, justifyContent: 'center', borderRadius: R.medio,
    paddingHorizontal: E.medio, backgroundColor: C.papel2,
  },
  deptoTxt: { color: C.gris },
  proyecto: { fontFamily: F.texto, fontSize: 14, color: C.tinta, marginTop: E.medio },
  franja: { width: 48, height: E.minimo, marginTop: E.medio, borderRadius: R.pequeno },
  grupo: { marginTop: E.amplio },
  encabezado: { fontFamily: F.textoB, fontSize: 17, color: C.tinta, marginBottom: E.pequeno },
  grilla: { flexDirection: 'row', gap: E.pequeno },
  baldosa: {
    minHeight: 96, alignItems: 'center', justifyContent: 'center', gap: E.minimo,
    padding: E.minimo, borderWidth: 1, borderColor: C.linea, borderRadius: R.grande,
    backgroundColor: C.blanco, ...sombra,
  },
  presionada: { backgroundColor: C.papel2 },
  icono: {
    width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.papel2,
  },
  titulo: { fontFamily: F.textoB, fontSize: 13, color: C.tinta, textAlign: 'center' },
  pie: { fontFamily: F.texto, fontSize: 12, color: C.gris, marginTop: E.amplio },
});
