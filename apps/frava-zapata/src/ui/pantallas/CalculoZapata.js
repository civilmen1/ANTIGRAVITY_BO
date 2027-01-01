import { cuadroControles } from '../../../../frava-canal/src/draw/controlDocumento';
import { filasTraccion } from '../../draw/memoriaUnion';
import PanelZapata from '../PanelZapata';
import React, { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { Texto, Boton, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { acerosZapataCsv } from '../../draw/acerosZapata';
import { planoZapataHtml, planoZapataDxf } from '../../draw/planosZapata';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { useTema, F } from '../../../../frava-canal/src/ui/tema';
import { Cuadro } from '../../../../frava-pavimento/src/ui/pantallas/CalculoPavimento';
import { cuadroZapata, estado } from '../../draw/documentoZapata';
import { filasZapata, verificacionesZapata, memoriaZapataHtml } from '../../draw/memoriaZapata';
import { calcular, inicial, campos, completar } from '../datos';
import { OBRAS } from '../menu';

export function ResultadoUnion({ r }) {
  if (!r.unionMomento) return null;
  return <>
    <Titulo>Unión con la columna</Titulo>
    <Resultados valores={filasTraccion(r.unionMomento)} />
  </>;
}

export function VerificacionesZapata({ controles, aislada = false }) {
  const filas = aislada ? cuadroControles(controles) : cuadroZapata(controles);
  for (const [i, [titulo, , , , , datos]] of controles.entries()) {
    if (!datos?.criterioFlexion) continue;
    // La condición de diseño acompaña al nombre. El límite se expresa en mm².
    filas[i + 1][0] = <Text>{titulo.split(' · ')[0]}{'\n'}<Text>{datos.criterioFlexion}</Text></Text>;
    filas[i + 1][2] = controles[i][2];
  }
  return <Cuadro filas={filas} />;
}

export default function CalculoZapata({ tipo, geometria, ...props }) {
  const { C } = useTema();
  const tanteo = tipo === 'dimensionar';
  const [datos, cambiar] = useState(inicial[tipo]);
  const [busqueda, guardar] = useState(() => tanteo ? calcular(tipo, datos) : null);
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
  return <PanelZapata tipo={tipo} caso={salida} acento={props.acento} datos={<>
    <Texto>ACI 318-08, según el texto de NSR-10 Título C</Texto>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Texto>Sustituya los valores del ejemplo por los datos del proyecto.</Texto>
    <Titulo>{tanteo ? 'Tanteo de 5 en 5 cm' : 'Geometría de la zapata'}</Titulo>
    {inputs(...geometria)}
    <Titulo>Columna centrada</Titulo>
    {inputs('cx', 'cy')}
    <Titulo>Cargas de servicio</Titulo>
    <Texto>Mx desplaza la resultante en X y My en Y.</Texto>
    {inputs('PD', 'PL', 'MxD', 'MxL', 'MyD', 'MyL')}
    <Titulo>Materiales y armado</Titulo>
    {inputs('fc', 'fcColumna', 'fy', 'gammaHormigon', 'recubrimiento', 'diametro', 'diametroPasador')}
    {texto.recubrimientoColumna != null && inputs('recubrimientoColumna', 'estriboColumna')}
    <Titulo>Suelo · del estudio geotécnico</Titulo>
    {inputs('qadm', 'Df', 'gammaSuelo')}
    {tanteo && <Boton texto="Calcular" principal onPress={() => guardar(calcular(tipo, datos))} />}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    {!salida && <Texto>Toque Calcular para dimensionar la zapata con estos datos.</Texto>}
    {salida && <>
      <Mensajes mensajes={salida.errores} error />
      {salida.ok && <>
        <Text style={{ fontFamily: F.textoB, color: r.cumple ? C.ok : C.mal }}>Veredicto global · {estado(r.cumple)}</Text>
        <Resultados valores={filasZapata(r)} />
        <ResultadoUnion r={r} />
        <Titulo>Verificaciones</Titulo>
        <VerificacionesZapata aislada controles={verificacionesZapata(salida.entrada, r)} />
      </>}
      <Mensajes mensajes={salida.avisos} />
      <Mensajes mensajes={salida.notas} />
    </>}
    {salida?.ok && <Boton texto="Llevar a la comparación económica" onPress={() => props.comparar(tipo, salida.entrada, r)} />}
    <BotonesMemoria {...props} principal={!tanteo} accion={'memoria-' + tipo} titulo={OBRAS.find(o => o.id === tipo).titulo}
      deshabilitado={!salida?.ok} generar={meta => memoriaZapataHtml(salida.entrada, r, meta)} />
    {salida?.ok && r.flexionX.cumple && r.flexionY.cumple && <>
      <BotonesPlano {...props} accion={tipo} titulo="Armado de la zapata"
        generarHtml={meta => planoZapataHtml(salida, meta)} generarDxf={meta => planoZapataDxf(salida, meta)}
        nombreDxf={() => nombreDxf('Zapata', tipo, new Date())} />
      <Boton texto="Planilla de aceros (CSV)" acento={props.acento} deshabilitado={props.ocupado}
        onPress={() => props.pedirDescarga(compartirAceros, 'aceros-' + tipo)} />
    </>}
  </PanelZapata>;
}
