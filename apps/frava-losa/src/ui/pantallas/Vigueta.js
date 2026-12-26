import React from 'react';
import { Text, View } from 'react-native';
import { Texto, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { useTema, E, F } from '../../../../frava-canal/src/ui/tema';
import { catalogo, series } from '../../calc/catalogoSobopret';
import { memoriaViguetaHtml, resumenVigueta } from '../../draw/memoriaVigueta';
import { PlanoTramo } from './UnaDireccion';
import CalculoLosa from './CalculoLosa';

const pasos = [...new Map(catalogo.map(f => [f.paso, f.paso + ' · ' + f.tipo]))];

function Alternativas({ filas }) {
  const { C } = useTema();
  return <>
    <Titulo>Alternativas</Titulo>
    <Texto>Paso × altura en mm · serie mínima</Texto>
    {filas.map(([paso, h, tipo, serie, peso, hormigon, marca]) =>
      <View key={paso + '-' + h} style={{ paddingVertical: E.medio, borderBottomWidth: 1, borderColor: C.linea }}>
        <Text style={{ fontFamily: F.textoB, color: C.tinta }}>{paso} × {h} · {tipo} · {serie}{marca && ' · ' + marca}</Text>
        <Texto>Peso {peso} kN/m² · Hormigón {hormigon} m³/m²</Texto>
      </View>)}
  </>;
}

export default function Vigueta(props) {
  return <CalculoLosa {...props} tipo="vigueta" PlanoTramo={PlanoTramo} Alternativas={Alternativas}
    memoria={memoriaViguetaHtml} resumen={resumenVigueta}>
    {({ d, inputs, set, setD }) => {
      const alturas = catalogo.filter(f => f.paso === d.paso);
      const fila = alturas.find(f => f.h === d.h);
      const elegir = f => setD({ ...d, paso: f.paso, h: f.h, serie: f.momentos[d.serie] == null ? '' : d.serie });
      const disponibles = series.filter(s => fila.momentos[s] != null).map(s => [s, s]);
      return <>
        <Titulo>Paso SOBOPRET (mm)</Titulo>
        <Opciones opciones={pasos} valor={d.paso} acento={props.acento} onChange={paso =>
          elegir(catalogo.find(f => f.paso === paso && f.h === d.h) ?? catalogo.find(f => f.paso === paso))} />
        <Titulo>Altura total (mm)</Titulo>
        <Opciones opciones={alturas.map(f => [f.h, String(f.h)])} valor={d.h} acento={props.acento}
          onChange={h => elegir(alturas.find(f => f.h === h))} />
        <Titulo>Serie</Titulo>
        <Opciones opciones={[['', 'Automática'], ...disponibles]} valor={d.serie ?? ''} acento={props.acento}
          onChange={set('serie')} />
        {inputs('ln', 'apoyo')}
        <Titulo>Carpeta de 50 mm</Titulo>
        {inputs('fc')}
        <Titulo>Cargas</Titulo>
        {inputs('cargaMuerta', 'cargaViva', 'factorMuerta', 'factorViva')}
      </>;
    }}
  </CalculoLosa>;
}
