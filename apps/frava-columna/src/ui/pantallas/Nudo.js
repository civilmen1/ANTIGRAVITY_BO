import React, { useMemo, useState } from 'react';
import { Texto, Boton, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { norma } from '../../calc/observaciones';
import { estado } from '../../draw/documentoColumna';
import { memoriaNudoHtml, filasNudo, controlesNudo } from '../../draw/memoriaNudo';
import { planoNudoHtml, planoNudoDxf, acerosNudoCsv } from '../../draw/planosNudo';
import PanelColumna from '../PanelColumna';
import { inicial, calcular, campos } from '../datos';

export default function Nudo(props) {
  const [d, cambiar] = useState(inicial.nudo);
  const caso = useMemo(() => calcular('nudo', d), [d]);
  const { entrada, resultado: r, ok, errores, avisos, notas } = caso;
  const set = k => v => cambiar(prev => ({ ...prev, [k]: v }));
  const texto = Object.fromEntries(Object.entries(d).map(([k,v]) => [k, String(v)]));
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  const elegir = (k, opciones) => <Opciones opciones={opciones} valor={d[k]} onChange={set(k)} />;
  const titulo = 'Nudo viga–columna';
  const nombre = 'nudo-aceros.csv';
  const csv = () => compartir(escribirTexto(nombre, acerosNudoCsv(caso)), { nombre, mimeType: 'text/csv', titulo });
  return <PanelColumna tipo="nudo" caso={caso} acento={props.acento} datos={<>
    <Texto>{norma}. Sustituya el ejemplo por los datos del proyecto.</Texto>
    <Titulo n="01">Nudo</Titulo>
    <Texto>Disipación según el estudio sísmico. Use los mismos materiales en vigas y columna.</Texto>
    {elegir('disipacion', [['especial', 'Especial (DES)'], ['moderada', 'Moderada (DMO)']])}
    {inputs('fc', 'fy', 'fyt')}
    <Titulo>Columna</Titulo>
    <Texto>h es paralelo a la viga y b perpendicular. Cuente las esquinas en cada cara.</Texto>
    {inputs('b', 'h', 'barrasX', 'barrasY', 'diametro', 'recubrimiento', 'estribo')}
    {elegir('columnaSuperior', [[true, 'Con columna superior'], [false, 'Sin columna superior']])}
    <Titulo>Cargas axiales mayoradas</Titulo>
    <Texto>Combinaciones sísmicas, con compresión positiva.</Texto>
    {inputs('PuInfMin', 'PuInfMax')}
    {d.columnaSuperior && inputs('PuSupMin', 'PuSupMax', 'H')}
    <Titulo>Vigas del plano</Titulo>
    {elegir('nVigas', [[2, 'Interior · dos iguales'], [1, 'Extremo · una']])}
    {inputs('bv', 'hv', 'nSup', 'dSup', 'nInf', 'dInf', 'recViga', 'deViga', 'AsLosa', 'excentricidad')}
    <Titulo>Vigas transversales</Titulo>
    {elegir('nTrans', [[0, 'Ninguna'], [1, 'Una'], [2, 'Dos']])}
    {d.nTrans > 0 && inputs('bt', 'ht')}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={errores} error />
    {ok && <>
      <Titulo>Veredicto global · {estado(r.cumple)}</Titulo>
      <Resultados valores={filasNudo(r)} />
      <Titulo>Verificaciones</Titulo>
      <Resultados valores={controlesNudo(entrada, r).map(([nombre, valor, limite, veredicto]) =>
        [nombre, valor + ' ' + limite, veredicto])} />
      <Mensajes mensajes={avisos} />
      <Mensajes mensajes={notas} />
      <BotonesMemoria {...props} accion="memoria-nudo" titulo={titulo} generar={meta => memoriaNudoHtml(entrada, r, meta)} />
      <BotonesPlano {...props} accion="nudo" titulo={titulo} generarHtml={meta => planoNudoHtml(caso, meta)}
        generarDxf={meta => planoNudoDxf(caso, meta)} nombreDxf={() => nombreDxf('Columna', 'nudo', new Date())} />
      <Boton texto="Planilla de aceros (CSV)" acento={props.acento} deshabilitado={props.ocupado || !r.cumplePaso}
        onPress={() => props.pedirDescarga(csv, 'aceros-nudo')} />
    </>}
  </PanelColumna>;
}
