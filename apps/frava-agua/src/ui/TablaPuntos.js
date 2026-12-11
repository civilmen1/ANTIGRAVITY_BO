import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { escribirTexto } from '../../../frava-canal/src/data/almacen';
import { Boton, Campo } from '../../../frava-canal/src/ui/piezas';
import { Mensajes } from '../../../frava-canal/src/ui/pantallas/Resalto';
import { C, F } from '../../../frava-canal/src/ui/tema';
import { BASE, EXTRAS, pegarFilas, tablaCsv } from '../calc/tablaPuntos';

const ANCHOS = [88, 130, 130, 95, 150, 76, 76, 76, 76];
const LINEA = [
  ['1', '8175000.25', '590000.50', '100', 'Captación'],
  ['2', '8175000.25', '590100.50', '98', '', '1'],
  ['3', '8175000.25', '590200.50', '96', '', '2'],
  ['4', '8175000.25', '590300.50', '94', '', '3'],
  ['5', '8175000.25', '590400.50', '92', 'Llegada', '4'],
];
const EJEMPLOS = {
  aduccion: LINEA,
  sanitario: LINEA,
  pluvial: LINEA.map((fila, i) => i < LINEA.length - 1
    ? [...fila, ...Array(BASE.length - fila.length).fill(''), '0,3', '0,6'] : fila),
  red: [
    ['R', '8175000.25', '589900.50', '100', 'Reservorio'],
    ['A', '8175000.25', '590000.50', '80', '', 'R', 'D', '', '', '0,5'],
    ['B', '8175000.25', '590100.50', '80', '', 'A', '', '', '', '0,75'],
    ['C', '8175100.25', '590100.50', '80', '', 'B', '', '', '', '1'],
    ['D', '8175100.25', '590000.50', '80', '', 'C', '', '', '', '0,5'],
  ],
};

export function cambiarCelda(filas, fila, columna, valor) {
  const celdas = filas[fila].slice();
  while (celdas.length <= columna) celdas.push('');
  celdas[columna] = valor;
  return filas.map((actual, i) => i === fila ? celdas : actual);
}

