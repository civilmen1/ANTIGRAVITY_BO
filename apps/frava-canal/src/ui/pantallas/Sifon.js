import React from 'react';
import { calcularSifon, ENTRADAS_SIFON } from '../../calc/sifon';
import { memoriaSifonHtml, resultadosSifon, seccionSifon } from '../../draw/memoriaSifon';
import { svgPlantaSifon, laminaSifonHtml, dxfSifon } from '../../draw/planos';
import { vista3dSifon } from '../../draw/vista3d';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { Opciones, Titulo } from '../piezas';
import { PanelDiseno } from '../panelEsquema';
import { CAMPOS_CANAL, DatosNumericos, Mensajes, Resultados, useHerramienta } from './Resalto';

const CANAL = ['Q', 'b', 'Z', 'n', 'S'];
const COTAS = ['Z6', 'Z5', 'Z2', 'Z1', 'fondoBarril', 'cotaTerreno', 'cotaCauce'];
const BARRIL = ['L', 'talud', 'quiebres', 'vSupuesta', 'nBarril', 'D'];
const REJILLA = ['An', 'Ag'];
const CAMPOS = [...CANAL, ...COTAS, ...BARRIL, ...REJILLA];
const INICIAL = {
  Q: '1', b: '1', Z: '1', n: '0.025', S: '0.0005', Z6: '81.30', Z5: '80.80',
  Z2: '80.10', Z1: '80.60', L: '80', talud: '2', quiebres: '2',
  vSupuesta: '2', nBarril: '', D: '', fondoBarril: '', cotaTerreno: '', cotaCauce: '', An: '', Ag: '', Ke: '0.5',
};
const ETIQUETAS = {
  ...CAMPOS_CANAL,
  Z: ['Talud del canal', 'H:1V'], n: ['Manning del canal'], S: ['Pendiente del canal', 'm/m'],
  Z6: ['Fondo del canal aguas arriba Z6', 'm'], Z5: ['Fondo en el muro de entrada Z5', 'm'],
  Z2: ['Fondo en el muro de salida Z2', 'm'], Z1: ['Fondo del canal aguas abajo Z1', 'm'],
  fondoBarril: ['Fondo del tramo bajo (opcional)', 'm'],
  cotaTerreno: ['Terreno sobre el tramo bajo en laderas (opcional)', 'm'],
  cotaCauce: ['Cauce sobre el tramo bajo (opcional)', 'm'],
  L: ['Longitud recorrida del barril', 'm'], talud: ['Talud inclinado', 'H:1V'], quiebres: ['Número de quiebres'],
  vSupuesta: ['Velocidad supuesta', 'm/s'], nBarril: ['Manning del barril (por defecto 0.014)'],
  D: ['Diámetro impuesto (opcional)', 'm'], An: ['Área neta de paso', 'm²'], Ag: ['Área bruta sumergida', 'm²'],
};
const TIPOS = ENTRADAS_SIFON.map(([Ke, nombre]) => [String(Ke), `${nombre} · ${Ke}`]);

function calcular(d) {
  const datos = Object.fromEntries(CAMPOS.map((campo) => {
    const texto = d[campo].trim();
    return [campo, texto ? Number(texto.replace(',', '.')) : undefined];
  }));
  return calcularSifon({ ...datos, Ke: Number(d.Ke) });
}

export default function Sifon(props) {
  const { acento, cabecera } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL, calcular);
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dSifon(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaSifon(r) },
      { id: 'seccion', etiqueta: 'Sección del barril', generar: () => seccionSifon(r) },
    ]} datos={<>
      <Titulo n="01">Canal trapezoidal</Titulo>
      <DatosNumericos campos={CANAL} etiquetas={ETIQUETAS} d={d} set={set} />
      <Titulo n="02">Cotas del perfil</Titulo>
      <DatosNumericos campos={COTAS} etiquetas={ETIQUETAS} d={d} set={set} />
      <Titulo n="03">Barril circular</Titulo>
      <DatosNumericos campos={BARRIL} etiquetas={ETIQUETAS} d={d} set={set} />
      <Titulo n="04">Entrada al barril · Ke</Titulo>
      <Opciones acento={acento} valor={d.Ke} opciones={TIPOS} onChange={set('Ke')} />
      <Titulo n="05">Rejilla opcional</Titulo>
      <DatosNumericos campos={REJILLA} etiquetas={ETIQUETAS} d={d} set={set} />
    </>}>
      <Titulo n="06">Resultados</Titulo>
      {r.ok ? <>
        <Resultados valores={resultadosSifon(r)} />
      </> : <Mensajes mensajes={r.errores} error />}
      <Mensajes mensajes={r.avisos} />
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcular}
        resultadoActual={r} variables={VARIABLES_DISENO.sifon(d)} etiquetas={{ ...ETIQUETAS, Ke: ["Tipo de entrada Ke", null, TIPOS] }} />
      <BotonesMemoria {...props} accion="memoria-sifon" titulo="Memoria de sifón invertido"
        deshabilitado={!r.ok} generar={(meta) => memoriaSifonHtml(r, meta)} />
      <BotonesPlano {...props} accion="sifon" titulo="Plano de sifón invertido"
        deshabilitado={!r.ok} generarHtml={(meta) => laminaSifonHtml(r, meta).html}
        generarDxf={(meta) => dxfSifon(r, meta)} nombreDxf={() => nombreDxf('sifon', 'SI-01', new Date())} />
    </PanelDiseno>
  );
}
