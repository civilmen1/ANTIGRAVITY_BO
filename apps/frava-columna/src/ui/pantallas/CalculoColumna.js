import { num as numeroVisible, camposEnCm, enCm } from '../../../../frava-canal/src/draw/numero';
import PanelColumna from '../PanelColumna';
import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { useTema, papelDibujo, F } from '../../../../frava-canal/src/ui/tema';
import { norma } from '../../calc/observaciones';
import { pasosDetalle } from '../../draw/desarrolloColumna';
import { estado } from '../../draw/documentoColumna';
import { inicial, campos, completar, calcular, medidasObra } from '../datos';
import { OBRAS } from '../menu';

import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { acerosCsv, errorObra, veredictoColumna, separacionInicial } from '../../draw/acerosColumna';
import { planoColumnaDxf, planoColumnaHtml } from '../../draw/planosColumna';

import { positivo } from '../../../../frava-agua/src/calc/tanque';
import { origenColumna } from '../datosCostos';
import { esAxial, errorAxial, materialesCsv } from '../../draw/materialesAxial';

export function PlanoColumna({ tipo, entrada, ok, resultado, obra, cambiar, ...props }) {
  const axial = esAxial(tipo);
  const caso = { tipo, datos: entrada, resultado, ...medidasObra(obra) };
  const espiral = entrada?.seccion === 'circular' && entrada.refuerzoTransversal === 'espiral';
  const error = axial ? errorAxial(caso.altura, resultado) : errorObra(caso);
  const planilla = axial ? 'materiales' : 'aceros';
  const titulo = 'Planilla de ' + planilla;
  const csv = () => {
    const nombre = tipo + '-' + planilla + '.csv';
    return compartir(escribirTexto(nombre, axial ? materialesCsv(caso) : acerosCsv(caso)), { nombre, mimeType: 'text/csv', titulo });
  };
  return <>
    <Titulo>Datos de la obra</Titulo>
    <Campo etiqueta="Altura de la columna" unidad="m" valor={obra.altura}
      onChange={altura => cambiar({ ...obra, altura })} />
    {!axial && <Campo etiqueta={(espiral ? campos.paso[0] : resultado?.sismo ? 'Separación en la zona central' : campos.separacion[0]) + ' · dato del calculista'} unidad={campos.separacionEstribos[1]} valor={obra.separacionEstribos}
      onChange={separacionEstribos => cambiar({ ...obra, separacionEstribos })} />}
    {error && <Texto>{error}</Texto>}
    {ok && <>
      <BotonesPlano {...props} accion={tipo} titulo={axial ? 'Columna · Compresión axial' : 'Armado de columna'} deshabilitado={!!error}
        generarHtml={meta => planoColumnaHtml(caso, meta)} generarDxf={meta => planoColumnaDxf(caso, meta)}
        nombreDxf={() => nombreDxf('Columna', tipo, new Date())} />
      <Boton texto={titulo + ' (CSV)'} acento={props.acento} deshabilitado={props.ocupado || !!error}
        onPress={() => props.pedirDescarga(csv, planilla + '-' + tipo)} />
      {tipo === 'diagrama'
        ? <Texto>El costo se compara desde Verificar una columna, donde se conocen las cargas.</Texto>
        : <Boton texto="Llevar a la comparación económica" deshabilitado={!positivo(caso.altura)}
          onPress={() => props.comparar(origenColumna(tipo, entrada), caso, resultado)} />}
      {!axial && <Texto>La planilla no incluye empalmes ni ganchos. Los agrega el calculista.</Texto>}
      {!!resultado?.caras?.length && <Texto>El peso excluye las placas y los extremos para soldar.</Texto>}
    </>}
  </>;
}

