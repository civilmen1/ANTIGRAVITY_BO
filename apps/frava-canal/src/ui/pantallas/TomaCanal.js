import React from 'react';
import { calcularTomaCanal, CRITERIOS_SME, REFERENCIA_TOMA_CANAL } from '../../calc/tomaCanal';
import { memoriaTomaCanalHtml, resultadosTomaCanal } from '../../draw/memoriaTomaCanal';
import { svgPlantaTomaCanal, dxfTomaCanal, laminaTomaCanalHtml } from '../../draw/planos';
import { svgSeccion } from '../../draw/seccion';
import { vista3dTomaCanal } from '../../draw/vista3d';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { Opciones, Titulo } from '../piezas';
import { PanelDiseno } from '../panelEsquema';
import { CAMPOS_CANAL, DatosNumericos, Mensajes, Resultados, useHerramienta } from './Resalto';

const ETIQUETAS = {
  Q: CAMPOS_CANAL.Q, b: CAMPOS_CANAL.b, z: CAMPOS_CANAL.z,
  S: ['Pendiente S', 'm/m'], n: ['Manning del canal'], fondo: ['Cota de fondo', 'm', { teclado: 'numbers-and-punctuation' }],
};
const TUBO = {
  L: ['Longitud de la tubería', 'm'], nTubo: ['Manning del tubo'],
  Ke: ['Coeficiente de entrada Ke', undefined, { ayuda: '0.50 para arista en ángulo recto (tabla 10.1).' }],
};
const CANALES = Object.entries(REFERENCIA_TOMA_CANAL).map(([id, valores]) => ({
  id, campos: Object.keys(valores).map((campo) => `${id}.${campo}`),
  inicial: Object.entries(valores).map(([campo, valor]) => [`${id}.${campo}`, String(valor)]),
}));
const INICIAL = { ...Object.fromEntries(CANALES.flatMap(({ inicial }) => inicial)),
  L: '5', nTubo: '0.015', Ke: '0.50', criterioSme: 'ec10_10' };
const ETIQUETAS_CANALES = Object.fromEntries(CANALES.flatMap(({ campos }) =>
  campos.map((clave) => [clave, ETIQUETAS[clave.split('.')[1]]])));

function calcular(d) {
  const leer = (clave) => d[clave].trim() ? Number(d[clave].replace(',', '.')) : NaN;
  const canales = Object.fromEntries(CANALES.map(({ id, campos }) =>
    [id, Object.fromEntries(campos.map((clave) => [clave.split('.')[1], leer(clave)]))]));
  return calcularTomaCanal({ ...canales, L: leer('L'), nTubo: leer('nTubo'),
    Ke: leer('Ke'), criterioSme: d.criterioSme });
}

export default function TomaCanal(props) {
  const { acento, cabecera } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL, calcular);
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dTomaCanal(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaTomaCanal(r) },
      { id: 'seccion', etiqueta: 'Sección del lateral', generar: () => svgSeccion({
        b: r.entrada.lateral.b, y: r.y2, H: r.muros[1].altura, seccion: 'trapezoidal',
        T: r.T2, Tcorona: r.T2 + 2 * r.entrada.lateral.z * r.BL2,
        entrada: { z: r.entrada.lateral.z, revestimiento: 'tierra' },
      }) },
    ]} datos={<>
      <Titulo n="01">Canal principal</Titulo>
      <DatosNumericos campos={CANALES[0].campos} etiquetas={ETIQUETAS_CANALES} d={d} set={set} />
      <Titulo n="02">Canal lateral</Titulo>
      <DatosNumericos campos={CANALES[1].campos} etiquetas={ETIQUETAS_CANALES} d={d} set={set} />
      <Titulo n="03">Tubería</Titulo>
      <DatosNumericos campos={Object.keys(TUBO)} etiquetas={TUBO} d={d} set={set} />
      <Titulo n="04">Sumergencia de entrada</Titulo>
      <Opciones acento={acento} valor={d.criterioSme} opciones={CRITERIOS_SME} onChange={set('criterioSme')} />
    </>}>
      <Titulo n="05">Resultados</Titulo>
      {r.ok ? <>
        <Resultados valores={resultadosTomaCanal(r)} />
      </> : <Mensajes mensajes={r.errores} error />}
      <Mensajes mensajes={r.avisos} />
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular}
        resultadoActual={r} variables={VARIABLES_DISENO.tomaCanal(d)} etiquetas={{ "lateral.b": ["Ancho de fondo del canal lateral"] }} />
      <BotonesMemoria {...props} accion="memoria-tomaCanal" titulo="Memoria de toma de canal a canal"
        deshabilitado={!r.ok} generar={(meta) => memoriaTomaCanalHtml(r, meta)} />
      <BotonesPlano {...props} accion="tomaCanal" titulo="Plano de toma de canal a canal"
        deshabilitado={!r.ok} generarHtml={(meta) => laminaTomaCanalHtml(r, meta).html}
        generarDxf={(meta) => dxfTomaCanal(r, meta)} nombreDxf={() => nombreDxf('tomaCanal', 'TC-01', new Date())} />
    </PanelDiseno>
  );
}
