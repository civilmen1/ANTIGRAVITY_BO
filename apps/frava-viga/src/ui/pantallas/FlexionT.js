import { camposEnCm } from '../../../../frava-canal/src/draw/numero';
import { cuadroControles } from '../../../../frava-canal/src/draw/controlDocumento';
import PanelViga from '../PanelViga';
import React from 'react';
import { Text } from 'react-native';
import { Texto, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { useTema, E, F } from '../../../../frava-canal/src/ui/tema';
import { Cuadro } from '../../../../frava-pavimento/src/ui/pantallas/CalculoPavimento';
import { norma } from '../../calc/observaciones';
import { estado } from '../../draw/documentoViga';
import { flexionT } from '../../draw/memoriaFlexionT';
import { calcularSeccion, campos, camposForma, inicialV2, textoViga } from '../datos';

const formas = [['rectangular', 'Rectangular'], ['T', 'T'], ['L', 'L'], ['aislada', 'T aislada']];
const apoyos = [['simple', 'Simple'], ['voladizo', 'Voladizo']];

export function Apoyo({ d, setD, acento }) {
  return <>
    <Titulo>Apoyo</Titulo>
    <Opciones opciones={apoyos} valor={d.apoyo} acento={acento}
      onChange={apoyo => setD({ ...d, apoyo, ...(apoyo === 'voladizo'
        ? (d.forma ? { forma: 'rectangular' } : { conLosa: false }) : {}) })} />
    {d.apoyo === 'voladizo' && <Texto>El voladizo solo admite sección rectangular.</Texto>}
  </>;
}

export function PantallaVigaV2({ memoria, inicio, resolver, children, tarjetas, exportaciones, ...props }) {
  const { C } = useTema();
  const { tipo, titulo, filas, verificaciones, html } = memoria;
  const { d, set, setD, r } = useHerramienta(() => camposEnCm(inicio, campos),
    datos => resolver(camposEnCm(datos, campos, true)));
  const { entrada, resultado, ok, errores, avisos, notas } = r;
  const texto = textoViga(d);
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  return <PanelViga tipo={tipo} caso={r} acento={props.acento} datos={<>
    <Text style={{ fontFamily: F.textoB, color: C.tinta, marginBottom: E.medio }}>{norma}</Text>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Texto>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Texto>
    {children({ d, entrada, set, setD, inputs, acento: props.acento })}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={errores} error />
    {ok && (tarjetas ? tarjetas(entrada, resultado) : <>
      <Text style={{ fontFamily: F.textoB, color: resultado.cumple ? C.ok : C.mal }}>
        Veredicto global · {estado(resultado.cumple)}
      </Text>
      <Resultados valores={filas(resultado)} />
      <Titulo>Verificaciones</Titulo>
      {memoria.criterio && resultado.AsReq != null && <Texto>{memoria.criterio}</Texto>}
      <Cuadro filas={cuadroControles(verificaciones(entrada, resultado))} />
    </>)}
    <Mensajes mensajes={avisos} />
    <Mensajes mensajes={notas} />
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={titulo}
      deshabilitado={!ok} generar={meta => html(entrada, resultado, meta)} />
    {ok && exportaciones?.(entrada, resultado)}
  </PanelViga>;
}

export function SeccionViga({ memoria, children, ...props }) {
  const ejemplo = inicialV2[memoria.tipo];
  const inicio = { ...ejemplo, b: ejemplo.bw, bf: 600, n1: ejemplo.barras?.[0] ?? '', n2: ejemplo.barras?.[1] ?? '' };
  return <PantallaVigaV2 {...props} memoria={memoria} inicio={inicio} resolver={d => calcularSeccion(memoria.tipo, d)}>
    {({ d, entrada, set, setD, inputs, acento }) => <>
      {d.apoyo && <Apoyo {...{ d, setD, acento }} />}
      <Titulo>Sección y materiales</Titulo>
      {d.apoyo !== 'voladizo' && <Opciones opciones={formas} valor={d.forma} onChange={set('forma')} acento={acento} />}
      {inputs(...camposForma(d.forma).filter(k => !d.apoyo || k !== 'L'))}
      {inputs('fc', 'fy', 'recubrimiento', 'estribo', 'diametro', 'separacionCapas')}
      {memoria.tipo === 'flexionT' && entrada.h > 900 && inputs('diametroPiel')}
      {children(inputs)}
    </>}
  </PantallaVigaV2>;
}

export default function FlexionT(props) {
  return <SeccionViga {...props} memoria={flexionT}>
    {inputs => <>
      <Titulo>Flexión</Titulo>
      {inputs('Mu')}
      <Texto>Deje ambas capas en blanco para calcular las barras o indique el armado a revisar.</Texto>
      {inputs('n1', 'n2')}
    </>}
  </SeccionViga>;
}
