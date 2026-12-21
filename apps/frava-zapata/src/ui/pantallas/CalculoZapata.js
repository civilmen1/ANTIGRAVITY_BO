import React, { useMemo, useState } from 'react';
import { ScrollView, Text } from 'react-native';
import { Boton, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { acerosZapataCsv } from '../../draw/acerosZapata';
import { planoZapataHtml, planoZapataDxf } from '../../draw/planosZapata';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { C, E, F } from '../../../../frava-canal/src/ui/tema';
import { Cuadro } from '../../../../frava-pavimento/src/ui/pantallas/CalculoPavimento';
import { estado } from '../../draw/documentoZapata';
import { filasZapata, verificacionesZapata, memoriaZapataHtml } from '../../draw/memoriaZapata';
import { calcular, inicial, campos, completar } from '../datos';
import { OBRAS } from '../menu';

export default function CalculoZapata({ tipo, geometria, ...props }) {
  const tanteo = tipo === 'dimensionar';
  const [datos, cambiar] = useState(inicial[tipo]);
  const [busqueda, guardar] = useState(null);
  const vivo = useMemo(() => tanteo ? null : calcular(tipo, datos), [tipo, datos, tanteo]);
  const salida = tanteo ? busqueda : vivo;
  const r = salida?.resultado;
  const compartirAceros = () => {
    const nombre = tipo + '-aceros.csv';
    const uri = escribirTexto(nombre, acerosZapataCsv(salida));
    return compartir(uri, { nombre, mimeType: 'text/csv', titulo: 'Planilla de aceros' });
  };
  const texto = Object.fromEntries(Object.entries(completar(datos)).map(([k, v]) => [k, String(v)]));
  const set = k => v => {
    if (tanteo) guardar(null);
    cambiar(prev => ({ ...prev, [k]: v }));
  };
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  return <ScrollView contentContainerStyle={{ padding: E.grande, paddingBottom: E.amplio }} keyboardShouldPersistTaps="handled">
    <Text>ACI 318-08, según el texto de NSR-10 Título C</Text>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Text>Sustituya los valores del ejemplo por los datos del proyecto.</Text>
    <Titulo>{tanteo ? 'Tanteo de 5 en 5 cm' : 'Geometría de la zapata'}</Titulo>
    {inputs(...geometria)}
    <Titulo>Columna centrada</Titulo>
    {inputs('cx', 'cy')}
    <Titulo>Cargas de servicio</Titulo>
    <Text>Mx desplaza la resultante en X y My en Y.</Text>
    {inputs('PD', 'PL', 'MxD', 'MxL', 'MyD', 'MyL')}
    <Titulo>Materiales y armado</Titulo>
    {inputs('fc', 'fcColumna', 'fy', 'gammaHormigon', 'recubrimiento', 'diametro')}
    <Titulo>Suelo · del estudio geotécnico</Titulo>
    {inputs('qadm', 'Df', 'gammaSuelo')}
    {tanteo && <Boton texto="Calcular" acento={props.acento} onPress={() => guardar(calcular(tipo, datos))} />}
    <Titulo n="02">Resultados</Titulo>
    {!salida && <Text>Toque Calcular para dimensionar la zapata con estos datos.</Text>}
    {salida && <>
      <Mensajes mensajes={salida.errores} error />
      {salida.ok && <>
        <Text style={{ fontFamily: F.textoB, color: r.cumple ? C.ok : C.mal }}>Veredicto global · {estado(r.cumple)}</Text>
        <Resultados valores={filasZapata(r)} />
        <Titulo>Verificaciones</Titulo>
        <Cuadro filas={[['Comprobación', 'Límite', 'Estado'], ...verificacionesZapata(salida.entrada, r)]} />
      </>}
      <Mensajes mensajes={salida.avisos} />
      <Mensajes mensajes={salida.notas} />
    </>}
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={OBRAS.find(o => o.id === tipo).titulo}
      deshabilitado={!salida?.ok} generar={meta => memoriaZapataHtml(salida.entrada, r, meta)} />
    {salida?.ok && r.flexionX.cumple && r.flexionY.cumple && <>
      <BotonesPlano {...props} accion={tipo} titulo="Armado de la zapata"
        generarHtml={meta => planoZapataHtml(salida, meta)} generarDxf={meta => planoZapataDxf(salida, meta)}
        nombreDxf={() => nombreDxf('Zapata', tipo, new Date())} />
      <Boton texto="Planilla de aceros (CSV)" acento={props.acento} deshabilitado={props.ocupado}
        onPress={() => props.pedirDescarga(compartirAceros, 'aceros-' + tipo)} />
      <Text>La planilla considera barras rectas. Si hacen falta ganchos, el calculista debe detallarlos.</Text>
    </>}
  </ScrollView>;
}
