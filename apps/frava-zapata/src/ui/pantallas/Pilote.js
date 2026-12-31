import { num as numeroVisible } from '../../../../frava-canal/src/draw/numero';
import PanelZapata from '../PanelZapata';
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { getDocumentAsync } from 'expo-document-picker';
import { leerBytes } from '../../../../frava-agua/src/data/archivos';
import { leerXlsx } from '../../../../frava-agua/src/calc/xlsx';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { materialesPiloteCsv } from '../../draw/planoPilote';
import { planoZapataHtml, planoZapataDxf } from '../../draw/planosZapata';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { useTema, papelDibujo, E, F } from '../../../../frava-canal/src/ui/tema';
import { Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Cuadro } from '../../../../frava-pavimento/src/ui/pantallas/CalculoPavimento';
import { calcularPilote, defecto } from '../../calc/pilote';
import { coeficientes } from '../../calc/tablasPilote';
import { cuadroZapata, estado } from '../../draw/documentoZapata';
import { resumenPilote, memoriaPiloteHtml } from '../../draw/memoriaPilote';
import { BASE, entradaPilote, etiquetas, estratosCsv, plantillaExcel, importarEstratos } from '../datosPilote';

const siNo = [[true, 'Sí'], [false, 'No']];
const fila = { flexDirection: 'row', flexWrap: 'wrap', gap: E.pequeno };

function Campos({ datos, cambiar, claves, automaticos = {} }) {
  return claves.map(k => {
    const [etiqueta, unidad] = etiquetas[k];
    const v = automaticos[k];
    const ayuda = k in automaticos ? (Number.isFinite(v) ? 'En blanco · ' + +numeroVisible(v) : 'Requiere dato del estudio si aplica') : null;
    return <View key={k}><Campo etiqueta={etiqueta} unidad={unidad} ayuda={ayuda}
      valor={String(datos[k] ?? '')} onChange={valor => cambiar({ [k]: valor })} /></View>;
  });
}

function Estrato({ e, i, cantidad, mover, quitar, actualizar, c }) {
  const { C } = useTema();
  const [abierto, abrir] = useState(false);
  const arcilla = e.tipo === 'cohesivo';
  const { cu, phi, tipo, negativa, gamma } = c.estratos[i];
  const auto = coeficientes(c, { cu, phi, tipo, negativa });
  const opcionales = arcilla ? (e.negativa ? ['cuResidual'] : ['alfa']) : ['K', 'delta', 'Nq'];
  return <View style={{ borderTopWidth: 1, borderColor: C.linea, marginTop: E.medio }}>
    <Titulo>Estrato {i + 1}</Titulo>
    <View style={fila}>
      {i > 0 && <Boton texto="Subir" secundario onPress={() => mover(-1)} />}
      {i < cantidad - 1 && <Boton texto="Bajar" secundario onPress={() => mover(1)} />}
      {cantidad > 1 && <Boton texto="Quitar" secundario onPress={quitar} />}
    </View>
    <View><Campo etiqueta="Nombre" teclado="default" valor={e.nombre ?? ''} onChange={nombre => actualizar({ nombre })} /></View>
    <Opciones opciones={[['cohesivo', 'Arcilla'], ['granular', 'Arena']]} valor={tipo}
      onChange={t => actualizar({ tipo: t, negativa: t === 'cohesivo' && negativa })} />
    <Campos datos={e} cambiar={actualizar} claves={['espesor', 'gamma', 'gammaSat', arcilla ? 'cu' : 'phi']} automaticos={{ gammaSat: gamma }} />
    {arcilla && <>
      <Texto>Fricción negativa</Texto>
      <Opciones opciones={siNo} valor={negativa} onChange={v => actualizar({ negativa: v })} />
    </>}
    <Boton texto={abierto ? 'Ocultar coeficientes' : 'Coeficientes opcionales'} secundario onPress={() => abrir(!abierto)} />
    {abierto && <Campos datos={e} cambiar={actualizar} claves={opcionales} automaticos={auto} />}
  </View>;
}

