import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import * as DocumentPicker from 'expo-document-picker';
import * as Clipboard from 'expo-clipboard';
import { Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { C, E, F } from '../../../../frava-canal/src/ui/tema';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { leerBytes } from '../../../../frava-agua/src/data/archivos';
import { escribirXlsx, leerXlsx } from '../../../../frava-agua/src/calc/xlsx';
import { filasTexto, numero } from '../../../../frava-agua/src/calc/tablaPuntos';
import { calcular, inicial, camposPca } from '../datos';
import { reaccionPca, validarEjes } from '../../calc/pca';
import { filasEjes, csvEjes, importarEjes, cargaKN, KN_T } from '../../draw/ejesPca';
import { colores, nombres, porcentaje, curvaPca, seccionPca, tablaEjes, filasPca, memoriaPcaHtml } from '../../draw/memoriaPca';
import CalculoPavimento, { Cuadro } from './CalculoPavimento';

const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const opcionesEje = [['simple', 'Simple'], ['tandem', 'Tándem'], ['tridem', 'Trídem']];
const transitoInicial = { ...inicial.pca.transito, direccion: 0.5, carril: 1 };

function Planilla({ unidad, ejes, importar, pedirDescarga, ocupado }) {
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
          const libro = leerXlsx(bytes, 'EJES');
          if (libro.avisos.length) throw new Error(libro.avisos[0]);
          filas = libro.filas;
        } else filas = filasTexto(new TextDecoder().decode(bytes));
      } else filas = filasTexto(origen === 'texto' ? texto : await Clipboard.getStringAsync());
      revisar(importarEjes(filas, unidad));
    } catch (err) {
      informar(err.message || 'No se pudo leer la planilla. Pega las celdas en el campo de texto.');
    }
  }
  function descargar(plantilla) {
    const nombre = plantilla ? 'plantilla-ejes.xlsx' : 'pca-ejes.csv';
    pedirDescarga(() => {
      const datos = plantilla ? escribirXlsx([{ nombre: 'EJES', filas: filasEjes(inicial.pca.ejes),
        anchos: [18, 18, 22], congelarFila1: true }]) : csvEjes(ejes);
      return compartir(escribirTexto(nombre, datos), { nombre, mimeType: plantilla ? xlsx : 'text/csv', titulo: 'Espectro de ejes' });
    }, plantilla ? 'plantilla-pca' : 'csv-pca');
  }
  return <>
    <Titulo>Planilla de ejes</Titulo>
    <Text>Tipo, carga y ejes por 1000 camiones. Sin encabezado se usa {unidad}. Con encabezado usa Carga_kN o Carga_t.</Text>
    <Boton texto="Plantilla Excel" secundario deshabilitado={ocupado} onPress={() => descargar(true)} />
    <Boton texto="Importar XLSX o CSV" secundario onPress={() => cargar('archivo')} />
    <Boton texto="Pegar desde Excel" secundario onPress={() => cargar('portapapeles')} />
    <Campo etiqueta="O pega las celdas aquí" multiline teclado="default" valor={texto}
      onChange={v => { escribir(v); revisar(null); informar(''); }} />
    {texto !== '' && <Boton texto="Leer texto" secundario onPress={() => cargar('texto')} />}
    {!!error && <Text style={{ color: C.mal }}>{error}</Text>}
    {pendiente && <>
      <Cuadro filas={filasEjes(pendiente)} />
      <Boton texto={'Reemplazar con ' + pendiente.length + ' filas'} onPress={() => {
        importar(pendiente);
        revisar(null);
        escribir('');
      }} />
      <Boton texto="Cancelar" secundario onPress={() => revisar(null)} />
    </>}
    <Boton texto="Exportar CSV en kN" secundario deshabilitado={ocupado || !!validarEjes(ejes).length} onPress={() => descargar(false)} />
  </>;
}

function Detalle({ e, r, seguirJuntas, acento }) {
  return <>
    {r.h != null && <>
      {Object.entries(colores).map(([clave, color]) => <View key={clave} style={{ marginVertical: E.pequeno }}>
        <Text style={{ fontFamily: F.textoB, color }}>{nombres[clave]} · {porcentaje(r[clave])} % de 100 %</Text>
        <View style={{ backgroundColor: C.linea, height: 10 }}>
          <View style={{ backgroundColor: color, height: 10, width: Math.min(100, r[clave]) + '%' }} />
        </View>
      </View>)}
      <Titulo>Daño por eje</Titulo>
      <Cuadro filas={tablaEjes(r)} />
      <Titulo>Sección a escala vertical</Titulo>
      <SvgXml xml={seccionPca(e, r)} width="100%" height={180} />
    </>}
    <Titulo>Daño según el espesor</Titulo>
    <SvgXml xml={curvaPca(r)} width="100%" height={220} />
    {r.h != null && <Boton texto="Seguir con las juntas" acento={acento} onPress={() => seguirJuntas(r.h, r.kDiseno)} />}
  </>;
}

