import Distribucion from '../../../../frava-canal/src/ui/Distribucion';
import React from 'react';
import { Text } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Texto, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { useTema, papelDibujo, F } from '../../../../frava-canal/src/ui/tema';
import { num } from '../../../../frava-canal/src/draw/controlDocumento';
import { estado } from '../../draw/documentoMuro';
import { planoMuroHtml, planoMuroDxf } from '../../draw/planosMuro';
import { armaduras, croquisArmado } from '../../draw/croquisArmado';
import { memoriaArmadoHtml, filasElemento } from '../../draw/memoriaArmado';
import { calcularArmado } from '../../calc/armado';
import { calcular, inicial, campos, geometria, suelo } from '../datos';
import { OBRAS } from '../menu';

const ejemplo = Object.fromEntries(Object.entries(inicial.armado).map(([k, v]) => [k, String(v)]));
const resolver = d => calcular('armado', d, calcularArmado);

export default function Armado(props) {
  const { C } = useTema();
  const { d, set, r: salida } = useHerramienta(ejemplo, resolver);
  const { entrada, resultado: r } = salida;
  const titulo = OBRAS.find(o => o.id === 'armado').titulo;
  const inputs = lista => <DatosNumericos campos={lista} etiquetas={campos} d={d} set={set} />;
  return <Distribucion datos={<>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Texto>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Texto>
    <Titulo>Pantalla y zapata</Titulo>
    {inputs(geometria)}
    <Titulo>Suelo · del estudio geotécnico</Titulo>
    {inputs(suelo)}
    <Titulo>Hormigón y acero</Titulo>
    {inputs(['fc', 'fy', 'recubrimientoPantalla', 'recubrimientoZapata',
      'diametroPantalla', 'diametroHorizontal', 'diametroZapata', 'diametroTemperatura'])}
  </>}>
    <Titulo n="02">Resultados por metro de muro</Titulo>
    <Mensajes mensajes={salida.errores} error />
    {salida.ok && <>
      <Text style={{ fontFamily: F.textoB, color: r.cumple ? C.ok : C.mal }}>Veredicto global · {estado(r.cumple)}</Text>
      <SvgXml style={papelDibujo} xml={croquisArmado(entrada, r)} width="100%" height={260} />
      {armaduras(entrada, r).map(({ nombre, e, rotulo }) => {
        const cumple = e.cumple ?? e.cumpleSeparacion;
        return <React.Fragment key={nombre}>
          <Titulo>{nombre}{e.cara && ' · cara ' + e.cara}</Titulo>
          <Text style={{ fontFamily: F.textoB, color: cumple ? C.ok : C.mal }}>
            {estado(cumple)} · {rotulo}{rotulo !== '—' && ' mm'}{e.capas && (e.capas === 1 ? ' · 1 capa' : ' · 2 capas')}
          </Text>
          <Resultados valores={e.Vu != null ? filasElemento(e) : [
            ['Acero total', num(e.As, 0), 'mm²/m'],
            ['Acero provisto por capa', num(e.AsProvisto, 0), 'mm²/m'],
          ]} />
        </React.Fragment>;
      })}
    </>}
    <Mensajes mensajes={salida.avisos} />
    <Mensajes mensajes={salida.notas} />
    <BotonesMemoria {...props} accion="memoria-armado" titulo={titulo}
      deshabilitado={!salida.ok} generar={meta => memoriaArmadoHtml(entrada, r, meta)} />
    {salida.ok && <BotonesPlano {...props} accion="armado" titulo={titulo}
      generarHtml={meta => planoMuroHtml('armado', salida, meta)} generarDxf={meta => planoMuroDxf('armado', salida, meta)}
      nombreDxf={() => nombreDxf('Muro', 'armado', new Date())} />}
  </Distribucion>;
}
