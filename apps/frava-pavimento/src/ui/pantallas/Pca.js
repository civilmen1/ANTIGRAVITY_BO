import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { useTema, papelDibujo, E, F } from '../../../../frava-canal/src/ui/tema';
import { numero } from '../../../../frava-agua/src/calc/tablaPuntos';
import Planilla from './Planilla';
import { calcular, inicial, camposPca } from '../datos';
import { reaccionPca, validarEjes } from '../../calc/pca';
import { filasEjes, csvEjes, importarEjes, cargaKN, KN_T } from '../../draw/ejesPca';
import { nombres, porcentaje, curvaPca, tablaEjes, filasPca, memoriaPcaHtml } from '../../draw/memoriaPca';
import CalculoPavimento, { Cuadro } from './CalculoPavimento';

const opcionesEje = [['simple', 'Simple'], ['tandem', 'Tándem'], ['tridem', 'Trídem']];
const transitoInicial = { ...inicial.pca.transito, direccion: 0.5, carril: 1 };

function Detalle({ r, seguirJuntas, acento }) {
  const { C } = useTema();
  return <>
    {r.h != null && <>
      {Object.entries({ fatiga: C.agua, erosion: C.aviso }).map(([clave, color]) => <View key={clave} style={{ marginVertical: E.pequeno }}>
        <Text style={{ fontFamily: F.textoB, color }}>{nombres[clave]} · {porcentaje(r[clave])} % de 100 %</Text>
        <View style={{ backgroundColor: C.linea, height: 10 }}>
          <View style={{ backgroundColor: color, height: 10, width: Math.min(100, r[clave]) + '%' }} />
        </View>
      </View>)}
      <Titulo>Daño por eje</Titulo>
      <Cuadro filas={tablaEjes(r)} />
    </>}
    <Titulo>Daño según el espesor</Titulo>
    <SvgXml style={papelDibujo} xml={curvaPca(r)} width="100%" height={220} />
    {r.h != null && <Boton texto="Seguir con las juntas" acento={acento} onPress={() => seguirJuntas(r.h, r.kDiseno)} />}
  </>;
}

export default function Pca(props) {
  const { C } = useTema();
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
    detalle={r => <Detalle {...props} r={r} />}>
    <Opciones acento={acento} opciones={[['verificar', 'Verificar'], ['dimensionar', 'Buscar espesor']]}
      valor={d.modo} onChange={modo => {
        const { h, ...resto } = d;
        cambiar(modo === 'dimensionar' ? { ...resto, modo } : { ...resto, modo, h: h ?? calculo.resultado?.h ?? '' });
      }} />
    {d.modo === 'verificar' && campo('h')}
    {campo('MR')}
    {campo('LSF')}
    <Texto>Seguridad de carga · DAP-05 p. 39</Texto>
    <Cuadro filas={[['Vía', 'LSF'], ['Calles y vías de bajo tránsito', '1.0'], ['Arterias de tránsito moderado', '1.1'],
      ['Multicarril de alto flujo continuo', '1.2'], ['Autopista urbana saturada sin alternativa', '1.3']]} />
    <Texto>Transferencia en juntas</Texto>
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
    {d.subbase && <Texto>Ingresa k de la subrasante.</Texto>}
    {campo('k')}
    <Texto>Soporte aproximado · DAP-05 p. 58</Texto>
    <Cuadro filas={[['Suelo', 'k (MN/m³)'], ['Limos y arcillas', '20.3–32.6'], ['Arena y grava con finos moderados', '35.3–46.1'],
      ['Arena y grava casi sin finos plásticos', '48.8–59.7'], ['Subbase con cemento', '67.8–108.5']]} />
    {d.subbase && campo('espesor', 'subbase')}
    <Text style={{ fontFamily: F.textoB, color: C.tinta }}>k de diseño · {k == null ? 'Fuera de tabla' : k.toFixed(2) + ' MN/m³'}</Text>
    <Titulo>Tránsito</Titulo>
    <Opciones acento={acento} opciones={[[true, 'Camiones totales'], [false, 'TPDC']]} valor={directo}
      onChange={v => v !== directo && actualizar({ transito: v ? { camiones: Math.round(calculo.resultado?.camiones ?? 0) || '' } : transitoInicial })} />
    {!directo && <Texto>Camiones de seis o más ruedas durante el primer año.</Texto>}
    {Object.keys(d.transito).map(clave => campo(clave, 'transito'))}
    <Titulo>Espectro de ejes</Titulo>
    <Texto>1 t = 9,80665 kN</Texto>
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
    <Planilla {...props} hoja="EJES" titulo="Planilla de ejes" ejemplo={inicial.pca.ejes} filasDatos={filasEjes}
      ayuda={`Tipo, carga y ejes por 1000 camiones. Sin encabezado se usa ${unidad}. Con encabezado usa Carga_kN o Carga_t.`}
      leer={filas => importarEjes(filas, unidad)} csv={() => csvEjes(ejes)} archivoCsv="pca-ejes.csv"
      habilitado={!validarEjes(ejes).length} importar={filas => { usarUnidad('kN'); actualizar({ ejes: filas }); }} />
  </CalculoPavimento>;
}
