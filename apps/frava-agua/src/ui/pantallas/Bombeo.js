import React, { useCallback } from 'react';
import { DatosNumericos, Mensajes, Resultados, formato } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Interruptor, Opciones, Titulo, Texto } from '../../../../frava-canal/src/ui/piezas';
import { PanelObraAgua, conSugerencia } from './Tanque';
import { useEjemplo } from '../useEjemplo';
import { etiquetas, vacio, piezas, opciones, puntos, formularioBombeo, camposBombeo } from '../datosBombeo';
import { MATERIALES } from '../../calc/tuberias';
import { memoriaBombeoHtml, resultadosBombeo } from '../../draw/memoriaBombeo';

export default function Bombeo(props) {
  const { poblacion, acento } = props;
  const calcular = useCallback(d => formularioBombeo(d, poblacion), [poblacion]);
  const { r, d, set, controlEjemplo } = useEjemplo('bombeo', vacio, poblacion, calcular);
  const rotulos = { ...etiquetas, Qmaxd: conSugerencia(etiquetas.Qmaxd, poblacion?.Qmaxd,
    'Si queda vacío se usa el caudal de Población y caudales.') };
  const campos = claves => <DatosNumericos campos={claves} etiquetas={rotulos} d={d} set={set} />;
  const aplicables = camposBombeo(d);
  const grupo = claves => campos(claves.filter(k => aplicables.includes(k)));
  const selector = (k, lista) => <Opciones opciones={lista} valor={d[k]} onChange={set(k)} acento={acento} />;
  const activar = (k, texto) => <><Titulo>{texto}</Titulo>
    <Interruptor value={d[k]} onValueChange={set(k)} accessibilityLabel={texto} /></>;
  const accesorios = lado => <>
    <Titulo>Accesorios de {lado === 'S' ? 'succión por unidad' : 'impulsión común'}</Titulo>
    <Texto>Deja en blanco las piezas que no se usan.</Texto>
    {campos(piezas.map(k => lado + k))}
  </>;
  return <PanelObraAgua {...props} r={r} memoria={memoriaBombeoHtml} datos={<>
    {controlEjemplo}
    <Titulo n="01">Servicio y niveles</Titulo>
    {selector('tipo', [['horizontal', 'Horizontal'], ['sumergible', 'Sumergible']])}
    {grupo(['Qmaxd', 'horas', 'habitantes', 'unidades', 'cotaMinima', 'cotaBomba', 'cotaLlegada', 'residual'])}
    <Titulo n="02">Tuberías y pérdidas</Titulo>
    {selector('material', Object.entries(MATERIALES).map(([id, m]) => [id, m.nombre]))}
    {selector('metodo', [['hw', 'Hazen–Williams'], ['dw', 'Darcy–Weisbach']])}
    {grupo(['altitud', 'temperatura', 'Ds', 'Ls', 'cnpsRequerida'])}
    {d.tipo === 'horizontal' && accesorios('S')}
    <Titulo>Impulsión</Titulo>
    {grupo(['D', 'L', 'e', 'E', 'presionTrabajo'])}
    {activar('proteccion', 'Protección contra ariete con estudio propio')}
    {accesorios('I')}
    <Titulo>Equipo</Titulo>
    {campos(['etaBomba', 'etaMotor'])}
    {activar('conCurva', 'Curva de una bomba')}
    {d.conCurva && <><Texto>Reemplaza los puntos del ejemplo por la curva del fabricante.</Texto>
      {campos(puntos.flatMap(j => ['q' + j, 'H' + j]))}</>}
    <Titulo>Cámara</Titulo>
    {campos(['largo', 'ancho', 'sumergencia', 'holgura'])}
    {activar('almacena', 'Con almacenamiento')}
    {d.almacena && campos(['descanso'])}
    {activar('comparar', 'Comparar costos de impulsión')}
    {d.comparar && <>
      {campos(['tarifa', 'tasa', 'anios', 'k1'])}
      <Titulo>Número de alternativas</Titulo>
      {selector('cantidad', opciones.map(j => [String(j), String(j)]))}
      {campos(opciones.slice(0, Number(d.cantidad)).flatMap(j => ['D' + j, 'precio' + j]))}
    </>}
  </>}>
    <Mensajes mensajes={r.errores} error />
    {r.ok && <><Titulo>{r.cumple ? 'Cumple' : 'No cumple'}</Titulo>
      <Resultados valores={resultadosBombeo(r)} />
      {r.economia && <Resultados valores={r.economia.alternativas.map((a, j) => [
        formato(a.D * 1000) + ' mm · ' + (j === r.economia.recomendada ? 'Recomendada' : a.valida ? 'Admisible' : 'Descartada'),
        formato(a.total), 'Bs'])} />}</>}
    <Mensajes mensajes={[...r.avisos, ...r.notas]} />
  </PanelObraAgua>;
}
