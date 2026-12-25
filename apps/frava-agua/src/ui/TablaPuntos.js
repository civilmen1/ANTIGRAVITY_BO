import React, { useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { strFromU8 } from 'fflate';
import { compartir } from '../../../frava-canal/src/data/compartir';
import { escribirTexto } from '../../../frava-canal/src/data/almacen';
import { Boton, Campo } from '../../../frava-canal/src/ui/piezas';
import { Mensajes } from '../../../frava-canal/src/ui/pantallas/Resalto';
import { useTema, crearEstilos, F } from '../../../frava-canal/src/ui/tema';
import { EXTRAS, encabezadosTabla, esColumnaNumerica, filasTexto, ordenarColumnas, tablaCsv, tablaTsv } from '../calc/tablaPuntos';
import { EJEMPLOS, plantillaCsv, plantillaXlsx } from '../calc/plantillas';
import { leerXlsx } from '../calc/xlsx';
import { escribirBytes, leerBytes } from '../data/archivos';

const ANCHOS = [88, 130, 130, 95, 150, 76, 76, 76, 76];
const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MIME_CSV = 'text/csv';

export function cambiarCelda(filas, fila, columna, valor) {
  const celdas = filas[fila].slice();
  while (celdas.length <= columna) celdas.push('');
  celdas[columna] = valor;
  return filas.map((actual, i) => i === fila ? celdas : actual);
}

export default function TablaPuntos({ tipo, filas, onChange, tabla, errores = tabla.errores, avisos = tabla.avisos,
  acento, ocupado, pedirDescarga }) {
  const { s } = useTema(estilos);
  const [previa, setPrevia] = useState(null);
  const [leyendo, setLeyendo] = useState(false);
  const extras = EXTRAS[tipo];
  const encabezados = encabezadosTabla(extras);
  const revision = previa && ordenarColumnas(previa.filas ?? filasTexto(previa.texto ?? ''), tipo);
  const puedeImportar = !!revision?.filas.length && !revision.errores.length;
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
  const aplicarImportacion = (agregarFilas) => {
    if (!puedeImportar) return;
    onChange(agregarFilas ? [...filas, ...revision.filas] : revision.filas);
    setPrevia(null);
  };
  const copiar = async () => {
    try {
      const copiado = await Clipboard.setStringAsync(tablaTsv(filas, extras));
      if (!copiado) throw new Error('El portapapeles no está disponible.');
      Alert.alert('Tabla copiada: pégala en Excel');
    } catch (error) {
      Alert.alert('No se pudo copiar la tabla', error.message);
    }
  };
  const pegarPortapapeles = async () => {
    setLeyendo(true);
    try {
      setPrevia({ origen: 'Portapapeles', texto: await Clipboard.getStringAsync() });
    } catch {
      setPrevia({ origen: 'Portapapeles', texto: '', avisos: ['No se pudo leer el portapapeles. Usa Pegar texto.'] });
    } finally {
      setLeyendo(false);
    }
  };
  const importarArchivo = async () => {
    setLeyendo(true);
    try {
      const { canceled, assets } = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        type: [MIME_XLSX, MIME_CSV, 'text/*', 'application/csv', 'application/vnd.ms-excel'],
      });
      if (canceled) return;
      const { uri, name, file } = assets[0];
      const bytes = file ? new Uint8Array(await file.arrayBuffer()) : await leerBytes(uri);
      const origen = `Archivo ${name}`;
      if (/\.xlsx?$/i.test(name) || (bytes[0] === 80 && bytes[1] === 75)) {
        const { filas: datos, hoja, avisos: avisosXlsx } = leerXlsx(bytes);
        setPrevia({ origen: `${origen} · hoja ${hoja}`, filas: datos, avisos: avisosXlsx });
      } else setPrevia({ origen, filas: filasTexto(strFromU8(bytes)) });
    } catch (error) {
      Alert.alert('No se pudo importar el archivo', error.message);
    } finally {
      setLeyendo(false);
    }
  };
  const descargarXlsx = () => pedirDescarga(() => compartir(
    escribirBytes(`plantilla-${tipo}.xlsx`, plantillaXlsx(tipo)),
    { mimeType: MIME_XLSX, nombre: `plantilla-${tipo}.xlsx`, titulo: 'Plantilla Excel' },
  ), `plantilla-xlsx-${tipo}`);
  const descargarCsv = () => pedirDescarga(() => compartir(
    escribirTexto(`plantilla-${tipo}.csv`, plantillaCsv(tipo)),
    { mimeType: MIME_CSV, nombre: `plantilla-${tipo}.csv`, titulo: 'Plantilla CSV' },
  ), `plantilla-csv-${tipo}`);
  const exportar = () => pedirDescarga(() => compartir(
    escribirTexto(`puntos-${tipo}.csv`, tablaCsv(filas, extras)),
    { mimeType: MIME_CSV, nombre: `puntos-${tipo}.csv`, titulo: 'Tabla de puntos (CSV)' },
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
                  const numerico = esColumnaNumerica(j, extras);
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
      <Text style={s.titulo}>Datos</Text>
      <View style={s.botones}>
        <Boton texto="Agregar punto" acento={acento} onPress={agregar} />
        <Boton texto="Copiar tabla" secundario deshabilitado={!filas.length} onPress={copiar} />
        <Boton texto="Pegar del portapapeles" secundario deshabilitado={leyendo} onPress={pegarPortapapeles} />
        <Boton texto="Importar archivo" secundario deshabilitado={leyendo} onPress={importarArchivo} />
        <Boton texto="Pegar texto" secundario deshabilitado={leyendo} onPress={() => setPrevia({ origen: 'Pegar texto', texto: '' })} />
        <Boton texto="Ejemplo" secundario onPress={() => {
          if (!filas.length) onChange(EJEMPLOS[tipo]);
          else Alert.alert('Cargar ejemplo', '¿Reemplazar las filas con el ejemplo?', [
            { text: 'Cancelar', style: 'cancel' }, { text: 'Reemplazar', onPress: () => onChange(EJEMPLOS[tipo]) },
          ]);
        }} />
      </View>
      <Text style={s.titulo}>Archivos</Text>
      <View style={s.botones}>
        <Boton texto="Descargar plantilla Excel" secundario deshabilitado={ocupado} onPress={descargarXlsx} />
        <Boton texto="Descargar plantilla CSV" secundario deshabilitado={ocupado} onPress={descargarCsv} />
        <Boton texto="Exportar CSV" secundario deshabilitado={ocupado || !filas.length} onPress={exportar} />
      </View>
      {previa && <>
        <Text style={s.titulo}>{previa.origen} · {revision.filas.length} filas leídas</Text>
        <Mensajes mensajes={revision.errores} error />
        <Mensajes mensajes={[...(previa.avisos ?? []), ...revision.avisos]} />
        {!!revision.filas.length && (
          <ScrollView horizontal keyboardShouldPersistTaps="handled">
            <View>
              <View style={[s.fila, s.encabezado]}>
                {encabezados.map((etiqueta, i) => <Text key={etiqueta} style={[s.titulo, { width: ancho(i) }]}>{etiqueta}</Text>)}
              </View>
              {revision.filas.slice(0, 5).map((fila, i) => (
                <View key={i} style={s.fila}>
                  {encabezados.map((etiqueta, j) => <Text key={etiqueta} style={[s.texto, { width: ancho(j) }]}>{fila[j] ?? ''}</Text>)}
                </View>
              ))}
            </View>
          </ScrollView>
        )}
        <Campo etiqueta="Pegar texto" valor={previa.texto ?? ''} onChange={(texto) => setPrevia({ origen: 'Pegar texto', texto })}
          teclado="default" multiline numberOfLines={5} textAlignVertical="top" />
        <View style={s.botones}>
          <Boton texto="Reemplazar filas" acento={acento} deshabilitado={!puedeImportar} onPress={() => aplicarImportacion(false)} />
          <Boton texto="Agregar filas" secundario deshabilitado={!puedeImportar} onPress={() => aplicarImportacion(true)} />
          <Boton texto="Cancelar" secundario onPress={() => setPrevia(null)} />
        </View>
      </>}
      <Text style={s.texto}>{tabla.puntos.length} puntos · {tabla.tramos.length} tramos</Text>
      <Mensajes mensajes={errores} error />
      <Mensajes mensajes={avisos} />
      <Text style={s.texto}>Descarga la plantilla, llénala en Excel y vuelve con Importar archivo. Las columnas se reconocen por su encabezado.</Text>
      <Text style={s.texto}>Una fila por punto. NORTE, ESTE y Z en m. ANT. 1–4: puntos desde los que llega un tramo (sentido del flujo).</Text>
      {tipo === 'red' && <Text style={s.texto}>Escribe "Reservorio" en DESCRIPCIÓN para el nivel mínimo del reservorio (Z)</Text>}
    </View>
  );
}

const estilos = crearEstilos((C) => ({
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
}));
