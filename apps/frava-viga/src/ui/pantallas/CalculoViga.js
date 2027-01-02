import { cuadroControles } from '../../../../frava-canal/src/draw/controlDocumento';
import PanelViga from '../PanelViga';
import React from 'react';
import { Text } from 'react-native';
import { Texto, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { useTema, E, F } from '../../../../frava-canal/src/ui/tema';
import { Cuadro } from '../../../../frava-pavimento/src/ui/pantallas/CalculoPavimento';
import { norma } from '../../calc/observaciones';
import { estado } from '../../draw/documentoViga';
import { calcular, inicial, campos, textoViga } from '../datos';

export default function CalculoViga({ memoria, children, ...props }) {
  const { C } = useTema();
  const { tipo, titulo, filas, verificaciones, html } = memoria;
  const { d, set, r: salida } = useHerramienta(inicial[tipo], datos => calcular(tipo, datos));
  const { entrada, resultado, ok, errores, avisos, notas } = salida;
  const texto = textoViga(d);
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  return <PanelViga tipo={tipo} caso={salida} acento={props.acento} datos={<>
    <Text style={{ fontFamily: F.textoB, color: C.tinta, marginBottom: E.medio }}>{norma}</Text>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Texto>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Texto>
    <Titulo>Sección y materiales</Titulo>
    {inputs('b', 'h', 'fc', 'fy', 'recubrimiento', 'estribo', 'diametro')}
    {tipo === 'flexion' && entrada.h > 900 && inputs('diametroPiel')}
    {children(inputs)}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={errores} error />
    {ok && <>
      <Text style={{ fontFamily: F.textoB, color: resultado.cumple ? C.ok : C.mal }}>
        Veredicto global · {estado(resultado.cumple)}
      </Text>
      <Resultados valores={filas(resultado)} />
      <Titulo>Verificaciones</Titulo>
      <Cuadro filas={cuadroControles(verificaciones(entrada, resultado))} />
    </>}
    <Mensajes mensajes={avisos} />
    <Mensajes mensajes={notas} />
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={titulo}
      deshabilitado={!ok} generar={meta => html(entrada, resultado, meta)} />
  </PanelViga>;
}