export default function Pca(props) {
  const [d, cambiar] = useState({ ...inicial.pca, transito: transitoInicial });
  const [unidad, usarUnidad] = useState('kN');
  const { acento } = props;
  const actualizar = cambios => cambiar(prev => ({ ...prev, ...cambios }));
  const ejes = d.ejes.map(e => ({ ...e, carga: cargaKN(e.carga, unidad), por1000: numero(e.por1000) }));
  const calculo = calcular('pca', { ...d, ejes });
  const k = reaccionPca(calculo.entrada.k, calculo.entrada.subbase);
  const campo = (clave, grupo) => {
    const [etiqueta, unidad] = camposPca[clave];
    const datos = grupo ? d[grupo] : d;
    return <Campo key={clave} etiqueta={etiqueta} unidad={unidad} valor={String(datos[clave] ?? '')}
      onChange={v => actualizar(grupo ? { [grupo]: { ...datos, [clave]: v } } : { [clave]: v })} />;
  };
  const editar = (i, valores) => actualizar({ ejes: d.ejes.map((e, j) => i === j ? { ...e, ...valores } : e) });
  const directo = 'camiones' in d.transito;
  return <CalculoPavimento {...props} tipo="pca" calculo={calculo} filas={filasPca} memoria={memoriaPcaHtml}
    detalle={r => <Detalle {...props} e={calculo.entrada} r={r} />}>
    <Opciones acento={acento} opciones={[['verificar', 'Verificar'], ['dimensionar', 'Buscar espesor']]}
      valor={d.modo} onChange={modo => {
        const { h, ...resto } = d;
        cambiar(modo === 'dimensionar' ? { ...resto, modo } : { ...resto, modo, h: h ?? calculo.resultado?.h ?? '' });
      }} />
    {d.modo === 'verificar' && campo('h')}
    {campo('MR')}
    {campo('LSF')}
    <Text>Transferencia en juntas</Text>
    <Opciones acento={acento} opciones={[['pasadores', 'Pasadores'], ['trabazon', 'Trabazón']]}
      valor={d.juntas} onChange={juntas => actualizar({ juntas })} />
    <Opciones acento={acento} opciones={[[true, 'Con berma de hormigón'], [false, 'Sin berma de hormigón']]}
      valor={d.berma} onChange={berma => actualizar({ berma })} />
    <Titulo>Apoyo de la losa</Titulo>
    <Opciones acento={acento} opciones={[['directo', 'k directo'], ['granular', 'Granular'], ['cemento', 'Tratada con cemento']]}
      valor={d.subbase?.tipo ?? 'directo'} onChange={tipo => {
        const { subbase, ...resto } = d;
        cambiar(tipo === 'directo' ? resto : { ...resto, subbase: { tipo, espesor: subbase?.espesor ?? 150 } });
      }} />
    {d.subbase && <Text>Ingresa k de la subrasante.</Text>}
    {campo('k')}
    {d.subbase && campo('espesor', 'subbase')}
    <Text style={{ fontFamily: F.textoB }}>k de diseño · {k == null ? 'Fuera de tabla' : k.toFixed(2) + ' MN/m³'}</Text>
    <Titulo>Tránsito</Titulo>
    <Opciones acento={acento} opciones={[[true, 'Camiones totales'], [false, 'TPDC']]} valor={directo}
      onChange={v => v !== directo && actualizar({ transito: v ? { camiones: Math.round(calculo.resultado?.camiones ?? 0) || '' } : transitoInicial })} />
    {!directo && <Text>Camiones de seis o más ruedas durante el primer año.</Text>}
    {Object.keys(d.transito).map(clave => campo(clave, 'transito'))}
    <Titulo>Espectro de ejes</Titulo>
    <Text>1 t = 9,80665 kN</Text>
    <Opciones acento={acento} opciones={[['kN', 'kN'], ['t', 'Toneladas']]} valor={unidad} onChange={u => {
      if (unidad === u) return;
      actualizar({ ejes: ejes.map((e, i) => ({ ...d.ejes[i], carga: Number.isFinite(e.carga)
        ? +(e.carga / (u === 't' ? KN_T : 1)).toPrecision(15) : d.ejes[i].carga })) });
      usarUnidad(u);
    }} />
    {d.ejes.map((e, i) => <View key={i} style={{ borderTopWidth: 1, borderColor: C.linea, paddingTop: E.medio }}>
      <Opciones acento={acento} opciones={opcionesEje} valor={e.tipo} onChange={tipo => editar(i, { tipo })} />
      <View style={{ flexDirection: 'row', gap: E.pequeno }}>
        <Campo etiqueta="Carga" unidad={unidad} valor={String(e.carga)} onChange={carga => editar(i, { carga })} />
        <Campo etiqueta="Ejes / 1000 camiones" valor={String(e.por1000)} onChange={por1000 => editar(i, { por1000 })} />
      </View>
      <Boton texto={'Quitar eje ' + (i + 1)} secundario onPress={() => actualizar({ ejes: d.ejes.filter((_, j) => i !== j) })} />
    </View>)}
    <Boton texto="Agregar eje" acento={acento} deshabilitado={d.ejes.length >= 60}
      onPress={() => actualizar({ ejes: [...d.ejes, { tipo: 'simple', carga: '', por1000: '' }] })} />
    <Planilla {...props} unidad={unidad} ejes={ejes} importar={filas => { usarUnidad('kN'); actualizar({ ejes: filas }); }} />
  </CalculoPavimento>;
}
