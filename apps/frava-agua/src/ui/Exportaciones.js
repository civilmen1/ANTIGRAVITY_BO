import React from 'react';
import { Text, View } from 'react-native';
import * as Sharing from 'expo-sharing';
import { escribirTexto } from '../../../frava-canal/src/data/almacen';
import { Boton, Titulo } from '../../../frava-canal/src/ui/piezas';
import { C, F } from '../../../frava-canal/src/ui/tema';
import { escribirBytes } from '../data/archivos';
import { exportarAgua } from '../draw/exportaciones';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const PUNTOS = ['pnezd', 'Puntos PNEZD (.csv)', 'puntos.csv', 'text/csv',
  'Civil 3D › Importar puntos › PNEZD (delimitado por comas).'];
const LANDXML = ['landxml', 'Civil 3D (LandXML)', 'civil3d.xml', 'application/xml',
  'Civil 3D › Insertar › LandXML.'];
const DXF = ['dxf', 'Civil 3D polilíneas 3D (.dxf)', 'tuberias3d.dxf', 'text/plain',
  'Civil 3D › Crear red a presión desde objeto.'];
const EPANET = ['epanet', 'EPANET/WaterCAD (.inp)', '', 'text/plain',
  'WaterCAD › File › Import › EPANET.'];
const WATERCAD = ['watercad', 'WaterCAD (.xlsx)', 'watercad.xlsx', XLSX,
  'WaterCAD › ModelBuilder › Excel. Importa Reservoirs y Junctions antes que Pipes.'];

const FORMATOS = {
  sanitario: [
    ['sewercad', 'SewerCAD (.xlsx)', 'sewercad.xlsx', XLSX,
      'SewerCAD › ModelBuilder › Excel. Importa Manholes, Outfalls, Conduits y Sanitary Loads en ese orden.'],
    ['swmm', 'SWMM (.inp)', '', 'text/plain', 'SewerGEMS/SewerCAD › File › Import › SWMM.'],
    LANDXML, PUNTOS,
  ],
  pluvial: [
    ['sewercad', 'StormCAD/SewerCAD (.xlsx)', 'sewercad.xlsx', XLSX,
      'StormCAD/SewerCAD › ModelBuilder › Excel. Importa Manholes, Outfalls, Conduits y Catchments en ese orden.'],
    LANDXML, PUNTOS,
  ],
  red: [WATERCAD, EPANET, DXF, PUNTOS],
  aduccion: [WATERCAD, EPANET, DXF, PUNTOS],
};

export default function Exportaciones({ tipo, r, tabla, acento, ocupado, pedirDescarga, prepararMeta }) {
  return (
    <View>
      <Titulo>Exportar a otros programas</Titulo>
      {FORMATOS[tipo].map(([formato, texto, sufijo, mimeType, ayuda]) => (
        <View key={formato}>
          <Boton texto={texto} acento={acento} deshabilitado={!r.ok || ocupado}
            onPress={() => pedirDescarga((meta) => {
              const contenido = exportarAgua(tipo, formato, r, tabla, prepararMeta ? prepararMeta(meta) : meta);
              const nombre = sufijo ? `${tipo}-${sufijo}` : `${tipo}.inp`;
              const uri = (mimeType === XLSX ? escribirBytes : escribirTexto)(nombre, contenido);
              return Sharing.shareAsync(uri, { mimeType, dialogTitle: texto });
            }, `exportar-${formato}-${tipo}`)} />
          <Text style={{ color: C.gris, fontFamily: F.texto, fontSize: 12 }}>{ayuda}</Text>
        </View>
      ))}
    </View>
  );
}
