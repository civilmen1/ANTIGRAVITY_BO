import React from 'react';
import { calcularPuenteCanal } from '../../calc/puenteCanal';
import { TIPOS_PERDIDA } from '../../calc/transiciones';
import { memoriaPuenteCanalHtml, resultadosPuenteCanal, seccionPuenteCanal } from '../../draw/memoriaPuenteCanal';
import { svgPlantaPuenteCanal, laminaPuenteCanalHtml, dxfPuenteCanal } from '../../draw/planos';
import { vista3dPuenteCanal } from '../../draw/vista3d';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { Opciones, Titulo } from '../piezas';
import { PanelDiseno } from '../panelEsquema';
import { CAMPOS_CANAL, DatosNumericos, Mensajes, Resultados, useHerramienta } from './Resalto';

const CANAL = ['Q', 'b_canal', 'Z', 'S', 'n'];
const CONDUCTO = ['L_conducto', 'b', 'n_conducto', 'BL', 'cota1'];
const INICIAL = {
  Q: '0.8', b_canal: '1', Z: '1.5', S: '0.0005', n: '0.025',
  L_conducto: '25', b: '', n_conducto: '', BL: '', cota1: '', tipoPerdida: 'recto',
};
const ETIQUETAS = {
  ...CAMPOS_CANAL,
  b_canal: ['Ancho de solera del canal', 'm'],
  Z: ['Talud del canal Z', 'H:1V'],
  S: ['Pendiente del canal', 'm/m'],
  n: ['Manning del canal'],
  L_conducto: ['Longitud del conducto', 'm'],
  b: ['Ancho del conducto (opcional)', 'm'],
  n_conducto: ['Manning del conducto (por defecto 0.014)'],
  BL: ['Bordo libre del conducto (opcional)', 'm'],
  cota1: ['Cota de fondo en sección 1 (por defecto 100.00)', 'm'],
};
const TIPOS = Object.entries(TIPOS_PERDIDA).map(([id, { nombre }]) => [id, nombre]);

function calcular(d) {
  const datos = Object.fromEntries([...CANAL, ...CONDUCTO].map((campo) => {
    const texto = d[campo].trim();
    return [campo, texto ? Number(texto.replace(',', '.')) : undefined];
  }));
  return calcularPuenteCanal({ ...datos, tipoPerdida: d.tipoPerdida });
}

export default function PuenteCanal(props) {
  const { acento, cabecera } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL, calcular);
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dPuenteCanal(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaPuenteCanal(r) },
      { id: 'seccion', etiqueta: 'Sección del conducto', generar: () => seccionPuenteCanal(r) },
    ]} datos={<>
      <Titulo n="01">Canal trapezoidal</Titulo>
      <DatosNumericos campos={CANAL} etiquetas={ETIQUETAS} d={d} set={set} />
      <Titulo n="02">Conducto rectangular</Titulo>
      <DatosNumericos campos={CONDUCTO} etiquetas={ETIQUETAS} d={d} set={set} />
      <Titulo n="03">Transición · tabla 7.1</Titulo>
      <Opciones acento={acento} valor={d.tipoPerdida} opciones={TIPOS} onChange={set('tipoPerdida')} />
    </>}>
      <Titulo n="04">Resultados</Titulo>
      {r.ok ? <>
        <Resultados valores={resultadosPuenteCanal(r)} />
        <Mensajes mensajes={r.avisos} />
      </> : <Mensajes mensajes={r.errores} error />}
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular}
        resultadoActual={r} variables={VARIABLES_DISENO.puenteCanal(d)} etiquetas={{ ...ETIQUETAS, tipoPerdida: ["Tipo de transición", null, TIPOS] }} />
      <BotonesMemoria {...props} accion="memoria-puente-canal" titulo="Memoria de puente canal"
        deshabilitado={!r.ok} generar={(meta) => memoriaPuenteCanalHtml(r, meta)} />
      <BotonesPlano {...props} accion="puente-canal" titulo="Plano de puente canal"
        deshabilitado={!r.ok} generarHtml={(meta) => laminaPuenteCanalHtml(r, meta).html}
        generarDxf={(meta) => dxfPuenteCanal(r, meta)} nombreDxf={() => nombreDxf('puente-canal', 'PC-01', new Date())} />
    </PanelDiseno>
  );
}