export default function CalculoColumna({ tipo, memoria, filas, grafico, children, ...props }) {
  const { C } = useTema();
  const [d, cambiar] = useState(() => camposEnCm(inicial[tipo], campos));
  const { entrada, resultado: r, ok, errores, avisos, notas } = useMemo(() => calcular(tipo, camposEnCm(d, campos, true)), [tipo, d]);
  const [obra, cambiarObra] = useState({ altura: '3.00', separacionEstribos: enCm(separacionInicial) });
  const medidas = medidasObra(obra);
  const texto = Object.fromEntries(Object.entries(completar(d)).map(([k, v]) => [k, String(v)]));
  const set = k => v => cambiar(prev => ({ ...prev, [k]: v }));
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  const circular = d.seccion === 'circular';
  const armado = tipo === 'diagrama' || tipo === 'verificar';
  const cambiarSeccion = seccion => cambiar(prev => ({
    ...prev, seccion,
    ...(tipo === 'transversal' && seccion === 'rectangular' ? { refuerzoTransversal: 'estribos' } : {}),
  }));
  const { aviso, faltaSeparacion, cumple, cuantias } = veredictoColumna(entrada, r, medidas.separacionEstribos);
  return <PanelColumna tipo={tipo} acento={props.acento} caso={{ entrada, resultado: r, ok, ...medidas }} datos={<>
    <Texto>{norma}</Texto>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Texto>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Texto>
    <Titulo>Sección</Titulo>
    <Opciones opciones={[['rectangular', 'Rectangular'], ['circular', 'Circular']]} valor={d.seccion}
      onChange={cambiarSeccion} acento={props.acento} />
    {circular ? inputs('D') : inputs('b', 'h')}
    {tipo !== 'transversal' && inputs('fc')}
    {armado && inputs('fy')}
    {tipo !== 'esbeltez' && <>
      <Titulo>Refuerzo transversal</Titulo>
      <Opciones opciones={armado || circular ? [['estribos', 'Estribos'], ['espiral', 'Espiral']] : [['estribos', 'Estribos']]}
        valor={d.refuerzoTransversal} onChange={set('refuerzoTransversal')} acento={props.acento} />
    </>}
    {armado && <>
      <Titulo>Armado perimetral</Titulo>
      {circular ? inputs('barras') : <>
        <Texto>Incluya las esquinas en cada cara. La flexión principal corresponde a h.</Texto>
        {inputs('barrasX', 'barrasY')}
      </>}
      {inputs('diametro', 'recubrimiento', 'estribo')}
      <Titulo>Parámetros de norma</Titulo>
      {inputs('factorPnMax', 'cuantiaMax')}
    </>}
    {children?.({ inputs, d, set })}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={errores} error />
    {ok && <>
      <Text style={{ fontFamily: F.textoB, color: cumple ? C.ok : C.mal }}>Veredicto global · {estado(cumple)}</Text>
      <Resultados valores={filas(r)} />
      {armado && cuantias.length > 0 && <>
        <Titulo>Cuantías de acero</Titulo>
        <Resultados valores={cuantias.map(([nombre, valor, limite, veredicto]) =>
          [nombre, valor + ' ' + limite, veredicto])} />
      </>}
      {grafico && <>
        <Titulo>{r.biaxial ? 'Proyección sobre X · |Mux| y Pu' : 'Diagrama de interacción'}</Titulo>
        <View style={{ width: '100%', maxWidth: 600, aspectRatio: 540 / 474 }}>
          <SvgXml style={papelDibujo} xml={grafico(entrada, r)} width="100%" height="100%" />
        </View>
      </>}
      {armado && <>
        <Titulo>Detalle longitudinal · desarrollo numérico</Titulo>
        {!circular && d.refuerzoTransversal !== 'espiral' && <Texto>Las grapas X son paralelas a h y las Y a b. Se colocan en cada nivel de estribos.</Texto>}
        {r.sismo && <Texto>Empalme a tracción clase B en la mitad central.</Texto>}
        {!r.sismo && r.detalle.empalme && <Texto>Se empalman todas las barras en la misma sección. Si c es menor que dt en algún eje, se aplica tracción clase B.</Texto>}
        {pasosDetalle(entrada, r).map(([, concepto, cita, formula, cuenta, valor, unidad]) =>
          <Texto key={concepto}>{concepto} · {cita}{'\n'}{formula} = {cuenta.replace(/\d+\.\d+/g, n => String(numeroVisible(n)))} = {unidad === 'cm' ? Number(numeroVisible(valor)) : numeroVisible(valor)} {unidad}</Texto>)}
      </>}
      {props.detalle?.(r, entrada)}
    </>}
    <Mensajes mensajes={aviso ? [...avisos, aviso] : avisos} />
    <Mensajes mensajes={notas} />
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={OBRAS.find(o => o.id === tipo).titulo}
      deshabilitado={!ok || faltaSeparacion} generar={meta => memoria(entrada, r, { ...meta, medidas })} />
    {armado && <PlanoColumna {...props} obra={obra} cambiar={cambiarObra} tipo={tipo} entrada={entrada} resultado={r} ok={ok} />}
  </PanelColumna>;
}
