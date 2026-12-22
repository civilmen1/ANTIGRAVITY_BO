import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados, useHerramienta } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { C, E, F } from '../../../../frava-canal/src/ui/tema';
import { estado } from '../../draw/documentoLosa';
import { norma } from '../../calc/notas';
import { calcular, inicial, campos } from '../datos';
import { OBRAS } from '../menu';

export default function CalculoLosa({ tipo, memoria, resumen, children, Alternativas, PlanoTramo, ...props }) {
  const { d, set, setD, r } = useHerramienta(inicial[tipo], datos => calcular(tipo, datos));
  const texto = Object.fromEntries(Object.entries(d).map(([k, v]) => [k, String(v)]));
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  const datos = r.ok && resumen(r.entrada, r.resultado);
  return <ScrollView contentContainerStyle={{ padding: E.grande, paddingBottom: E.amplio }} keyboardShouldPersistTaps="handled">
    <Text style={{ color: C.gris, fontFamily: F.texto }}>{norma}</Text>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Text>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Text>
    {children({ d, inputs, set, setD })}
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={r.errores} error />
    {r.ok && <>
      <Text style={{ fontFamily: F.textoB }}>Veredicto global · {estado(datos.controles.every(([, , ok]) => ok))}</Text>
      <Resultados valores={datos.filas} />
      {Alternativas && <Alternativas filas={datos.alternativas} />}
      <Titulo>Verificaciones</Titulo>
      {datos.controles.map(([nombre, limite, ok]) => <View key={nombre} style={{ marginBottom: E.medio }}>
        <Text style={{ fontFamily: F.textoB, color: ok ? C.ok : C.mal }}>{nombre} · {estado(ok)}</Text>
        <Text>{limite}</Text>
      </View>)}
    </>}
    <Mensajes mensajes={r.avisos} />
    <Mensajes mensajes={r.notas} />
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={OBRAS.find(o => o.id === tipo).titulo}
      deshabilitado={!r.ok} generar={meta => memoria(r.entrada, r.resultado, meta)} />
    {PlanoTramo && <PlanoTramo {...props} tipo={tipo} calculo={r} />}
  </ScrollView>;
}
