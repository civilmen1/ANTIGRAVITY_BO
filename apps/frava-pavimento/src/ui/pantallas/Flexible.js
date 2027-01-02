import { viaInicial } from '../../draw/vistasPavimento';
import React from 'react';
import { View } from 'react-native';
import { Texto, Boton, Opciones, Campo, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { num } from '../../../../frava-canal/src/draw/controlDocumento';
import { capas, filasFlexible, memoriaFlexibleHtml } from '../../draw/memoriaFlexible';
import CalculoPavimento, { Alternativa, Campos, Cuadro, Diseno, Drenaje, Estaciones, usePavimento } from './CalculoPavimento';

import { BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { valoresNumericos } from '../../../../frava-agua/src/ui/datosPoblacion';
import { planoPavimentoDxf, planoPavimentoHtml } from '../../draw/planosPavimento';
import { civil3dPavimento, errorVia } from '../../draw/civil3dPavimento';

const camposVia = [
  ['carriles', 'Número de carriles'], ['anchoCarril', 'Ancho de carril', 'm'],
  ['bombeo', 'Bombeo', '%'], ['berma', 'Ancho de berma', 'm'],
];

export function useVia() {
  const [datos, cambiar] = React.useState(viaInicial);
  const via = valoresNumericos(datos, camposVia.map(([k]) => k));
  return { datos, cambiar, via };
}

export function PlanoPavimento({ tipo, calculo, datos, cambiar, via, ...props }) {
  const error = errorVia(via);
  const caso = { tipo, via, entrada: calculo.entrada, resultado: calculo.resultado };
  const csv = () => {
    const nombre = tipo + '-civil3d.csv';
    const uri = escribirTexto(nombre, civil3dPavimento(caso));
    return compartir(uri, { nombre, mimeType: 'text/csv', titulo: 'Parámetros para Civil 3D' });
  };
  return <>
    <Titulo>Datos de la vía</Titulo>
    {camposVia.map(([k, etiqueta, unidad]) => <Campo key={k} etiqueta={etiqueta} unidad={unidad}
      valor={datos[k]} onChange={v => cambiar({ ...datos, [k]: v })} />)}
    {error && <Texto>{error}</Texto>}
    <BotonesPlano {...props} accion={tipo} titulo="Sección típica" deshabilitado={!calculo.ok || !!error}
      generarHtml={meta => planoPavimentoHtml(caso, meta)} generarDxf={meta => planoPavimentoDxf(caso, meta)}
      nombreDxf={() => nombreDxf('Pavimento', tipo, new Date())} />
    <Boton texto="Parámetros para Civil 3D (CSV)" acento={props.acento}
      deshabilitado={props.ocupado || !calculo.ok || !!error}
      onPress={() => props.pedirDescarga(csv, 'civil3d-' + tipo)} />
    <Texto>En Civil 3D: propiedades del subensamblaje LaneSuperelevationAOR del ensamblaje del corredor</Texto>
  </>;
}

function detalle(r) {
  return <Cuadro ancho={86} filas={[
    ['Capa', 'a', 'm', 'D req. cm', 'D adop. cm', 'SN*'],
    ...r.capas.map((c, i) => [capas[i], num(c.a), num(c.m, 2), num(c.Dreq, 1), num(c.D, 1), num(c.SN)]),
  ]} />;
}

export default function Flexible(props) {
  const { d, cambiar, calculo } = usePavimento('flexible', props.transito);
  React.useEffect(() => { props.comunicarFlexible?.(calculo); }, [props.comunicarFlexible, calculo]);
  const tratamiento = d.base.tratamiento ?? 'granular';
  const tratada = tratamiento !== 'granular';
  const carretera = useVia();
  return <CalculoPavimento {...props} via={carretera.via} tipo="flexible" calculo={calculo} filas={filasFlexible}
    memoria={memoriaFlexibleHtml} detalle={detalle}>
    <Texto>Ejemplo inicial · Guayaramerín, tramo 1 (GUAY p. 1)</Texto>
    <Diseno d={d} cambiar={cambiar} acento={props.acento} />
    <Texto>Serviciabilidad · DAP-03 p. 55 · PSI inicial 4.2</Texto>
    <Cuadro filas={[['Vía', 'PSI final pt', 'Inaceptable'], ['Principal', '2.5', '55 %'],
      ['Secundaria', '2.0', '85 %'], ['Falla', '1.5', '≈100 %']]} />
    <Titulo>Subrasante</Titulo>
    <Estaciones flexible d={d} cambiar={cambiar} acento={props.acento} />
    <Campos d={d} cambiar={cambiar} lista={['redondeo', 'subbaseMin']} />
    <Titulo>Tipo de base</Titulo>
    <Opciones acento={props.acento} valor={tratamiento} opciones={[[ 'granular', 'Granular'], ['cemento', 'Cemento'], ['asfalto', 'Asfalto']]}
      onChange={v => {
        if (v === tratamiento) return;
        const { espesor, ...carpeta } = d.carpeta;
        cambiar({ ...d, carpeta: v === 'granular' ? carpeta : d.carpeta, base: { tratamiento: v, E: '', m: 1 } });
      }} />
    <Titulo>Carpeta asfáltica · m = 1</Titulo>
    <Alternativa d={d.carpeta} cambiar={carpeta => cambiar({ ...d, carpeta })} claves={['a', 'E', 'estabilidad']} acento={props.acento} />
    {tratada && <>
      <Texto>Espesor constructivo opcional. Se respeta el mínimo de tabla.</Texto>
      <Campos d={d.carpeta} cambiar={carpeta => cambiar({ ...d, carpeta })} lista={['espesor']} />
    </>}
    <Drenaje flexible />
    {['base', 'subbase'].map(k => {
      const especial = tratada && k === 'base';
      const capa = { d: d[k], cambiar: v => cambiar({ ...d, [k]: v }) };
      return <View key={k}>
        <Titulo>{k === 'base' ? 'Base' : 'Subbase'}</Titulo>
        <Alternativa {...capa} granular={especial ? undefined : k}
          claves={especial ? ['E', tratamiento === 'cemento' ? 'Qc' : 'estabilidad'] : ['E', 'CBR', 'k1']} acento={props.acento} />
        <Texto>Deje a vacío para calcularlo desde el módulo.</Texto>
        <Campos {...capa} lista={especial ? ['a'] : ['a', 'm']} />
      </View>;
    })}
    <PlanoPavimento {...props} {...carretera} tipo="flexible" calculo={calculo} />
  </CalculoPavimento>;
}
