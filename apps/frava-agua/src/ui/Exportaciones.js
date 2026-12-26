import React, { useEffect } from 'react';
import { Text, View } from 'react-native';
import { compartir } from '../../../frava-canal/src/data/compartir';
import { escribirTexto } from '../../../frava-canal/src/data/almacen';
import { Boton, Titulo } from '../../../frava-canal/src/ui/piezas';
import { useTema, F } from '../../../frava-canal/src/ui/tema';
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

const SEWERCAD = ['sewercad', 'SewerCAD: importar y verificar (.xlsx)', 'sewercad.xlsx', XLSX,
  'Importa en SewerCAD, calcula en modo Analysis y pega la FlexTable de Conduits en la hoja Resultados SewerCAD: la hoja Comparacion muestra las diferencias'];

const AYUDA_PLANT3D = 'PCF: en Plant 3D usa PCF to Pipe (PLANTPCFTOPIPE) y mapea el spec. P&ID: el DXF es un esquema; los símbolos inteligentes se dibujan en Plant 3D y las listas se cargan con el Data Manager.';
const PCF = ['pcf', 'Plant 3D: tubería (PCF)', '', 'text/plain'];
const PID = ['pid', 'Plant 3D: P&ID (.dxf)', 'sistema-pid.dxf', 'text/plain'];
const LISTAS = ['listas-pid', 'Plant 3D: listas P&ID (.xlsx)', 'sistema-listas-pid.xlsx', XLSX];

// El publicador de Población identifica la sesión de las pantallas montadas por App.
const registros = { red: new WeakMap(), tanque: new WeakMap() };

export function useRegistroExportacion(tipo, sesion, r, tabla) {
  useEffect(() => {
    const registro = registros[tipo];
    if (!registro || !sesion || !r?.ok) return;
    registro.set(sesion, { r, tabla });
    return () => registro.delete(sesion);
  }, [tipo, sesion, r, tabla]);
}

const FORMATOS = {
  sanitario: [
    SEWERCAD,
    ['swmm', 'SWMM (.inp)', '', 'text/plain', 'SewerGEMS/SewerCAD › File › Import › SWMM.'],
    LANDXML, PUNTOS,
  ],
  pluvial: [
    SEWERCAD,
    LANDXML, PUNTOS,
  ],
  red: [WATERCAD, EPANET, DXF, PUNTOS, PCF],
  aduccion: [WATERCAD, EPANET, DXF, PUNTOS, PID, LISTAS, PCF],
};

export default function Exportaciones({ tipo, r, tabla, acento, ocupado, pedirDescarga, prepararMeta, aduccion, publicarPoblacion }) {
  const { C } = useTema();
  useRegistroExportacion(tipo, publicarPoblacion, r, tabla);

  return (
    <View>
      <Titulo>Exportar a otros programas</Titulo>
      {FORMATOS[tipo].map(([formato, texto, sufijo, mimeType, ayuda]) => (
        <View key={formato}>
          <Boton texto={texto} acento={acento} deshabilitado={!r.ok || ocupado}
            onPress={() => pedirDescarga((meta) => {
              const red = registros.red.get(publicarPoblacion);
              const tanque = tipo === 'aduccion' && aduccion ? registros.tanque.get(publicarPoblacion) : undefined;
              const contenido = exportarAgua(tipo, formato, r, tabla, prepararMeta ? prepararMeta(meta) : meta, { red, tanque });
              const nombre = formato === 'pcf' ? `${tipo}.pcf`
                : formato === 'pid' || formato === 'listas-pid' ? sufijo
                  : sufijo ? `${tipo}-${sufijo}` : `${tipo}.inp`;
              const uri = (mimeType === XLSX ? escribirBytes : escribirTexto)(nombre, contenido);
              return compartir(uri, { mimeType, nombre, titulo: texto });
            }, `exportar-${formato}-${tipo}`)} />
          {ayuda && <Text style={{ color: C.gris, fontFamily: F.texto, fontSize: 12 }}>{ayuda}</Text>}
        </View>
      ))}
      {(tipo === 'aduccion' || tipo === 'red') &&
        <Text style={{ color: C.gris, fontFamily: F.texto, fontSize: 12 }}>{AYUDA_PLANT3D}</Text>}
    </View>
  );
}
