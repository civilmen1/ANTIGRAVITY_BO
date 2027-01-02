import React, { useState } from 'react';
import { Text } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as Clipboard from 'expo-clipboard';
import { Texto, Boton, Campo, Titulo } from '../ui/piezas';
import { useTema } from '../ui/tema';
import { Cuadro } from './Cuadro';
import { compartir } from '../data/compartir';
import { escribirTexto } from '../data/almacen';
const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export default function Planilla({ hoja, titulo, ayuda, ejemplo, filasDatos, leer, csv, archivoCsv, habilitado,
  exportar, importar, pedirDescarga, ocupado, archivos: { leerBytes, escribirXlsx, leerXlsx, filasTexto, numFmt } }) {
  const { C } = useTema();
  const [texto, escribir] = useState('');
  const [error, informar] = useState('');
  const [pendiente, revisar] = useState(null);
  async function cargar(origen) {
    informar('');
    revisar(null);
    try {
      let filas;
      if (origen === 'archivo') {
        const archivo = await DocumentPicker.getDocumentAsync({ type: [xlsx, 'text/*', 'application/vnd.ms-excel'], copyToCacheDirectory: true });
        if (archivo.canceled) return;
        const { file, uri, name } = archivo.assets[0];
        const bytes = await leerBytes(file ?? uri);
        if (/\.xlsx$/i.test(name)) {
          const libro = leerXlsx(bytes, hoja);
          if (libro.avisos.length) throw new Error(libro.avisos[0]);
          filas = libro.filas;
        } else filas = filasTexto(new TextDecoder().decode(bytes));
      } else filas = filasTexto(origen === 'texto' ? texto : await Clipboard.getStringAsync());
      revisar(leer(filas));
    } catch (err) {
      informar(err.message || 'No se pudo leer la planilla. Pega las celdas en el campo de texto.');
    }
  }
  function descargar(plantilla, actual = false) {
    const filas = plantilla && filasDatos(actual ? exportar : ejemplo);
    const nombre = actual ? hoja.toLowerCase() + '.xlsx' : plantilla ? 'plantilla-' + hoja.toLowerCase() + '.xlsx' : archivoCsv;
    pedirDescarga(() => {
      const datos = plantilla ? escribirXlsx([{ nombre: hoja, filas, numFmt,
        anchos: filas[0].map((_, i) => i ? 20 : 34), congelarFila1: true }]) : csv();
      return compartir(escribirTexto(nombre, datos), { nombre, mimeType: plantilla ? xlsx : 'text/csv', titulo });
    }, (plantilla ? 'plantilla-' : 'csv-') + hoja);
  }
  return <>
    <Titulo>{titulo}</Titulo>
    <Texto>{ayuda}</Texto>
    <Boton texto="Plantilla Excel" secundario deshabilitado={ocupado} onPress={() => descargar(true)} />
    <Boton texto="Importar XLSX o CSV" secundario onPress={() => cargar('archivo')} />
    <Boton texto="Pegar desde Excel" secundario onPress={() => cargar('portapapeles')} />
    <Campo etiqueta="O pega las celdas aquí" multiline teclado="default" valor={texto}
      onChange={v => { escribir(v); revisar(null); informar(''); }} />
    {texto !== '' && <Boton texto="Leer texto" secundario onPress={() => cargar('texto')} />}
    {!!error && <Text style={{ color: C.mal }}>{error}</Text>}
    {pendiente && <>
      <Cuadro filas={filasDatos(pendiente)} />
      <Boton texto={'Reemplazar con ' + pendiente.length + (exportar ? ' alternativas' : ' filas')} onPress={() => {
        importar(pendiente);
        revisar(null);
        escribir('');
      }} />
      <Boton texto="Cancelar" secundario onPress={() => revisar(null)} />
    </>}
    {exportar && <Boton texto="Exportar Excel" deshabilitado={ocupado || !habilitado} onPress={() => descargar(true, true)} />}
    <Boton texto={hoja === 'EJES' ? 'Exportar CSV en kN' : 'Exportar CSV'} secundario deshabilitado={ocupado || !habilitado} onPress={() => descargar(false)} />
  </>;
}
