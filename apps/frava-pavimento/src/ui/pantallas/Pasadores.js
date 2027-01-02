import { papelDibujo } from '../../../../frava-canal/src/ui/tema';
import React from 'react';
import { SvgXml } from 'react-native-svg';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { filasPasadores, memoriaPasadoresHtml, repartoPasadores } from '../../draw/memoriaPasadores';
import CalculoPavimento, { Campos, Cuadro, useLosa } from './CalculoPavimento';

export default function Pasadores(props) {
  const datos = useLosa('pasadores', props);
  const { d, cambiar, calculo } = datos;
  const { diametro, ...sinDiametro } = d;
  return <CalculoPavimento {...props} {...datos} filas={filasPasadores} memoria={memoriaPasadoresHtml}
    detalle={r => {
      const { titulo, filas, svg } = repartoPasadores(calculo.entrada, r);
      return <>
        <Titulo>{titulo}</Titulo>
        <SvgXml style={papelDibujo} xml={svg} width="100%" height={110} />
        <Cuadro filas={filas} ancho={85} />
      </>;
    }}>
    <Campos {...datos} lista={['h', 'E', 'nu', 'k', 'P', 'fc']} />
    <Titulo>Posición de la carga · MAR p. 65</Titulo>
    <Opciones opciones={[['borde', 'Borde'], ['interior', 'Interior']]} valor={d.posicion}
      acento={props.acento} onChange={posicion => cambiar({ ...d, posicion })} />
    <Titulo>Diámetro · MAR p. 66</Titulo>
    <Opciones opciones={[[false, 'Tabla PCA 1975'], [true, 'Ingresar diámetro']]} valor={diametro != null}
      acento={props.acento} onChange={manual => cambiar(manual
        ? { ...d, diametro: diametro ?? calculo.resultado?.diametroTabla ?? '' } : sinDiametro)} />
    {diametro != null && <Campos {...datos} lista={['diametro']} />}
    <Campos {...datos} lista={['ancho', 'separacion', 'Kc', 'abertura', 'Ed']} />
  </CalculoPavimento>;
}