export default function TablaPuntos({ tipo, filas, onChange, tabla, errores = tabla.errores, avisos = tabla.avisos,
  acento, ocupado, pedirDescarga }) {
  const [pegado, setPegado] = useState(null);
  const extras = EXTRAS[tipo];
  const encabezados = [...BASE, ...extras.map(([, etiqueta]) => etiqueta)];
  const filasConError = new Set(errores.map((error) => Number(error.match(/^Fila (\d+):/)?.[1])));
  const longitudes = new Map();
  for (const { b, Lincl } of tabla.tramos) {
    if (!longitudes.has(b)) longitudes.set(b, []);
    longitudes.get(b).push(Lincl.toFixed(2).replace('.', ','));
  }
  const ancho = (i) => ANCHOS[i] ?? 136;
  const agregar = () => onChange([...filas, ['', '', '', '', '', filas.at(-1)?.[0] ?? '']]);
  const eliminar = (i) => Alert.alert('Eliminar punto', `¿Eliminar la fila ${i + 1}?`, [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Eliminar', style: 'destructive', onPress: () => onChange(filas.filter((_, j) => j !== i)) },
  ]);
  const importar = (agregarFilas) => {
    const nuevas = pegarFilas(pegado);
    if (!nuevas.length) return;
    onChange(agregarFilas ? [...filas, ...nuevas] : nuevas);
    setPegado(null);
  };
  const exportar = () => pedirDescarga(() => Sharing.shareAsync(
    escribirTexto(`puntos-${tipo}.csv`, tablaCsv(filas, extras)),
    { mimeType: 'text/csv', dialogTitle: 'Tabla de puntos (CSV)' },
  ), `csv-puntos-${tipo}`);
  return (
    <View>
      <ScrollView horizontal keyboardShouldPersistTaps="handled">
        <View>
          <View style={[s.fila, s.encabezado]}>
            {encabezados.map((etiqueta, i) => <Text key={etiqueta} style={[s.titulo, { width: ancho(i) }]}>{etiqueta}</Text>)}
            <Text style={[s.titulo, s.longitud]}>L. INCLINADA (m)</Text>
            <Text style={[s.titulo, s.acciones]}>Fila</Text>
          </View>
          <ScrollView style={s.cuerpo} nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {filas.map((fila, i) => (
              <View key={i} style={[s.fila, filasConError.has(i + 1) && s.error]}>
                {encabezados.map((etiqueta, j) => {
                  const numerico = (j >= 1 && j <= 3) || (j >= BASE.length && extras[j - BASE.length][0] !== 'via');
                  return <TextInput key={etiqueta} accessibilityLabel={`${etiqueta}, fila ${i + 1}`}
                    value={String(fila[j] ?? '')} onChangeText={(valor) => onChange(cambiarCelda(filas, i, j, valor))}
                    keyboardType={numerico ? 'decimal-pad' : 'default'} autoCorrect={false}
                    style={[s.celda, { width: ancho(j) }]} />;
                })}
                <Text style={[s.texto, s.longitud]}>{longitudes.get(fila[0]?.trim())?.join(' / ') ?? '—'}</Text>
                <View style={s.acciones}><Boton texto="Eliminar" secundario onPress={() => eliminar(i)} /></View>
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
      <View style={s.botones}>
        <Boton texto="Agregar punto" acento={acento} onPress={agregar} />
        <Boton texto="Pegar desde Excel" secundario onPress={() => setPegado('')} />
        <Boton texto="Exportar CSV" secundario deshabilitado={ocupado || !filas.length} onPress={exportar} />
        <Boton texto="Ejemplo" secundario onPress={() => {
          if (!filas.length) onChange(EJEMPLOS[tipo]);
          else Alert.alert('Cargar ejemplo', '¿Reemplazar las filas con el ejemplo?', [
            { text: 'Cancelar', style: 'cancel' }, { text: 'Reemplazar', onPress: () => onChange(EJEMPLOS[tipo]) },
          ]);
        }} />
      </View>
      {pegado !== null && <>
        <Campo etiqueta="Pegar desde Excel" valor={pegado} onChange={setPegado} teclado="default"
          multiline numberOfLines={5} textAlignVertical="top" />
        <View style={s.botones}>
          <Boton texto="Reemplazar filas" acento={acento} deshabilitado={!pegado.trim()} onPress={() => importar(false)} />
          <Boton texto="Agregar filas" secundario deshabilitado={!pegado.trim()} onPress={() => importar(true)} />
          <Boton texto="Cancelar" secundario onPress={() => setPegado(null)} />
        </View>
      </>}
      <Text style={s.texto}>{tabla.puntos.length} puntos · {tabla.tramos.length} tramos</Text>
      <Mensajes mensajes={errores} error />
      <Mensajes mensajes={avisos} />
      <Text style={s.texto}>Una fila por punto. NORTE, ESTE y Z en m. ANT. 1–4: puntos desde los que llega un tramo (sentido del flujo).</Text>
      {tipo === 'red' && <Text style={s.texto}>Escribe "Reservorio" en DESCRIPCIÓN para el nivel mínimo del reservorio (Z)</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderColor: C.linea },
  encabezado: { backgroundColor: C.papel2 },
  cuerpo: { maxHeight: 280 },
  titulo: { color: C.tinta, fontFamily: F.textoB, fontSize: 12, padding: 8 },
  celda: { color: C.tinta, fontFamily: F.texto, minHeight: 46, paddingHorizontal: 8, borderRightWidth: 1, borderColor: C.linea },
  texto: { color: C.gris, fontFamily: F.texto, fontSize: 12, padding: 8 },
  longitud: { width: 140 },
  acciones: { width: 106, paddingHorizontal: 4 },
  error: { borderColor: C.mal, borderWidth: 1 },
  botones: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 6 },
});