function Planilla({ reemplazar, pedirDescarga, ocupado }) {
  const { C } = useTema();
  const [texto, editar] = useState(null);
  const [error, informar] = useState('');
  const aplicar = filas => {
    try {
      reemplazar(importarEstratos(filas));
      editar(null);
      informar('');
    } catch (e) { informar(e.message); }
  };
  const importar = async () => {
    try {
      const archivo = await getDocumentAsync({ copyToCacheDirectory: true });
      if (archivo.canceled) return;
      const { file, uri, name } = archivo.assets[0];
      const bytes = await leerBytes(file ?? uri);
      if (/\.xlsx$/i.test(name)) {
        const libro = leerXlsx(bytes, 'Estratos');
        if (libro.avisos.length) throw new Error(libro.avisos.join(' '));
        aplicar(libro.filas);
      } else aplicar(new TextDecoder().decode(bytes));
    } catch (e) { informar(e.message); }
  };
  const descargar = () => {
    const nombre = 'plantilla-estratos.xlsx';
    return compartir(escribirTexto(nombre, plantillaExcel()), { nombre, titulo: 'Plantilla de estratos',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  };
  return <>
    <Texto>Importar o pegar reemplaza los estratos. Use las columnas de la plantilla en el mismo orden.</Texto>
    <Boton texto="Plantilla Excel" secundario deshabilitado={ocupado} onPress={() => pedirDescarga(descargar, 'plantilla-estratos')} />
    <Boton texto="Importar XLSX o CSV" secundario onPress={importar} />
    <Boton texto={texto == null ? 'Pegar desde Excel' : 'Cancelar pegado'} secundario onPress={() => editar(texto == null ? '' : null)} />
    {texto != null && <>
      <Campo multiline etiqueta="Filas de Excel" teclado="default" valor={texto} onChange={editar}
        style={{ height: 112 }} />
      <Boton texto="Aplicar filas" onPress={() => aplicar(texto)} />
    </>}
    {!!error && <Text style={{ color: C.mal }}>{error}</Text>}
  </>;
}

export default function Pilote(props) {
  const { C } = useTema();
  const [datos, guardar] = useState({ ...defecto, ...BASE });
  const [salida, mostrar] = useState(() => calcularPilote(entradaPilote(datos)));
  const cambiar = cambios => { guardar(prev => ({ ...prev, ...cambios })); mostrar(null); };
  const reemplazar = estratos => cambiar({ estratos });
  const d = entradaPilote(datos), r = salida?.resultado;
  const informe = r && resumenPilote(d, r);
  const g = datos.grupo;
  const exportar = () => {
    const nombre = 'pilote-estratos.csv';
    const csv = estratosCsv(d.estratos);
    importarEstratos(csv); // Evita entregar una planilla que no se pueda volver a abrir.
    return compartir(escribirTexto(nombre, csv), { nombre, titulo: 'Estratos', mimeType: 'text/csv' });
  };
  const caso = { entrada: d, ...salida };
  const materiales = () => {
    const nombre = 'pilote-materiales.csv';
    return compartir(escribirTexto(nombre, materialesPiloteCsv(caso)), { nombre, titulo: 'Planilla de materiales', mimeType: 'text/csv' });
  };
  const usar = () => props.usarCabezal({ dp: d.d, Radm: r.QadmPorPilote,
    ...(d.material === 'hormigon' ? { fcPilote: d.fc ?? defecto.fc } : {}),
    ...(d.grupo && { nx: d.grupo.nx, ny: d.grupo.ny, sx: d.grupo.s, sy: d.grupo.s }) });
  return <PanelZapata tipo="pilote" caso={caso} acento={props.acento} datos={<>
    {props.cabecera}
    <Titulo n="01">Pilote a compresión</Titulo>
    <Opciones opciones={[['excavado', 'Excavado'], ['hincado', 'Hincado']]} valor={datos.instalacion}
      onChange={instalacion => cambiar({ instalacion, material: instalacion === 'excavado' ? 'hormigon' : datos.material })} />
    {datos.instalacion === 'hincado' && <Opciones opciones={[['hormigon', 'Hormigón'], ['acero', 'Acero'], ['madera', 'Madera']]}
      valor={datos.material} onChange={material => cambiar({ material })} />}
    <Opciones opciones={[['circular', 'Circular'], ['cuadrada', 'Cuadrada']]} valor={datos.seccion} onChange={seccion => cambiar({ seccion })} />
    <Campos datos={datos} cambiar={cambiar} claves={['d', 'L', 'cabeza', 'nf', 'N', ...(datos.material === 'hormigon' ? ['fc'] : []), 'fsGlobal', 'kdc']}
      automaticos={defecto} />
    <Texto>Deje el nivel freático vacío si no se detectó agua y kdc vacío para calcularlo según φ.</Texto>
    <Texto>Limitar la punta a la profundidad crítica</Texto>
    <Opciones opciones={siNo} valor={datos.limitarPunta} onChange={limitarPunta => cambiar({ limitarPunta })} />
    <Texto>Calcular grupo</Texto>
    <Opciones opciones={siNo} valor={!!g} onChange={v => cambiar({ grupo: v ? g ?? { nx: 2, ny: 2, s: 1.8 } : null })} />
    {g && <Campos datos={g} cambiar={v => cambiar({ grupo: { ...g, ...v } })} claves={['nx', 'ny', 's']} />}
    <Titulo n="02">Estratos</Titulo>
    <Planilla {...props} reemplazar={reemplazar} />
    {datos.estratos.map((e, i, lista) => <Estrato key={i} e={e} i={i} cantidad={lista.length} c={d}
      actualizar={v => reemplazar(lista.map((a, j) => i === j ? { ...a, ...v } : a))}
      quitar={() => reemplazar(lista.filter((_, j) => i !== j))}
      mover={paso => {
        const copia = lista.slice();
        copia.splice(i + paso, 0, ...copia.splice(i, 1));
        reemplazar(copia);
      }} />)}
    <Boton texto="Agregar estrato" secundario deshabilitado={datos.estratos.length >= 12}
      onPress={() => reemplazar([...datos.estratos, { tipo: 'cohesivo' }])} />
    <Boton texto="Exportar estratos CSV" secundario deshabilitado={props.ocupado}
      onPress={() => props.pedirDescarga(exportar, 'csv-estratos')} />
    <Boton texto="Calcular" principal onPress={() => mostrar(calcularPilote(d))} />
  </>}>
    {salida && <>
      <Mensajes mensajes={salida.errores} error />
      {r && <>
        <Titulo>Resultados</Titulo>
        <Text style={{ fontFamily: F.textoB, color: r.cumple ? C.ok : C.mal }}>Veredicto global · {estado(r.cumple)}</Text>
        <SvgXml style={papelDibujo} xml={informe.perfil.xml} width="100%" height={305} />
        <Texto>{informe.perfil.leyenda}</Texto>
        <Cuadro filas={informe.capas} />
        <Resultados valores={informe.filas} />
        <Titulo>Qadm según la longitud</Titulo>
        <SvgXml style={papelDibujo} xml={informe.curva} width="100%" height={205} />
        <Texto>Pilote aislado. El punto naranja indica la longitud elegida.</Texto>
        <Titulo>Verificaciones</Titulo>
        <Cuadro filas={cuadroZapata(informe.verificaciones)} />
        <Mensajes mensajes={salida.avisos} />
        <BotonesMemoria {...props} principal={false} accion="memoria-pilote" titulo="Capacidad del pilote" generar={meta => memoriaPiloteHtml(d, r, meta)} />
        <BotonesPlano {...props} accion="pilote" titulo="Capacidad del pilote"
          generarHtml={meta => planoZapataHtml(caso, meta)} generarDxf={meta => planoZapataDxf(caso, meta)}
          nombreDxf={() => nombreDxf('Zapata', 'pilote', new Date())} />
        <Boton texto="Planilla de materiales (CSV)" acento={props.acento} deshabilitado={props.ocupado}
          onPress={() => props.pedirDescarga(materiales, 'materiales-pilote')} />
        {r.friccionNegativa > 0 && <Texto>El cabezal recibe Radm sin descontar fricción negativa. Incluya esa acción en las cargas del cabezal.</Texto>}
        {!g && <Texto>Sin grupo se conserva la retícula del cabezal. Verifique la capacidad del grupo antes del diseño.</Texto>}
        {(g?.nx > 3 || g?.ny > 3) && <Texto>El cabezal admite hasta tres pilotes por lado.</Texto>}
        {(d.seccion !== 'circular' || d.material !== 'hormigon') && <Texto>El cabezal solo verifica pilotes circulares de hormigón.</Texto>}
        <Texto>El costo de los pilotes se compara desde Cabezal de pilotes.</Texto>
        <Boton texto="Usar en el cabezal" acento={props.acento} onPress={usar}
          deshabilitado={g?.nx > 3 || g?.ny > 3 || d.seccion !== 'circular' || d.material !== 'hormigon'} />
      </>}
      <Mensajes mensajes={salida.notas} />
    </>}
  </PanelZapata>;
}
