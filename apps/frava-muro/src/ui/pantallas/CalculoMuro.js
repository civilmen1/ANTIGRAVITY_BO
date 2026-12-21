import React, { useMemo, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { Boton, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { C, E, F } from '../../../../frava-canal/src/ui/tema';
import { Cuadro } from '../../../../frava-pavimento/src/ui/pantallas/CalculoPavimento';
import { num } from '../../../../frava-canal/src/draw/controlDocumento';
import { filasMuro, verificaciones, estado } from '../../draw/documentoMuro';
import { planoMuroHtml, planoMuroDxf } from '../../draw/planosMuro';
import { filasTalud } from '../../draw/memoriaTalud';
import { calcular, inicial, campos, completar, conSismo } from '../datos';
import { OBRAS } from '../menu';

function Resumen({ entrada, resultado: r }) {
  return <>
    <Text style={{ fontFamily: F.textoB, color: r.cumple ? C.ok : C.mal }}>Veredicto global · {estado(r.cumple)}</Text>
    <Resultados valores={r.estatico ? filasMuro(r) : filasTalud(entrada, r)} />
    {!!r.juntas?.length && <>
      <Titulo>Juntas en estática · kPa</Titulo>
      <Cuadro ancho={84} filas={[
        ['Bajo hilada', 'σ máx.', 'σ adm.', 'τ máx.', 'τ adm.', 'Estado'],
        ...r.juntas.map(j => [j.hilada, num(j.sigmaMax, 1), num(j.sigmaAdm, 1), num(j.tauMax, 1), num(j.tauAdm, 1), estado(j.cumple)]),
      ]} />
    </>}
    <Titulo>Verificaciones</Titulo>
    <Cuadro filas={[['Comprobación', 'Límite', 'Estado'], ...verificaciones(entrada, r)]} />
  </>;
}

export default function CalculoMuro({ tipo, memoria, children, ...props }) {
  const talud = tipo === 'talud';
  const [d, cambiar] = useState(inicial[tipo]);
  const [busqueda, guardar] = useState(null);
  const vivo = useMemo(() => talud ? null : calcular(tipo, d), [tipo, d, talud]);
  const salida = talud ? busqueda : vivo;
  const datos = completar(tipo, d);
  const texto = Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, String(v)]));
  const set = k => v => {
    if (talud) guardar(null);
    cambiar({ ...d, [k]: v });
  };
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  const sismo = conSismo(d);
  return <ScrollView contentContainerStyle={{ padding: E.grande, paddingBottom: E.amplio }} keyboardShouldPersistTaps="handled">
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Text>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Text>
    {children({ d, cambiar, inputs, set })}
    <Titulo>Suelo · del estudio geotécnico</Titulo>
    {inputs('gamma', 'phi')}
    {talud ? <>
      {inputs('c', 'ru')}
      <Titulo>Búsqueda del círculo crítico</Titulo>
      {inputs('kh', 'profundidadMax', 'dovelas')}
      <Titulo>Seguridad · criterio de proyecto</Titulo>
      {inputs('fsMinimo')}
      <Boton texto="Calcular" acento={props.acento} onPress={() => guardar(calcular(tipo, d))} />
    </> : <>
      {inputs('i', 'q', 'mu', 'qadm')}
      <Titulo>Acción horizontal</Titulo>
      <Text>Use kh = 0 para evaluar solo el caso estático.</Text>
      {inputs('kh')}
      {sismo && <>
        <Titulo>Sismo</Titulo>
        {inputs('kv', 'puntoSismo')}
        <Text>Presión admisible del estudio geotécnico</Text>
        {inputs('qadmSismo')}
        {tipo === 'voladizo' && <>
          <Text>Inercia del relleno sobre el talón</Text>
          <Opciones opciones={[[true, 'Incluir'], [false, 'Excluir']]} valor={d.inerciaRelleno}
            onChange={set('inerciaRelleno')} acento={props.acento} />
        </>}
      </>}
      <Titulo>Seguridad · criterio de proyecto</Titulo>
      {inputs('fsVuelco', 'fsDeslizamiento', 'excentricidad')}
      {sismo && inputs('fsVuelcoSismo', 'fsDeslizamientoSismo', 'excentricidadSismo')}
    </>}
    <Titulo n="02">Resultados</Titulo>
    {!salida && <Text>Toque Calcular para buscar el círculo crítico con estos datos.</Text>}
    {salida && <>
      <Mensajes mensajes={salida.errores} error />
      {salida.ok && <Resumen {...salida} />}
      <Mensajes mensajes={salida.avisos} />
      <Mensajes mensajes={salida.notas} />
    </>}
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={OBRAS.find(o => o.id === tipo).titulo}
      deshabilitado={!salida?.ok} generar={meta => memoria(salida.entrada, salida.resultado, meta)} />
    {salida?.ok && <BotonesPlano {...props} accion={tipo} titulo={OBRAS.find(o => o.id === tipo).titulo}
      generarHtml={meta => planoMuroHtml(tipo, salida, meta)} generarDxf={meta => planoMuroDxf(tipo, salida, meta)}
      nombreDxf={() => nombreDxf('Muro', tipo, new Date())} />}
  </ScrollView>;
}
